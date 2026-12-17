import { Injectable, Logger } from '@nestjs/common';
import { leerSecreto } from '../config/secretos';
import { ParametrosService } from '../parametros/parametros.service';
import { armarContenido, DatosAcreditacion } from './contenido-acreditacion';

const ESPERA_MS = 5000;
export const MOTIVO_SIN_RESPUESTA = 'El servicio de movimientos no respondió';

export type RespuestaEmisor =
  | { resultado: 'acreditada'; datos: DatosAcreditacion; firma: string }
  | { resultado: 'revision'; motivo: string };

// Único lugar desde el que se llama al emisor. Cualquier falla termina en
// revisión, nunca en un crédito negado (RN-05).
@Injectable()
export class EmisorService {
  private readonly logger = new Logger(EmisorService.name);
  private readonly clave = leerSecreto('EMISOR_CLAVE_SERVICIO');

  constructor(private readonly parametros: ParametrosService) {}

  async pedirAcreditacion(
    numeroSolicitud: string,
    cedula: string,
    venceEn: Date,
  ): Promise<RespuestaEmisor> {
    const reglas = await this.leerReglas();
    const base = process.env.EMISOR_URL ?? 'http://localhost:3003';
    try {
      const respuesta = await fetch(`${base}/acreditaciones`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-clave-servicio': this.clave,
        },
        body: JSON.stringify({
          numeroSolicitud,
          cedula,
          venceEn: venceEn.toISOString(),
          reglas,
        }),
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      if (!respuesta.ok) {
        throw new Error(`El emisor respondió ${respuesta.status}`);
      }
      return interpretar(await respuesta.json(), numeroSolicitud, venceEn);
    } catch (error) {
      this.logger.warn(`Solicitud ${numeroSolicitud}: ${String(error)}`);
      return { resultado: 'revision', motivo: MOTIVO_SIN_RESPUESTA };
    }
  }

  // Los valores los fija la gerencia en la tabla parametro. El emisor no usa
  // esta base, por eso viajan en la petición.
  private async leerReglas() {
    return {
      porcentajeCuotaMaxima: await this.parametros.obtenerNumero(
        'porcentaje_cuota_maxima',
      ),
      mesesRequeridos: await this.parametros.obtenerNumero('meses_requeridos'),
      porcentajeVariacionMaxima: await this.parametros.obtenerNumero(
        'porcentaje_variacion_maxima',
      ),
    };
  }
}

interface CuerpoEmisor {
  resultado?: unknown;
  motivo?: unknown;
  codigo?: unknown;
  cuotaMaxima?: unknown;
  mesesEvaluados?: unknown;
  firma?: unknown;
  contenidoQr?: unknown;
}

// Se revisa lo que llega antes de guardarlo: si algo no cuadra con la
// solicitud que se pidió, no se toma como acreditación.
function interpretar(
  cuerpo: unknown,
  numeroSolicitud: string,
  venceEn: Date,
): RespuestaEmisor {
  const { resultado, motivo, codigo, cuotaMaxima, mesesEvaluados, ...resto } = (
    typeof cuerpo === 'object' && cuerpo !== null ? cuerpo : {}
  ) as CuerpoEmisor;

  if (resultado === 'revision' && typeof motivo === 'string') {
    return { resultado, motivo: motivo.slice(0, 200) };
  }
  if (
    resultado !== 'acreditada' ||
    typeof codigo !== 'string' ||
    !/^AC-[0-9A-F]{12}$/.test(codigo) ||
    typeof cuotaMaxima !== 'number' ||
    !(cuotaMaxima >= 0) ||
    typeof mesesEvaluados !== 'number' ||
    typeof resto.firma !== 'string'
  ) {
    throw new Error('La respuesta del emisor no tiene el formato esperado');
  }

  const datos = {
    codigo,
    numeroSolicitud,
    cuotaMaxima,
    mesesEvaluados,
    venceEn,
  };
  if (armarContenido(datos, resto.firma) !== resto.contenidoQr) {
    throw new Error('La acreditación no corresponde a la solicitud');
  }
  return { resultado, datos, firma: resto.firma };
}
