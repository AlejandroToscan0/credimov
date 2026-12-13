import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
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
  ) {}

  async ingresar(datos: LoginDto): Promise<RespuestaLogin> {
    const usuario = await this.usuarios.findOne({
      where: { username: datos.username },
      relations: { roles: true },
    });

    // El mismo mensaje para usuario y clave, así no se sabe cuál falló
    if (!usuario || usuario.estado !== 'activo') {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    const claveCorrecta = await bcrypt.compare(
      datos.clave,
      usuario.passwordHash,
    );
    if (!claveCorrecta) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    const roles = (usuario.roles ?? [])
      .filter((asignado) => asignado.estado === 'activo')
      .map((asignado) => asignado.rol.nombre);

    const token = await this.jwt.signAsync({
      sub: usuario.id,
      username: usuario.username,
      roles,
    });

    return { token, rol: roles[0] ?? null, roles };
  }
}
