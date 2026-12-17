import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { ParametrosService } from '../parametros/parametros.service';
import { CUENTA_ACTIVA, Usuario } from '../usuarios/entities/usuario.entity';
import { LoginDto } from './dto/login.dto';

export interface RespuestaLogin {
  token: string;
  rol: string | null;
  roles: string[];
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarios: Repository<Usuario>,
    private readonly jwt: JwtService,
    private readonly parametros: ParametrosService,
  ) {}

  async ingresar(datos: LoginDto, ahora = new Date()): Promise<RespuestaLogin> {
    const usuario = await this.usuarios.findOne({
      where: { username: datos.username },
      relations: { roles: true },
    });

    // El mismo mensaje para usuario y clave, así no se sabe cuál falló
    if (!usuario || usuario.estado !== CUENTA_ACTIVA) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > ahora) {
      throw new ForbiddenException({
        mensaje: 'Cuenta bloqueada por intentos fallidos',
        bloqueadoHasta: usuario.bloqueadoHasta,
      });
    }

    const claveCorrecta = await bcrypt.compare(
      datos.clave,
      usuario.passwordHash,
    );
    if (!claveCorrecta) {
      await this.registrarIntentoFallido(usuario, ahora);
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (usuario.intentosFallidos > 0 || usuario.bloqueadoHasta) {
      usuario.intentosFallidos = 0;
      usuario.bloqueadoHasta = null;
      await this.usuarios.save(usuario);
    }

    const roles = (usuario.roles ?? [])
      .filter((asignado) => asignado.activo && asignado.rol.activo)
      .map((asignado) => asignado.rol.nombre);

    const token = await this.jwt.signAsync({
      sub: usuario.id,
      username: usuario.username,
      roles,
    });

    return { token, rol: roles[0] ?? null, roles };
  }

  // Al llegar al máximo de intentos la cuenta se bloquea por los minutos de parametro
  private async registrarIntentoFallido(usuario: Usuario, ahora: Date) {
    const intentosMaximos =
      await this.parametros.obtenerNumero('intentos_login');
    const minutosBloqueo =
      await this.parametros.obtenerNumero('minutos_bloqueo');

    usuario.intentosFallidos += 1;
    if (usuario.intentosFallidos >= intentosMaximos) {
      usuario.bloqueadoHasta = new Date(
        ahora.getTime() + minutosBloqueo * 60000,
      );
      usuario.intentosFallidos = 0;
    }
    await this.usuarios.save(usuario);
  }
}
