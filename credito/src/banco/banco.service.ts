import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ClienteService } from '../cliente/cliente.service';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { EmisorService } from '../emisor/emisor.service';

const MAXIMO = 10;

// Lo que el banco puede hacer por un cliente que ya entró con su clave. Las
// reglas son las mismas del enlace, aquí solo cambia cómo se lo identifica.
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
          ...(await this.cliente.consultar(autorizacion)),
        })),
      ),
    };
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
    return autorizacion;
  }
}
