import { generateKeyPairSync, KeyObject, sign } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Par de claves que solo existe durante la prueba. Deja la pública en un
// archivo temporal, que es donde la busca el servicio.
export function crearClavesDePrueba() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const ruta = join(mkdtempSync(join(tmpdir(), 'credimov-')), 'publica.pem');
  writeFileSync(ruta, publicKey.export({ type: 'spki', format: 'pem' }));
  return { ruta, firmar: (texto: string) => firmar(texto, privateKey) };
}

function firmar(texto: string, clave: KeyObject): string {
  return sign('sha256', Buffer.from(texto, 'utf8'), {
    key: clave,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
}
