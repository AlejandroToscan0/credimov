import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';

// Límite de peticiones por minuto, IP y ruta (viene del laboratorio 4).
// Se guarda en memoria y solo cuenta en las rutas marcadas con @Limite.
const LIMITE = 'limite_peticiones';
const VENTANA_MS = 60_000;

export const Limite = (porMinuto: number) => SetMetadata(LIMITE, porMinuto);

@Injectable()
export class LimiteGuard implements CanActivate {
  private readonly registros = new Map<
    string,
    { inicio: number; total: number }
  >();

  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const limite = this.reflector.get<number | undefined>(
      LIMITE,
      contexto.getHandler(),
    );
    if (!limite) return true;

    const request = contexto.switchToHttp().getRequest<Request>();
    const clave = `${request.ip}:${request.method}:${request.path}`;
    const ahora = Date.now();
    const registro = this.registros.get(clave);
    if (!registro || ahora - registro.inicio >= VENTANA_MS) {
      this.registros.set(clave, { inicio: ahora, total: 1 });
      return true;
    }

    registro.total += 1;
    if (registro.total > limite) {
      throw new HttpException(
        'Demasiados intentos. Espera un minuto.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
