import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Bitacora, PERMITIDO } from '../bitacora/bitacora.entity';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { bloquearAutorizacion } from '../cliente/cierre';
import { crearEnlace } from '../cliente/enlace';
import { TEXTO_AUTORIZACION } from '../cliente/texto-autorizacion';
import { ParametrosService } from '../parametros/parametros.service';
import { Persona } from '../personas/persona.entity';
import { buscarUltimaPropuesta } from '../propuestas/buscar-propuesta';
import { resumirPropuesta } from '../propuestas/propuesta.entity';
import { calcularMontoYCuota } from './calculo-solicitud';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { Solicitud } from './entities/solicitud.entity';
import { AUTORIZACION, SOLICITUD } from './estados';

const HORA_MS = 3_600_000;
const MAXIMO_LISTADO = 50;

@Injectable()
export class SolicitudesService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Solicitud)
    private readonly solicitudes: Repository<Solicitud>,
    private readonly parametros: ParametrosService,
  ) {}

  // RF-02. Junto con la solicitud sale el enlace para el celular del cliente.
  async registrar(
    datos: CrearSolicitudDto,
    idAsesor: string,
    ahora = new Date(),
  ) {
    // Se calcula antes de guardar al cliente para no dejar datos si la entrada no es válida
    const { monto, cuotaReferencial } = calcularMontoYCuota(
      datos.precio,
      datos.entrada,
      datos.plazo,
    );
    const enlace = crearEnlace();
    const venceEn = await this.vencimientoEnlace(ahora);

    const solicitud = await this.db.transaction(async (manager) => {
      const cliente = await this.buscarOCrearCliente(manager, datos);
      const guardada = await manager.save(
        manager.create(Solicitud, {
          numero: await this.siguienteNumero(manager),
          cliente,
          idAsesor,
          producto: datos.producto,
          precio: datos.precio,
          entrada: datos.entrada,
          plazoMeses: datos.plazo,
          montoFinanciar: monto,
          cuotaPedida: cuotaReferencial,
          estado: SOLICITUD.PENDIENTE,
        }),
      );
      await manager.insert(Autorizacion, {
        idSolicitud: guardada.id,
        estado: AUTORIZACION.PENDIENTE,
        versionTexto: TEXTO_AUTORIZACION.version,
        celular: datos.celular,
        enlaceHash: enlace.hash,
        fechaEnvio: ahora,
        venceEn,
      });
      await this.anotar(manager, idAsesor, guardada.id, 'registrar_solicitud');
      return guardada;
    });

    return { ...resumir(solicitud), enlaceCliente: enlace.contenido };
  }

  async listar(idAsesor: string) {
    const solicitudes = await this.solicitudes.find({
      where: { idAsesor },
      order: { fechaCreacion: 'DESC' },
      take: MAXIMO_LISTADO,
    });
    return solicitudes.map(resumir);
  }

  async consultar(id: string, idAsesor: string) {
    const solicitud = await this.buscarDelAsesor(id, idAsesor);
    // RF-10: con esto la web le avisa al asesor que ya hay respuesta
    const propuesta = await buscarUltimaPropuesta(this.db.manager, id);
    return {
      ...resumir(solicitud),
      propuesta: propuesta && resumirPropuesta(propuesta),
    };
  }

  // El enlace completo no se guarda, así que reenviar es crear uno nuevo.
  // El anterior deja de funcionar. Solo se puede mientras el cliente no responde:
  // después, quien abra el enlace vería el QR con la cuota.
  async renovarEnlace(id: string, idAsesor: string, ahora = new Date()) {
    await this.buscarDelAsesor(id, idAsesor);
    const enlace = crearEnlace();
    const venceEn = await this.vencimientoEnlace(ahora);

    await this.db.transaction(async (manager) => {
      const autorizacion = await bloquearAutorizacion(manager, id);
      if (autorizacion?.estado !== AUTORIZACION.PENDIENTE) {
        throw new ConflictException(
          'El cliente ya respondió o la solicitud está cerrada',
        );
      }
      await manager.update(
        Autorizacion,
        { id: autorizacion.id },
        { enlaceHash: enlace.hash, venceEn },
      );
      await this.anotar(manager, idAsesor, id, 'renovar_enlace');
    });
    return { enlaceCliente: enlace.contenido };
  }

  // Cada asesor ve solo sus solicitudes. Si es de otro responde igual que si no existiera.
  private async buscarDelAsesor(id: string, idAsesor: string) {
    const solicitud = await this.solicitudes.findOneBy({ id, idAsesor });
    if (!solicitud) throw new NotFoundException('La solicitud no existe');
    return solicitud;
  }

  private async vencimientoEnlace(ahora: Date): Promise<Date> {
    const horas = await this.parametros.obtenerNumero(
      'vigencia_autorizacion_horas',
    );
    return new Date(ahora.getTime() + horas * HORA_MS);
  }

  // Si el cliente ya vino antes se usa la misma persona y se actualiza su celular.
  // El correo solo se llena si estaba vacío: puede ser el de la cuenta de un
  // empleado, y cambiarlo desde aquí permitiría recibir su código.
  private async buscarOCrearCliente(
    manager: EntityManager,
    datos: CrearSolicitudDto,
  ): Promise<Persona> {
    const existente = await manager.findOneBy(Persona, {
      identificacion: datos.cedula,
    });
    const cliente =
      existente ??
      manager.create(Persona, {
        identificacion: datos.cedula,
        nombres: datos.nombres,
        apellidos: datos.apellidos,
      });
    cliente.celular = datos.celular;
    if (!cliente.correo && datos.correo) {
      const ocupado = await manager.existsBy(Persona, { correo: datos.correo });
      if (ocupado) {
        throw new ConflictException('Ese correo pertenece a otra persona');
      }
      cliente.correo = datos.correo;
    }
    return manager.save(cliente);
  }

  private async siguienteNumero(manager: EntityManager): Promise<string> {
    const [{ numero }] = await manager.query<Array<{ numero: string }>>(
      "select nextval('solicitud_numero_seq') as numero",
    );
    return `SOL-${numero.padStart(6, '0')}`;
  }

  private async anotar(
    manager: EntityManager,
    idUsuario: string,
    idSolicitud: string,
    accion: string,
  ) {
    await manager.insert(Bitacora, {
      idUsuario,
      idSolicitud,
      accion,
      resultado: PERMITIDO,
    });
  }
}

// Lo que ve el asesor. No lleva la cuota máxima ni nada de los movimientos.
function resumir(solicitud: Solicitud) {
  return {
    id: solicitud.id,
    numero: solicitud.numero,
    cliente: `${solicitud.cliente.nombres} ${solicitud.cliente.apellidos}`,
    producto: solicitud.producto,
    precio: solicitud.precio,
    entrada: solicitud.entrada,
    montoFinanciar: solicitud.montoFinanciar,
    plazo: solicitud.plazoMeses,
    cuotaPedida: solicitud.cuotaPedida,
    estado: solicitud.estado,
    motivoRevision: solicitud.motivoRevision ?? null,
    fechaCreacion: solicitud.fechaCreacion,
  };
}
