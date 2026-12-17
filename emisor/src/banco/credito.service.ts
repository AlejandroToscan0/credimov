import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { leerSecreto } from '../config/secretos';
import type { Reglas } from '../evaluacion/evaluar-capacidad';

// Al autorizar, el almacén vuelve a llamar al emisor y espera hasta 5 segundos
const ESPERA_MS = 8000;

export interface SolicitudesAlmacen {
  reglas: Reglas;
  solicitudes: unknown[];
}

// Único lugar desde el que el banco llama al almacén, siempre por un cliente
// que ya entró con su clave.
@Injectable()
export class CreditoService {
  private readonly logger = new Logger(CreditoService.name);
  private readonly clave = leerSecreto('EMISOR_CLAVE_SERVICIO');

  listar(cedula: string) {
    return this.pedir<SolicitudesAlmacen>(cedula, '');
  }

  enviar(cedula: string, ruta: string, datos: object = {}) {
    return this.pedir<object>(cedula, ruta, datos);
  }

  private async pedir<T>(cedula: string, ruta: string, datos?: object) {
    const base = process.env.CREDITO_URL ?? 'http://localhost:3002';
    let respuesta: Response;
    let cuerpo: unknown;
    try {
      respuesta = await fetch(`${base}/banco/solicitudes${ruta}`, {
        method: datos ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-clave-servicio': this.clave,
          'x-cliente-cedula': cedula,
        },
        body: datos && JSON.stringify(datos),
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      cuerpo = await respuesta.json();
    } catch (error) {
      return this.sinRespuesta(String(error));
    }
    if (respuesta.ok) return cuerpo as T;

    const { message } = (cuerpo ?? {}) as { message?: unknown };
    // Un 401 sería por la clave de servicio, no por algo que hizo el cliente
    if (
      respuesta.status >= 500 ||
      respuesta.status === 401 ||
      typeof message !== 'string'
    ) {
      return this.sinRespuesta(`respondió ${respuesta.status}`);
    }
    throw new HttpException(message, respuesta.status);
  }

  private sinRespuesta(motivo: string): never {
    this.logger.warn(`Almacén: ${motivo}`);
    throw new ServiceUnavailableException(
      'El almacén no responde. Vuelve a intentarlo.',
    );
  }
}
