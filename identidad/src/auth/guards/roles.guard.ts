import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../roles.decorator';
import { RequestConUsuario } from './jwt-auth.guard';

// El permiso se revisa aquí, en el servidor, aunque la web ya esconda el menú
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!permitidos || permitidos.length === 0) {
      return true;
    }

    const request = contexto.switchToHttp().getRequest<RequestConUsuario>();
    const roles = request.usuario?.roles ?? [];
    if (!roles.some((rol) => permitidos.includes(rol))) {
      throw new ForbiddenException('No tiene permiso para esta acción');
    }
    return true;
  }
}
