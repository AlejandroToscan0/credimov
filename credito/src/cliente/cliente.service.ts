import {
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Bitacora, PERMITIDO } from '../bitacora/bitacora.entity';
import { CifradoService } from '../comun/cifrado.service';
import {
  armarContenido,
  DatosAcreditacion,
} from '../emisor/contenido-acreditacion';
import { EmisorService } from '../emisor/emisor.service';
import { ParametrosService } from '../parametros/parametros.service';
import { buscarUltimaPropuesta } from '../propuestas/buscar-propuesta';
import {
  Propuesta,
  resumirPropuesta,
  TIPO_PROPUESTA,
} from '../propuestas/propuesta.entity';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import {
  ACREDITACION,
  AUTORIZACION,
  DECISION,
  SOLICITUD,
} from '../solicitudes/estados';
import { cerrarAutorizacion, haVencido } from './cierre';
import { Acreditacion } from './entities/acreditacion.entity';
import { Autorizacion } from './entities/autorizacion.entity';
import { Acceso, hashDe } from './enlace';
import { TEXTO_AUTORIZACION } from './texto-autorizacion';

const HORA_MS = 3_600_000;

export type RespuestaAutorizacion =
  | { estado: 'sin_autorizacion' }
  | { estado: 'en_revision'; motivo: string }
  | { estado: 'autorizada'; contenidoQr: string; venceEn: Date };

// Todo lo que hace el cliente. En el almacén no tiene cuenta: lo identifica el
// token de su enlace o su banco.
@Injectable()
export class ClienteService {
  constructor(
    private readonly db: DataSource,
    private readonly parametros: ParametrosService,
    private readonly emisor: EmisorService,
    private readonly cifrado: CifradoService,
  ) {}

