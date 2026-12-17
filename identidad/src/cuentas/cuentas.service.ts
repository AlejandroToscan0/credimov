import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { Bitacora, PERMITIDO } from '../bitacora/bitacora.entity';
import { ParametrosService } from '../parametros/parametros.service';
import { Persona } from '../usuarios/entities/persona.entity';
import { Rol } from '../usuarios/entities/rol.entity';
import {
  CUENTA_ACTIVA,
  CUENTA_DESHABILITADA,
  CUENTA_PENDIENTE,
  Usuario,
} from '../usuarios/entities/usuario.entity';
import { UsuarioRol } from '../usuarios/entities/usuario-rol.entity';
import { CodigoService } from './codigo.service';
import { CorreoService } from './correo.service';
import { CrearCuentaDto } from './dto/crear-cuenta.dto';
import { VerificarCuentaDto } from './dto/verificar-cuenta.dto';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';

const RONDAS_BCRYPT = 12;
const CLAVE_DUPLICADA = '23505';
const CODIGO_RECHAZADO = 'Código no válido o vencido';

export interface CuentaResumen {
  id: string;
  username: string;
  nombres: string;
  apellidos: string;
  correo: string | null;
  rol: string | null;
  estado: string;
  correoVerificado: boolean;
}

@Injectable()
export class CuentasService {
  constructor(
    private readonly db: DataSource,
    private readonly parametros: ParametrosService,
    private readonly codigos: CodigoService,
    private readonly correo: CorreoService,
  ) {}

  // RF-17: persona, usuario, rol y código se guardan juntos o no se guarda nada
  async crear(datos: CrearCuentaDto, idAdministrador: string) {
    const codigo = this.codigos.generar();
    const minutos = await this.parametros.obtenerNumero('minutos_codigo');
    // Nadie conoce esta clave: el empleado pone la suya al verificar el correo
    const passwordHash = await bcrypt.hash(
      randomBytes(32).toString('base64url'),
      RONDAS_BCRYPT,
    );

    const usuario = await this.sinDuplicados(() =>
      this.db.transaction(async (manager) => {
        const rol = await manager.findOneBy(Rol, {
          nombre: datos.rol,
          activo: true,
        });
        if (!rol) throw new BadRequestException('El rol no está disponible');

        const persona = await this.buscarOCrearPersona(manager, datos);
        const nuevo = await manager.save(
          manager.create(Usuario, {
            persona,
            username: datos.username,
            passwordHash,
            estado: CUENTA_PENDIENTE,
          }),
        );
        await manager.insert(UsuarioRol, {
          idUsuario: nuevo.id,
          idRol: rol.id,
        });
        await this.guardarCodigo(manager, nuevo.id, codigo, minutos);
        await this.anotar(manager, idAdministrador, 'crear_cuenta', datos);
        return nuevo;
      }),
    );

    const correoEnviado = await this.correo.enviarCodigo(
      datos.correo,
      codigo,
      minutos,
    );
    return {
      id: usuario.id,
      username: usuario.username,
      estado: usuario.estado,
      correoEnviado,
    };
  }

