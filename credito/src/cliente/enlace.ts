import { createHash, randomBytes } from 'node:crypto';

const PREFIJO = 'CREDIMOV|ENLACE|';

export interface Enlace {
  // Lo que va en el QR que lee la app del cliente
  contenido: string;
  // Lo único que se guarda en la base
  hash: string;
}

export function resumirToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// El cliente entra con el token de su enlace o, si viene desde su banco, con la
// autorización que el servicio ya buscó por su cédula
export type Acceso = string | { enlaceHash: string };

export function hashDe(acceso: Acceso): string {
  return typeof acceso === 'string' ? resumirToken(acceso) : acceso.enlaceHash;
}

export function crearEnlace(): Enlace {
  const token = randomBytes(32).toString('base64url');
  return { contenido: `${PREFIJO}${token}`, hash: resumirToken(token) };
}