  async consultar(acceso: Acceso, ahora = new Date()) {
    const autorizacion = await this.db.manager.findOne(Autorizacion, {
      where: { enlaceHash: hashDe(acceso) },
      relations: { solicitud: true },
    });
    if (!autorizacion) throw new NotFoundException('El enlace no es válido');

    const { solicitud } = autorizacion;
    // Una que ya se cerró o se retiró no pasa a vencida
    const vencida =
      (autorizacion.estado === AUTORIZACION.PENDIENTE ||
        autorizacion.estado === AUTORIZACION.AUTORIZADA) &&
      haVencido(autorizacion, ahora);
    const propuesta = await buscarUltimaPropuesta(
      this.db.manager,
      solicitud.id,
    );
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
      propuesta: propuesta && resumirPropuesta(propuesta),
    };
  }

  // RF-03: la respuesta la da el cliente desde su enlace, nunca el asesor
  async responder(
    acceso: Acceso,
    autoriza: boolean,
    ahora = new Date(),
  ): Promise<RespuestaAutorizacion> {
    return this.db.transaction(async (manager) => {
      const autorizacion = await this.bloquear(manager, acceso);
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
        ? this.autorizar(manager, acceso, autorizacion, solicitud, ahora)
        : this.negar(manager, acceso, autorizacion, solicitud, ahora);
    });
  }

  // RF-04: mientras no haya propuesta, el cliente puede arrepentirse
  async revocar(acceso: Acceso, ahora = new Date()) {
    return this.db.transaction(async (manager) => {
      const autorizacion = await this.bloquear(manager, acceso);
      if (autorizacion.estado !== AUTORIZACION.AUTORIZADA) {
        throw new ConflictException('No hay una autorización para retirar');
      }
      const { idSolicitud } = autorizacion;
      if (await buscarUltimaPropuesta(manager, idSolicitud)) {
        throw new ConflictException(
          'Ya hay una propuesta. Puedes aceptarla o rechazarla.',
        );
      }

      await manager.update(
        Autorizacion,
        { id: autorizacion.id },
        { estado: AUTORIZACION.REVOCADA, fechaRevocacion: ahora },
      );
      await manager.update(
        Acreditacion,
        { idAutorizacion: autorizacion.id },
        { estado: ACREDITACION.REVOCADA, cuotaMaximaCifrada: null },
      );
      await manager.update(
        Solicitud,
        { id: idSolicitud },
        { estado: SOLICITUD.SIN_AUTORIZACION, motivoRevision: null },
      );
      await this.anotar(manager, acceso, idSolicitud, 'retirar_autorizacion');
      return { estado: SOLICITUD.SIN_AUTORIZACION };
    });
  }

  // RF-11
  async decidir(acceso: Acceso, acepta: boolean, ahora = new Date()) {
    return this.db.transaction(async (manager) => {
      const autorizacion = await this.bloquear(manager, acceso);
      const { idSolicitud } = autorizacion;
      const propuesta = await buscarUltimaPropuesta(manager, idSolicitud);
      if (!propuesta || propuesta.tipo === TIPO_PROPUESTA.NO_RECOMENDADO) {
        throw new ConflictException('No hay un crédito propuesto para decidir');
      }
      if (
        propuesta.decisionCliente ||
        autorizacion.estado !== AUTORIZACION.AUTORIZADA
      ) {
        throw new ConflictException('Esta propuesta ya tiene una respuesta');
      }

      const decision = acepta ? DECISION.ACEPTADA : DECISION.RECHAZADA;
      await manager.update(
        Propuesta,
        { id: propuesta.id },
        { decisionCliente: decision, fechaDecision: ahora },
      );
      await cerrarAutorizacion(manager, autorizacion);
      await this.anotar(manager, acceso, idSolicitud, `propuesta_${decision}`);
      return { decision };
    });
  }

  // La fila queda bloqueada hasta terminar: si el cliente toca dos veces el
  // botón, la segunda petición espera y encuentra la respuesta ya guardada.
  private async bloquear(manager: EntityManager, acceso: Acceso) {
    const autorizacion = await manager.findOne(Autorizacion, {
      where: { enlaceHash: hashDe(acceso) },
      lock: { mode: 'pessimistic_write' },
    });
    if (!autorizacion) throw new NotFoundException('El enlace no es válido');
    return autorizacion;
  }

  private async negar(
    manager: EntityManager,
    acceso: Acceso,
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
    await this.anotar(manager, acceso, solicitud.id, 'no_autorizar');
    return { estado: SOLICITUD.SIN_AUTORIZACION };
  }

  private async autorizar(
    manager: EntityManager,
    acceso: Acceso,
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
    await this.anotar(manager, acceso, solicitud.id, 'autorizar');

    if (respuesta.resultado === 'revision') {
      await manager.update(
        Solicitud,
        { id: solicitud.id },
        { estado: SOLICITUD.EN_REVISION, motivoRevision: respuesta.motivo },
      );
      await this.anotar(manager, acceso, solicitud.id, 'enviar_a_revision');
      return { estado: SOLICITUD.EN_REVISION, motivo: respuesta.motivo };
    }

    const { datos, firma } = respuesta;
    await manager.insert(Acreditacion, {
      idAutorizacion: autorizacion.id,
      codigo: datos.codigo,
      cuotaMaximaCifrada: this.cifrado.cifrar(datos.cuotaMaxima.toFixed(2)),
      mesesEvaluados: datos.mesesEvaluados,
      firma,
      estado: ACREDITACION.VIGENTE,
      fechaEmision: ahora,
      venceEn,
    });
    await manager.update(
      Solicitud,
      { id: solicitud.id },
      { estado: SOLICITUD.AUTORIZADA },
    );
    await this.anotar(manager, acceso, solicitud.id, 'emitir_acreditacion');
    return {
      estado: SOLICITUD.AUTORIZADA,
      contenidoQr: armarContenido(datos, firma),
      venceEn,
    };
  }

  // Vuelve a armar el QR con lo guardado, por si el cliente cerró la app.
  // Cuando el almacén lo lee deja de mostrarse, porque ya no sirve.
  private async contenidoQr(idAutorizacion: string, numeroSolicitud: string) {
    const acreditacion = await this.db.manager.findOneBy(Acreditacion, {
      idAutorizacion,
      estado: ACREDITACION.VIGENTE,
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
    acceso: Acceso,
    idSolicitud: string,
    accion: string,
  ) {
    await manager.insert(Bitacora, {
      idUsuario: null,
      idSolicitud,
      accion,
      resultado: PERMITIDO,
      detalle:
        typeof acceso === 'string'
          ? 'Cliente, desde su enlace'
          : 'Cliente, desde su banco',
    });
  }
}
