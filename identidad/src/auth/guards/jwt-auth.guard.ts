import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { SesionService } from '../sesion.service';

export interface UsuarioToken {
  sub: string;
  username: string;
  roles: string[];
}

export type RequestConUsuario = Request & { usuario?: UsuarioToken };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly sesion: SesionService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const request = contexto.switchToHttp().getRequest<RequestConUsuario>();
    const [tipo, token] = request.headers.authorization?.split(' ') ?? [];
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Falta el token');
    }

    const datos = await this.leerToken(token);
    const roles = await this.sesion.rolesVigentes(datos.sub);
    if (!roles) {
      throw new UnauthorizedException('La cuenta ya no está activa');
    }
    request.usuario = { sub: datos.sub, username: datos.username, roles };
    return true;
  }

  private async leerToken(token: string): Promise<UsuarioToken> {
    try {
      return await this.jwt.verifyAsync<UsuarioToken>(token);
    } catch {
      throw new UnauthorizedException('Token no válido o vencido');
    }
  }
}
