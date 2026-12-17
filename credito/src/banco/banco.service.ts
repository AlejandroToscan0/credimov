import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Bitacora, RECHAZADO } from '../bitacora/bitacora.entity';
import { ClienteService } from '../cliente/cliente.service';
import { resumirToken } from '../cliente/enlace';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { EmisorService } from '../emisor/emisor.service';

const MAXIMO = 10;

// Lo que el banco puede hacer por un cliente que ya entró con su clave
@Injectable()
export class BancoService {
  constructor(
    private readonly db: DataSource,
    private readonly cliente: ClienteService,
    private readonly emisor: EmisorService,
  ) {}

  async listar(cedula: string) {
    const autorizaciones = await this.db.manager.find(Autorizacion, {
      where: { solicitud: { cliente: { identificacion: cedula } } },
      relations: { solicitud: { cliente: true } },
      order: { fechaEnvio: 'DESC' },
      take: MAXIMO,
    });
    return {
      // Con esto el banco le dice al cliente cuánto le alcanzaría
      reglas: await this.emisor.leerReglas(),
      solicitudes: await Promise.all(
        autorizaciones.map(async (autorizacion) => ({
          id: autorizacion.idSolicitud,
          ...(await this.cliente.consultar(autorizacion.enlaceHash)),
        })),
      ),
    };
  }

  // El QR del asesor solo sirve dentro de la cuenta del titular. Tenerlo no da
  // permiso para autorizar por otra persona.
  async abrirEnlace(cedula: string, token: string) {
    const autorizacion = await this.db.manager.findOne(Autorizacion, {
      where: { enlaceHash: resumirToken(token) },
      relations: { solicitud: { cliente: true } },
    });
    if (!autorizacion) {
      throw new NotFoundException(
        'Ese QR ya no sirve. Pide al asesor que te muestre uno nuevo.',
      );
    }
    const { idSolicitud, solicitud } = autorizacion;
    if (solicitud.cliente.identificacion !== cedula) {
      await this.db.manager.insert(Bitacora, {
        idUsuario: null,
        idSolicitud,
        accion: 'abrir_enlace',
        resultado: RECHAZADO,
        detalle: 'La cuenta del banco es de otra persona',
      });
      throw new ForbiddenException(
        'Esta solicitud está a nombre de otra persona. Pide al asesor que revise la cédula.',
      );
    }
    return { id: idSolicitud };
  }

  async responder(cedula: string, id: string, autoriza: boolean) {
    return this.cliente.responder(await this.buscar(cedula, id), autoriza);
  }

  async revocar(cedula: string, id: string) {
    return this.cliente.revocar(await this.buscar(cedula, id));
  }

  async decidir(cedula: string, id: string, acepta: boolean) {
    return this.cliente.decidir(await this.buscar(cedula, id), acepta);
  }

  // Si la solicitud es de otra persona responde igual que si no existiera
  private async buscar(cedula: string, idSolicitud: string) {
    const autorizacion = await this.db.manager.findOne(Autorizacion, {
      where: {
        idSolicitud,
        solicitud: { cliente: { identificacion: cedula } },
      },
      relations: { solicitud: { cliente: true } },
      order: { fechaEnvio: 'DESC' },
    });
    if (!autorizacion) throw new NotFoundException('La solicitud no existe');
    return autorizacion.enlaceHash;
  }
}
