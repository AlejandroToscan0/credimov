import { Injectable } from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { leerSecreto } from '../config/secretos';

// Código de 6 dígitos del laboratorio 4. En la base solo queda su HMAC-SHA-256.
@Injectable()
export class CodigoService {
  private readonly semilla = leerSecreto('OTP_PEPPER');

  generar(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  // El id de la cuenta entra en el resumen para que dos cuentas con el mismo
  // código no tengan el mismo hash
  resumen(codigo: string, idUsuario: string): string {
    return createHmac('sha256', this.semilla)
      .update(`${idUsuario}:${codigo}`)
      .digest('hex');
  }

  coincide(codigo: string, idUsuario: string, guardado: string): boolean {
    const calculado = Buffer.from(this.resumen(codigo, idUsuario), 'hex');
    const esperado = Buffer.from(guardado, 'hex');
    return (
      calculado.length === esperado.length &&
      timingSafeEqual(calculado, esperado)
    );
  }
}
