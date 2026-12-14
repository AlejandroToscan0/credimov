import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Persona } from '../usuarios/entities/persona.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { calcularMontoYCuota } from './calculo-solicitud';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { ESTADO_REGISTRADA, Solicitud } from './entities/solicitud.entity';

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
    const numero = await this.siguienteNumero();

    const solicitud = this.solicitudes.create({
      numero,
      cliente,
      asesor: { id: idAsesor } as Usuario,
      producto: datos.producto,
      precio: datos.precio,
      entrada: datos.entrada,
      plazoMeses: datos.plazo,
      montoFinanciar: monto,
      cuotaPedida: cuotaReferencial,
      estado: ESTADO_REGISTRADA,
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
    cliente.celular = datos.celular;
    cliente.correo = datos.correo ?? cliente.correo ?? null;
    return this.personas.save(cliente);
  }

  // Número correlativo, por ejemplo SOL-000012. Si dos asesores registran al
  // mismo tiempo, la restricción unique de la base evita que se repita.
  private async siguienteNumero(): Promise<string> {
    const total = await this.solicitudes.count();
    return `SOL-${String(total + 1).padStart(6, '0')}`;
  }
}
