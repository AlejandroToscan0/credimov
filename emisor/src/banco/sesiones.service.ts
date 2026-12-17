import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { CUENTAS_SIMULADAS } from './cuentas-simuladas';

const MINUTO_MS = 60_000;
const SESION_MS = 15 * MINUTO_MS;
const MAXIMO_INTENTOS = 5;
const BLOQUEO_MS = 15 * MINUTO_MS;

// Sesiones de los clientes del banco. Se guardan en memoria porque el emisor no
// usa base de datos: si se reinicia, el cliente vuelve a entrar.
@Injectable()
export class SesionesService {
  private readonly clave = leerClaveDemo();
  private readonly sesiones = new Map<
    string,
    { cedula: string; venceEn: number }
  >();
  private readonly fallos = new Map<
    string,
    { intentos: number; hasta: number }
  >();

  ingresar(cedula: string, clave: string, ahora = Date.now()) {
    const cuenta = CUENTAS_SIMULADAS.find((c) => c.cedula === cedula);
    const previos = this.fallos.get(cedula);
    if (previos && previos.hasta > ahora) {
      throw new HttpException(
        'Cuenta bloqueada por varios intentos. Espera 15 minutos.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (!timingSafeEqual(resumir(clave), this.clave) || !cuenta) {
      if (cuenta) this.anotarFallo(cedula, ahora);
      throw new UnauthorizedException('Cédula o clave incorrectas');
    }

    this.fallos.delete(cedula);
    this.borrarVencidas(ahora);
    const token = randomBytes(32).toString('base64url');
    this.sesiones.set(token, { cedula, venceEn: ahora + SESION_MS });
    return { token, titular: cuenta.titular };
  }

  // Devuelve la cédula de quien entró y le da 15 minutos más
  validar(token: string, ahora = Date.now()): string {
    const sesion = this.sesiones.get(token);
    if (!sesion || sesion.venceEn <= ahora) {
      this.sesiones.delete(token);
      throw new UnauthorizedException(
        'Tu sesión del banco terminó. Vuelve a entrar.',
      );
    }
    sesion.venceEn = ahora + SESION_MS;
    return sesion.cedula;
  }

  salir(token: string) {
    this.sesiones.delete(token);
  }

  private anotarFallo(cedula: string, ahora: number) {
    const previos = this.fallos.get(cedula);
    const intentos = (previos?.intentos ?? 0) + 1;
    this.fallos.set(
      cedula,
      intentos >= MAXIMO_INTENTOS
        ? { intentos: 0, hasta: ahora + BLOQUEO_MS }
        : { intentos, hasta: 0 },
    );
  }

  private borrarVencidas(ahora: number) {
    for (const [token, { venceEn }] of this.sesiones) {
      if (venceEn <= ahora) this.sesiones.delete(token);
    }
  }
}

function leerClaveDemo(): Buffer {
  const clave = process.env.BANCO_CLAVE_DEMO ?? '';
  if (!/^\d{6}$/.test(clave)) {
    throw new Error(
      'Falta BANCO_CLAVE_DEMO o no tiene 6 dígitos. Se crea con: node scripts/preparar-entorno.mjs',
    );
  }
  return resumir(clave);
}

// Se comparan los resúmenes porque timingSafeEqual pide el mismo tamaño
function resumir(texto: string): Buffer {
  return createHash('sha256').update(texto).digest();
}