  async verificar(datos: VerificarCuentaDto, ahora = new Date()) {
    const passwordHash = await bcrypt.hash(datos.claveNueva, RONDAS_BCRYPT);
    const intentosMaximos =
      await this.parametros.obtenerNumero('intentos_codigo');

    const activada = await this.db.transaction(async (manager) => {
      const usuario = await this.buscarPendiente(manager, datos.correo);
      if (!usuario) return false;

      // Se bloquea la fila para que dos intentos a la vez no cuenten como uno
      const verificacion = await manager.findOne(VerificacionUsuario, {
        where: { idUsuario: usuario.id, usado: false },
        order: { fechaCreacion: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !verificacion ||
        verificacion.intentos >= intentosMaximos ||
        verificacion.venceEn <= ahora
      ) {
        return false;
      }

      if (
        !this.codigos.coincide(
          datos.codigo,
          usuario.id,
          verificacion.codigoHash,
        )
      ) {
        // No se lanza el error aquí porque la transacción desharía el conteo
        await manager.increment(
          VerificacionUsuario,
          { id: verificacion.id },
          'intentos',
          1,
        );
        return false;
      }

      await manager.update(
        VerificacionUsuario,
        { id: verificacion.id },
        { usado: true },
      );
      await manager.update(
        Usuario,
        { id: usuario.id },
        { estado: CUENTA_ACTIVA, correoVerificado: true, passwordHash },
      );
      await this.anotar(manager, usuario.id, 'verificar_cuenta', usuario);
      return true;
    });

    if (!activada) throw new BadRequestException(CODIGO_RECHAZADO);
    return { estado: CUENTA_ACTIVA };
  }

  // Responde siempre lo mismo para no decir qué correos tienen cuenta
  async reenviar(correo: string) {
    const minutos = await this.parametros.obtenerNumero('minutos_codigo');
    const codigo = this.codigos.generar();
    const hayCuenta = await this.db.transaction(async (manager) => {
      const usuario = await this.buscarPendiente(manager, correo);
      if (!usuario) return false;
      await manager.update(
        VerificacionUsuario,
        { idUsuario: usuario.id, usado: false },
        { usado: true },
      );
      await this.guardarCodigo(manager, usuario.id, codigo, minutos);
      return true;
    });
    if (hayCuenta) await this.correo.enviarCodigo(correo, codigo, minutos);
    return { mensaje: 'Si la cuenta está pendiente, llegará un código nuevo' };
  }

  async listar(): Promise<CuentaResumen[]> {
    const usuarios = await this.db.manager.find(Usuario, {
      relations: { persona: true, roles: true },
      order: { fechaCreacion: 'DESC' },
    });
    return usuarios.map((usuario) => ({
      id: usuario.id,
      username: usuario.username,
      nombres: usuario.persona.nombres,
      apellidos: usuario.persona.apellidos,
      correo: usuario.persona.correo,
      rol:
        usuario.roles.find((asignado) => asignado.activo)?.rol.nombre ?? null,
      estado: usuario.estado,
      correoVerificado: usuario.correoVerificado,
    }));
  }

  async cambiarEstado(
    id: string,
    habilitada: boolean,
    idAdministrador: string,
  ) {
    if (id === idAdministrador) {
      throw new ConflictException('No puedes cambiar el estado de tu cuenta');
    }
    return this.db.transaction(async (manager) => {
      const usuario = await manager.findOneBy(Usuario, { id });
      if (!usuario) throw new NotFoundException('La cuenta no existe');

      // Al habilitar una cuenta que nunca verificó su correo, vuelve a pendiente
      const habilitado = usuario.correoVerificado
        ? CUENTA_ACTIVA
        : CUENTA_PENDIENTE;
      const estado = habilitada ? habilitado : CUENTA_DESHABILITADA;
      await manager.update(
        Usuario,
        { id },
        { estado, intentosFallidos: 0, bloqueadoHasta: null },
      );
      await this.anotar(
        manager,
        idAdministrador,
        habilitada ? 'habilitar_cuenta' : 'deshabilitar_cuenta',
        usuario,
      );
      return { id, estado };
    });
  }

  // Un cliente del almacén también puede ser empleado: se usa la misma persona
  private async buscarOCrearPersona(
    manager: EntityManager,
    datos: CrearCuentaDto,
  ): Promise<Persona> {
    const existente = await manager.findOneBy(Persona, {
      identificacion: datos.cedula,
    });
    const persona =
      existente ??
      manager.create(Persona, {
        identificacion: datos.cedula,
        nombres: datos.nombres,
        apellidos: datos.apellidos,
      });
    persona.correo = datos.correo;
    persona.celular = datos.celular ?? persona.celular ?? null;
    return manager.save(persona);
  }

  private buscarPendiente(manager: EntityManager, correo: string) {
    return manager.findOneBy(Usuario, {
      persona: { correo },
      estado: CUENTA_PENDIENTE,
    });
  }

  private async guardarCodigo(
    manager: EntityManager,
    idUsuario: string,
    codigo: string,
    minutos: number,
  ) {
    const ahora = new Date();
    await manager.insert(VerificacionUsuario, {
      idUsuario,
      codigoHash: this.codigos.resumen(codigo, idUsuario),
      venceEn: new Date(ahora.getTime() + minutos * 60_000),
      fechaCreacion: ahora,
    });
  }

  private async anotar(
    manager: EntityManager,
    idUsuario: string,
    accion: string,
    cuenta: { username: string },
  ) {
    await manager.insert(Bitacora, {
      idUsuario,
      accion,
      resultado: PERMITIDO,
      detalle: `Cuenta ${cuenta.username}`,
    });
  }

  // Cédula, correo y usuario son únicos en la base. Se aprovecha esa restricción
  // en vez de consultar antes, porque dos peticiones a la vez pasarían la consulta.
  private async sinDuplicados<T>(guardar: () => Promise<T>): Promise<T> {
    try {
      return await guardar();
    } catch (error) {
      const { code, constraint } = error as {
        code?: string;
        constraint?: string;
      };
      if (code !== CLAVE_DUPLICADA) throw error;
      if (constraint === 'ak_usuario_username') {
        throw new ConflictException('Ese nombre de usuario ya existe');
      }
      if (constraint === 'ak_persona_correo') {
        throw new ConflictException('Ese correo ya está registrado');
      }
      throw new ConflictException('Esa persona ya tiene una cuenta');
    }
  }
}
