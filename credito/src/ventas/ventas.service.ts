import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Bitacora, PERMITIDO } from '../bitacora/bitacora.entity';
import { bloquearAutorizacion, cerrarAutorizacion } from '../cliente/cierre';
import { buscarUltimaPropuesta } from '../propuestas/buscar-propuesta';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { DECISION, SOLICITUD } from '../solicitudes/estados';
import { RegistrarVentaDto } from './registrar-venta.dto';
import { TIPO_VENTA, Venta } from './venta.entity';

// Las tres formas en que termina una solicitud: venta a crédito, venta con
// pago habitual o el cliente desiste.
@Injectable()
export class VentasService {
  constructor(private readonly db: DataSource) {}

  async registrar(
    idSolicitud: string,
    datos: RegistrarVentaDto,
    idAsesor: string,
    ahora = new Date(),
  ) {
    return this.cerrar(idSolicitud, idAsesor, ahora, async (manager) => {
      const propuesta = await buscarUltimaPropuesta(manager, idSolicitud);
      const aceptada = propuesta?.decisionCliente === DECISION.ACEPTADA;

      if (datos.tipo === TIPO_VENTA.CREDITO) {
        if (!aceptada) {
          throw new ConflictException(
            'El cliente todavía no acepta una propuesta de crédito',
          );
        }
        if (propuesta.diferencia > 0 && !datos.formaPago) {
          throw new BadRequestException(
            'Falta la forma de pago de la diferencia',
          );
        }
        await manager.insert(Venta, {
          idSolicitud,
          idPropuesta: propuesta.id,
          tipo: datos.tipo,
          montoFinanciado: propuesta.montoFinanciado,
          diferenciaPagada: propuesta.diferencia,
          formaPago: propuesta.diferencia > 0 ? datos.formaPago : null,
        });
        return SOLICITUD.VENTA_CREDITO;
      }

      if (aceptada) {
        throw new ConflictException(
          'El cliente ya aceptó el crédito, la venta es a crédito',
        );
      }
      if (!datos.formaPago) {
        throw new BadRequestException('Falta la forma de pago');
      }
      await manager.insert(Venta, {
        idSolicitud,
        tipo: datos.tipo,
        diferenciaPagada: 0,
        formaPago: datos.formaPago,
      });
      return SOLICITUD.PAGO_HABITUAL;
    });
  }

  async desistir(idSolicitud: string, idAsesor: string, ahora = new Date()) {
    return this.cerrar(idSolicitud, idAsesor, ahora, () =>
      Promise.resolve(SOLICITUD.DESISTIDA),
    );
  }

  private async cerrar(
    idSolicitud: string,
    idAsesor: string,
    ahora: Date,
    decidirEstado: (manager: EntityManager) => Promise<string>,
  ) {
    return this.db.transaction(async (manager) => {
      const autorizacion = await bloquearAutorizacion(manager, idSolicitud);
      const solicitud = await manager.findOneBy(Solicitud, {
        id: idSolicitud,
        idAsesor,
      });
      if (!autorizacion || !solicitud) {
        throw new NotFoundException('La solicitud no existe');
      }
      if (solicitud.fechaCierre) {
        throw new ConflictException('La solicitud ya está cerrada');
      }

      const estado = await decidirEstado(manager);
      await cerrarAutorizacion(manager, autorizacion);
      await manager.update(
        Solicitud,
        { id: idSolicitud },
        { estado, fechaCierre: ahora },
      );
      await manager.insert(Bitacora, {
        idUsuario: idAsesor,
        idSolicitud,
        accion: 'cerrar_solicitud',
        resultado: PERMITIDO,
        detalle: `Queda en ${estado}`,
      });
      return { id: idSolicitud, estado };
    });
  }
}
