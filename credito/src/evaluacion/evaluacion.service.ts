import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { Bitacora, PERMITIDO, RECHAZADO } from '../bitacora/bitacora.entity';
import { bloquearAutorizacion, haVencido } from '../cliente/cierre';
import { Acreditacion } from '../cliente/entities/acreditacion.entity';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { CifradoService } from '../comun/cifrado.service';
import { leerContenido } from '../emisor/contenido-acreditacion';
import { ParametrosService } from '../parametros/parametros.service';
import { buscarUltimaPropuesta } from '../propuestas/buscar-propuesta';
import { armarPropuesta, sugerir } from '../propuestas/calcular-propuesta';
import { Propuesta, resumirPropuesta } from '../propuestas/propuesta.entity';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { ACREDITACION, AUTORIZACION, SOLICITUD } from '../solicitudes/estados';
import { RegistrarPropuestaDto } from './dto/registrar-propuesta.dto';
import { VerificadorService } from './verificador.service';

const MAXIMO_LISTADO = 50;

const motivosRechazo: Record<string, string> = {
  [ACREDITACION.USADA]: 'Este QR ya fue leído. Cada uno sirve una sola vez.',
  [ACREDITACION.REVOCADA]: 'El cliente retiró su autorización',
  [ACREDITACION.VENCIDA]: 'Esta acreditación ya no está vigente',
};

// Lo que hace el responsable de crédito: leer el QR y registrar la propuesta
@Injectable()
export class EvaluacionService {
  constructor(
    private readonly db: DataSource,
    private readonly verificador: VerificadorService,
    private readonly cifrado: CifradoService,
    private readonly parametros: ParametrosService,
  ) {}

  // RF-19
  async verificar(
    contenido: string,
    idResponsable: string,
    ahora = new Date(),
  ) {
    const leido = leerContenido(contenido);
    if (!leido) {
      return this.rechazar(
        idResponsable,
        new BadRequestException('El código leído no es una acreditación'),
      );
    }
    if (!this.verificador.esValida(leido.texto, leido.firma)) {
      return this.rechazar(
        idResponsable,
        new UnprocessableEntityException(
          'La firma no es válida. El QR fue alterado o no lo emitió el banco.',
        ),
      );
    }

    const acreditacion = await this.db.manager.findOneBy(Acreditacion, {
      codigo: leido.codigo,
    });
    if (!acreditacion) {
      return this.rechazar(
        idResponsable,
        new NotFoundException('La acreditación no es de este almacén'),
      );
    }
    const { idSolicitud } = await this.db.manager.findOneByOrFail(
      Autorizacion,
      { id: acreditacion.idAutorizacion },
    );

    const rechazo = await this.db.transaction((manager) =>
      this.usar(manager, acreditacion.id, idSolicitud, idResponsable, ahora),
    );
    if (rechazo) return this.rechazar(idResponsable, rechazo, idSolicitud);
    return this.consultar(idSolicitud);
  }

  // Marca el QR como usado. Si no se puede, devuelve el motivo en vez de
  // lanzarlo, porque al lanzar se perdería lo que se anota en la bitácora.
  private async usar(
    manager: EntityManager,
    idAcreditacion: string,
    idSolicitud: string,
    idResponsable: string,
    ahora: Date,
  ): Promise<HttpException | null> {
    await bloquearAutorizacion(manager, idSolicitud);
    const { estado, venceEn } = await manager.findOneByOrFail(Acreditacion, {
      id: idAcreditacion,
    });
    if (estado !== ACREDITACION.VIGENTE) {
      return new ConflictException(motivosRechazo[estado]);
    }
    if (venceEn <= ahora) {
      await manager.update(
        Acreditacion,
        { id: idAcreditacion },
        { estado: ACREDITACION.VENCIDA, cuotaMaximaCifrada: null },
      );
      return new GoneException('La acreditación venció, duraba 24 horas');
    }
    await manager.update(
      Acreditacion,
      { id: idAcreditacion },
      { estado: ACREDITACION.USADA, fechaUso: ahora },
    );
    await manager.insert(Bitacora, {
      idUsuario: idResponsable,
      idSolicitud,
      accion: 'verificar_qr',
      resultado: PERMITIDO,
    });
    return null;
  }

  // Solo las solicitudes cuyo QR ya se leyó. Las demás todavía no le tocan.
  async listar() {
    const leidas = await this.db.manager.find(Acreditacion, {
      where: { estado: ACREDITACION.USADA },
      order: { fechaUso: 'DESC' },
      take: MAXIMO_LISTADO,
    });
    if (leidas.length === 0) return [];
    const autorizaciones = await this.db.manager.find(Autorizacion, {
      where: { id: In(leidas.map(({ idAutorizacion }) => idAutorizacion)) },
      relations: { solicitud: true },
    });
    const porId = new Map(
      autorizaciones.map(({ id, solicitud }) => [id, solicitud]),
    );
    return leidas.map(({ idAutorizacion }) =>
      resumirCompra(porId.get(idAutorizacion)!),
    );
  }

