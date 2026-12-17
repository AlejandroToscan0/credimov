import { Injectable } from '@nestjs/common';
import { createPublicKey, KeyObject, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Comprueba la firma del emisor. Aquí solo está la clave pública, con ella no
// se puede crear una acreditación.
@Injectable()
export class VerificadorService {
  private readonly clave = leerClave();

  esValida(texto: string, firma: string): boolean {
    return verify(
      'sha256',
      Buffer.from(texto, 'utf8'),
      { key: this.clave, dsaEncoding: 'ieee-p1363' },
      Buffer.from(firma, 'base64url'),
    );
  }
}

function leerClave(): KeyObject {
  const ruta =
    process.env.EMISOR_CLAVE_PUBLICA ?? '../claves/emisor_publica.pem';
  try {
    return createPublicKey(readFileSync(ruta));
  } catch (error) {
    throw new Error(
      `No se pudo leer la clave pública del emisor en ${ruta} (${String(error)}). Si no existe, créala con: npm run claves, desde emisor/`,
    );
  }
}
