import {
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Bitacora } from '../bitacora/bitacora.entity';
import { CifradoService } from '../comun/cifrado.service';
import {
  armarContenido,
  DatosAcreditacion,
} from '../emisor/contenido-acreditacion';
import { EmisorService } from '../emisor/emisor.service';
import { ParametrosService } from '../parametros/parametros.service';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { AUTORIZACION, SOLICITUD } from '../solicitudes/estados';
import {
  Acreditacion,
  ACREDITACION_EMITIDA,
} from './entities/acreditacion.entity';
import { Autorizacion } from './entities/autorizacion.entity';
import { resumirToken } from './enlace';
import { TEXTO_AUTORIZACION } from './texto-autorizacion';

const HORA_MS = 3_600_000;

export type RespuestaAutorizacion =
  | { estado: 'sin_autorizacion' }
  | { estado: 'en_revision'; motivo: string }
  | { estado: 'autorizada'; contenidoQr: string; venceEn: Date };

// Todo lo que hace el cliente desde su celular. No tiene cuenta: lo que lo
// identifica es el token del enlace.
@Injectable()
export class ClienteService {
  constructor(
    private readonly db: DataSource,
    private readonly parametros: ParametrosService,
    private readonly emisor: EmisorService,
    private readonly cifrado: CifradoService,
  ) {}

  async consultar(token: string, ahora = new Date()) {
    const autorizacion = await this.db.manager.findOne(Autorizacion, {
      where: { enlaceHash: resumirToken(token) },
      relations: { solicitud: true },
    });
    if (!autorizacion) throw new NotFoundException('El enlace no es válido');

    const { solicitud } = autorizacion;
    const vencida = haVencido(autorizacion, ahora);
    return {
      solicitud: {
        numero: solicitud.numero,
        producto: solicitud.producto,
        precio: solicitud.precio,
        entrada: solicitud.entrada,
        montoFinanciar: solicitud.montoFinanciar,
        plazo: solicitud.plazoMeses,
        cuotaPedida: solicitud.cuotaPedida,
        estado: solicitud.estado,
        motivoRevision: solicitud.motivoRevision,
      },
      texto: TEXTO_AUTORIZACION,
      autorizacion: {
        estado: vencida ? 'vencida' : autorizacion.estado,
        venceEn: autorizacion.venceEn,
      },
      contenidoQr: vencida
        ? null
        : await this.contenidoQr(autorizacion.id, solicitud.numero),
      // Todavía no hay propuestas (RF-09)
      propuesta: null,
    };
  }