  async consultar(idSolicitud: string) {
    const { manager } = this.db;
    const autorizacion = await manager.findOne(Autorizacion, {
      where: { idSolicitud },
      relations: { solicitud: true },
      order: { fechaEnvio: 'DESC' },
    });
    const acreditacion =
      autorizacion &&
      (await manager.findOneBy(Acreditacion, {
        idAutorizacion: autorizacion.id,
        estado: ACREDITACION.USADA,
      }));
    if (!acreditacion) {
      throw new NotFoundException('Primero hay que leer el QR del cliente');
    }

    const { solicitud } = autorizacion;
    const cuotaMaxima = this.leerCuota(acreditacion);
    const propuesta = await buscarUltimaPropuesta(manager, idSolicitud);
    return {
      solicitud: resumirCompra(solicitud),
      acreditacion: {
        codigo: acreditacion.codigo,
        // Queda vacía cuando la solicitud se cierra
        cuotaMaxima,
        mesesEvaluados: acreditacion.mesesEvaluados,
        venceEn: acreditacion.venceEn,
      },
      sugerencia:
        cuotaMaxima === null
          ? null
          : sugerir(solicitud, cuotaMaxima, await this.leerReglas()),
      propuesta: propuesta && resumirPropuesta(propuesta),
    };
  }

  // RF-09
  async registrarPropuesta(
    idSolicitud: string,
    datos: RegistrarPropuestaDto,
    idResponsable: string,
    ahora = new Date(),
  ) {
    const reglas = await this.leerReglas();
    await this.db.transaction(async (manager) => {
      const autorizacion = await bloquearAutorizacion(manager, idSolicitud);
      const acreditacion =
        autorizacion &&
        (await manager.findOneBy(Acreditacion, {
          idAutorizacion: autorizacion.id,
        }));
      if (acreditacion?.estado === ACREDITACION.REVOCADA) {
        throw new ConflictException(motivosRechazo[ACREDITACION.REVOCADA]);
      }
      if (acreditacion?.estado !== ACREDITACION.USADA) {
        throw new ConflictException('Primero hay que leer el QR del cliente');
      }
      const cuotaMaxima = this.leerCuota(acreditacion);
      if (
        autorizacion!.estado !== AUTORIZACION.AUTORIZADA ||
        cuotaMaxima === null
      ) {
        throw new ConflictException('La solicitud ya no admite propuestas');
      }
      if (haVencido(autorizacion!, ahora)) {
        throw new GoneException('La autorización del cliente venció');
      }

      const solicitud = await manager.findOneByOrFail(Solicitud, {
        id: idSolicitud,
      });
      const anterior = await buscarUltimaPropuesta(manager, idSolicitud);
      await manager.insert(Propuesta, {
        idSolicitud,
        idResponsable,
        version: (anterior?.version ?? 0) + 1,
        tipo: datos.tipo,
        sugerenciaSistema: sugerir(solicitud, cuotaMaxima, reglas).tipo,
        ...armarPropuesta(solicitud, datos),
        motivo: datos.motivo,
        fechaRegistro: ahora,
      });
      await manager.update(
        Solicitud,
        { id: idSolicitud },
        { estado: SOLICITUD.CON_PROPUESTA },
      );
      await manager.insert(Bitacora, {
        idUsuario: idResponsable,
        idSolicitud,
        accion: 'registrar_propuesta',
        resultado: PERMITIDO,
        detalle: `Tipo ${datos.tipo}`,
      });
    });
    return this.consultar(idSolicitud);
  }

  private leerCuota({ cuotaMaximaCifrada }: Acreditacion): number | null {
    return cuotaMaximaCifrada
      ? Number(this.cifrado.descifrar(cuotaMaximaCifrada))
      : null;
  }

  private async leerReglas() {
    return {
      porcentajeMinimoParcial: await this.parametros.obtenerNumero(
        'porcentaje_minimo_parcial',
      ),
      redondeoParcial: await this.parametros.obtenerNumero('redondeo_parcial'),
    };
  }

  private async rechazar(
    idUsuario: string,
    error: HttpException,
    idSolicitud: string | null = null,
  ): Promise<never> {
    await this.db.manager.insert(Bitacora, {
      idUsuario,
      idSolicitud,
      accion: 'verificar_qr',
      resultado: RECHAZADO,
      detalle: error.message,
    });
    throw error;
  }
}

// Sin cédula ni celular: para decidir no hacen falta
function resumirCompra(solicitud: Solicitud) {
  return {
    id: solicitud.id,
    numero: solicitud.numero,
    cliente: `${solicitud.cliente.nombres} ${solicitud.cliente.apellidos}`,
    producto: solicitud.producto,
    montoFinanciar: solicitud.montoFinanciar,
    plazo: solicitud.plazoMeses,
    cuotaPedida: solicitud.cuotaPedida,
    estado: solicitud.estado,
  };
}
