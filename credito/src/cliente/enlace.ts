import { createHash, randomBytes } from 'node:crypto';

const PREFIJO = 'CREDIMOV|ENLACE|';

export interface Enlace {
  // Lo que va en el QR que el cliente lee desde su banco
  contenido: string;
  // Lo único que se guarda en la base
  hash: string;
}

export function resumirToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function crearEnlace(): Enlace {
  const token = randomBytes(32).toString('base64url');
  return { contenido: `${PREFIJO}${token}`, hash: resumirToken(token) };
}