  // RF-03: la respuesta la da el cliente desde su enlace, nunca el asesor
  async responder(
    token: string,
    autoriza: boolean,
    ahora = new Date(),
  ): Promise<RespuestaAutorizacion> {
    return this.db.transaction(async (manager) => {
      // La fila queda bloqueada hasta terminar: si el cliente toca dos veces el
      // botón, la segunda petición espera y encuentra la respuesta ya guardada.
      const autorizacion = await manager.findOne(Autorizacion, {
        where: { enlaceHash: resumirToken(token) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!autorizacion) throw new NotFoundException('El enlace no es válido');
      if (autorizacion.estado !== AUTORIZACION.PENDIENTE) {
        throw new ConflictException('Esta solicitud ya tiene una respuesta');
      }
      if (haVencido(autorizacion, ahora)) {
        throw new GoneException('El enlace venció. Pide uno nuevo al asesor.');
      }

      const solicitud = await manager.findOneOrFail(Solicitud, {
        where: { id: autorizacion.idSolicitud },
      });
      return autoriza
        ? this.autorizar(manager, autorizacion, solicitud, ahora)
        : this.negar(manager, autorizacion, solicitud, ahora);
    });
  }

  private async negar(
    manager: EntityManager,
    autorizacion: Autorizacion,
    solicitud: Solicitud,
    ahora: Date,
  ): Promise<RespuestaAutorizacion> {
    await manager.update(
      Autorizacion,
      { id: autorizacion.id },
      { estado: AUTORIZACION.NEGADA, fechaRespuesta: ahora, venceEn: null },
    );
    await manager.update(
      Solicitud,
      { id: solicitud.id },
      { estado: SOLICITUD.SIN_AUTORIZACION },
    );
    await this.anotar(manager, solicitud.id, 'autorizar', 'negada');
    return { estado: SOLICITUD.SIN_AUTORIZACION };
  }

  private async autorizar(
    manager: EntityManager,
    autorizacion: Autorizacion,
    solicitud: Solicitud,
    ahora: Date,
  ): Promise<RespuestaAutorizacion> {
    const horas = await this.parametros.obtenerNumero(
      'vigencia_autorizacion_horas',
    );
    // Sin milisegundos, porque el QR lleva la fecha hasta los segundos
    const venceEn = new Date(
      Math.floor((ahora.getTime() + horas * HORA_MS) / 1000) * 1000,
    );
    const respuesta = await this.emisor.pedirAcreditacion(
      solicitud.numero,
      solicitud.cliente.identificacion,
      venceEn,
    );

    await manager.update(
      Autorizacion,
      { id: autorizacion.id },
      { estado: AUTORIZACION.AUTORIZADA, fechaRespuesta: ahora, venceEn },
    );
    await this.anotar(manager, solicitud.id, 'autorizar', 'autorizada');

    if (respuesta.resultado === 'revision') {
      await manager.update(
        Solicitud,
        { id: solicitud.id },
        { estado: SOLICITUD.EN_REVISION, motivoRevision: respuesta.motivo },
      );
      await this.anotar(
        manager,
        solicitud.id,
        'pedir_acreditacion',
        'revision',
      );
      return { estado: SOLICITUD.EN_REVISION, motivo: respuesta.motivo };
    }

    const { datos, firma } = respuesta;
    await manager.insert(Acreditacion, {
      idAutorizacion: autorizacion.id,
      codigo: datos.codigo,
      cuotaMaximaCifrada: this.cifrado.cifrar(datos.cuotaMaxima.toFixed(2)),
      mesesEvaluados: datos.mesesEvaluados,
      firma,
      estado: ACREDITACION_EMITIDA,
      fechaEmision: ahora,
      venceEn,
    });
    await manager.update(
      Solicitud,
      { id: solicitud.id },
      { estado: SOLICITUD.AUTORIZADA },
    );
    await this.anotar(manager, solicitud.id, 'pedir_acreditacion', 'emitida');
    return {
      estado: SOLICITUD.AUTORIZADA,
      contenidoQr: armarContenido(datos, firma),
      venceEn,
    };
  }

  // Vuelve a armar el QR con lo guardado, por si el cliente cerró la app
  private async contenidoQr(idAutorizacion: string, numeroSolicitud: string) {
    const acreditacion = await this.db.manager.findOneBy(Acreditacion, {
      idAutorizacion,
      estado: ACREDITACION_EMITIDA,
    });
    if (!acreditacion?.cuotaMaximaCifrada) return null;

    const datos: DatosAcreditacion = {
      codigo: acreditacion.codigo,
      numeroSolicitud,
      cuotaMaxima: Number(
        this.cifrado.descifrar(acreditacion.cuotaMaximaCifrada),
      ),
      mesesEvaluados: acreditacion.mesesEvaluados,
      venceEn: acreditacion.venceEn,
    };
    return armarContenido(datos, acreditacion.firma);
  }

  private async anotar(
    manager: EntityManager,
    idSolicitud: string,
    accion: string,
    resultado: string,
  ) {
    await manager.insert(Bitacora, {
      idUsuario: null,
      idSolicitud,
      accion,
      resultado,
      detalle: 'Cliente, desde su enlace',
    });
  }
}

function haVencido(autorizacion: Autorizacion, ahora: Date): boolean {
  return autorizacion.venceEn !== null && autorizacion.venceEn <= ahora;
}
