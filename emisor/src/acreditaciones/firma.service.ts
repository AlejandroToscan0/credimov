import { Injectable } from '@nestjs/common';
import { createPrivateKey, KeyObject, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Único servicio que tiene la clave privada. Quien tenga la pública puede
// comprobar la firma, pero no crear una.
@Injectable()
export class FirmaService {
  private readonly clave = leerClave();

  // ECDSA P-256 con SHA-256 (RNF-04). En formato P1363 la firma mide siempre
  // 64 bytes y el QR queda más pequeño.
  firmar(texto: string): string {
    return sign('sha256', Buffer.from(texto, 'utf8'), {
      key: this.clave,
      dsaEncoding: 'ieee-p1363',
    }).toString('base64url');
  }
}

function leerClave(): KeyObject {
  const ruta =
    process.env.EMISOR_CLAVE_PRIVADA ?? '../claves/emisor_privada.pem';
  let clave: KeyObject;
  try {
    clave = createPrivateKey(readFileSync(ruta));
  } catch (error) {
    throw new Error(
      `No se pudo leer la clave privada en ${ruta} (${String(error)}). Si no existe, créala con: npm run claves`,
    );
  }
  if (clave.asymmetricKeyDetails?.namedCurve !== 'prime256v1') {
    throw new Error('La clave del emisor debe ser P-256');
  }
  return clave;
}
