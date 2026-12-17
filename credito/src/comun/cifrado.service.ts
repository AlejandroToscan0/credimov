import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITMO = 'aes-256-gcm';

// Cifra la cuota máxima antes de guardarla (RNF-03)
@Injectable()
export class CifradoService {
  private readonly clave = leerClave();

  cifrar(texto: string): string {
    const iv = randomBytes(12);
    const cifrador = createCipheriv(ALGORITMO, this.clave, iv);
    const datos = Buffer.concat([
      cifrador.update(texto, 'utf8'),
      cifrador.final(),
    ]);
    return [iv, cifrador.getAuthTag(), datos]
      .map((parte) => parte.toString('base64url'))
      .join('.');
  }

  descifrar(guardado: string): string {
    const [iv, etiqueta, datos] = guardado
      .split('.')
      .map((parte) => Buffer.from(parte, 'base64url'));
    const descifrador = createDecipheriv(ALGORITMO, this.clave, iv, {
      authTagLength: 16,
    });
    descifrador.setAuthTag(etiqueta);
    return Buffer.concat([
      descifrador.update(datos),
      descifrador.final(),
    ]).toString('utf8');
  }
}

function leerClave(): Buffer {
  const valor = process.env.CIFRADO_CLAVE ?? '';
  if (!/^[0-9a-f]{64}$/i.test(valor)) {
    throw new Error('CIFRADO_CLAVE debe tener 64 caracteres hexadecimales');
  }
  return Buffer.from(valor, 'hex');
}
