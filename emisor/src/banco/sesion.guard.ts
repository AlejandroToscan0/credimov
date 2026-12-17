import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { SesionesService } from './sesiones.service';

export interface PeticionCliente extends Request {
  cedula: string;
}

export function leerToken(peticion: Request): string {
  return (peticion.header('authorization') ?? '').replace(/^Bearer /, '');
}

@Injectable()
export class SesionGuard implements CanActivate {
  constructor(private readonly sesiones: SesionesService) {}

  canActivate(contexto: ExecutionContext): boolean {
    const peticion = contexto.switchToHttp().getRequest<PeticionCliente>();
    peticion.cedula = this.sesiones.validar(leerToken(peticion));
    return true;
  }
}
