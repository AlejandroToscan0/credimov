import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Persona } from '../usuarios/entities/persona.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { calcularMontoYCuota } from './calculo-solicitud';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { Solicitud } from './entities/solicitud.entity';

@Injectable()
export class SolicitudesService {
  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudes: Repository<Solicitud>,
    @InjectRepository(Persona)
    private readonly personas: Repository<Persona>,
  ) {}

  async registrar(
    datos: CrearSolicitudDto,
    idAsesor: string,
  ): Promise<Solicitud> {
    // Se calcula antes de guardar al cliente para no dejar datos si la entrada no es válida
    const { monto, cuotaReferencial } = calcularMontoYCuota(
      datos.precio,
      datos.entrada,
      datos.plazo,
    );
    const cliente = await this.buscarOCrearCliente(datos);

    const solicitud = this.solicitudes.create({
      cliente,
      asesor: { id: idAsesor } as Usuario,
      producto: datos.producto,
      precio: datos.precio,
      entrada: datos.entrada,
      plazoMeses: datos.plazo,
      monto,
      cuotaReferencial,
      estado: 'pendiente',
    });
    return this.solicitudes.save(solicitud);
  }

  // Si el cliente ya vino antes se usa la misma persona y se actualizan sus datos de contacto
  private async buscarOCrearCliente(
    datos: CrearSolicitudDto,
  ): Promise<Persona> {
    const existente = await this.personas.findOne({
      where: { identificacion: datos.cedula },
    });
    const cliente =
      existente ??
      this.personas.create({
        identificacion: datos.cedula,
        nombres: datos.nombres,
        apellidos: datos.apellidos,
      });
    cliente.telefono = datos.telefono;
    cliente.correo = datos.correo ?? cliente.correo ?? null;
    return this.personas.save(cliente);
  }
}
