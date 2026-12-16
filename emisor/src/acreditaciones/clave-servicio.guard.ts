import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { leerSecreto } from '../config/secretos';

// Solo el servicio de crédito conoce esta clave. Sin el guard, cualquiera
// podría pedir la cuota de otra persona con su cédula.
@Injectable()
export class ClaveServicioGuard implements CanActivate {
  private readonly esperada = resumir(leerSecreto('EMISOR_CLAVE_SERVICIO'));

  canActivate(contexto: ExecutionContext): boolean {
    const request = contexto.switchToHttp().getRequest<Request>();
    const recibida = request.header('x-clave-servicio') ?? '';
    if (!timingSafeEqual(resumir(recibida), this.esperada)) {
      throw new UnauthorizedException('Clave de servicio no válida');
    }
    return true;
  }
}

// Se comparan los resúmenes porque timingSafeEqual pide el mismo tamaño
function resumir(clave: string): Buffer {
  return createHash('sha256').update(clave).digest();
}
