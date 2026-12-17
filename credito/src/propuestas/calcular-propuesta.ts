import { BadRequestException } from '@nestjs/common';
import { TIPO_PROPUESTA, TipoPropuesta } from './propuesta.entity';

export interface Compra {
  montoFinanciar: number;
  plazoMeses: number;
  cuotaPedida: number;
}

export interface ReglasSugerencia {
  porcentajeMinimoParcial: number;
  redondeoParcial: number;
}

export interface Sugerencia {
  tipo: TipoPropuesta;
  monto: number;
}

const centavos = (valor: number) => Math.round(valor * 100);

// RN-03. Es solo una sugerencia, la decisión la registra el responsable.
export function sugerir(
  compra: Compra,
  cuotaMaxima: number,
  reglas: ReglasSugerencia,
): Sugerencia {
  const maxima = centavos(cuotaMaxima);
  const pedida = centavos(compra.cuotaPedida);
  if (pedida <= maxima) {
    return { tipo: TIPO_PROPUESTA.COMPLETO, monto: compra.montoFinanciar };
  }

  // El monto parcial baja al múltiplo anterior para que la cuota no se pase
  const multiplo = centavos(reglas.redondeoParcial);
  const parcial =
    Math.floor((maxima * compra.plazoMeses) / multiplo) * multiplo;
  const cubreElMinimo = maxima * 100 >= pedida * reglas.porcentajeMinimoParcial;
  if (
    cubreElMinimo &&
    parcial > 0 &&
    parcial < centavos(compra.montoFinanciar)
  ) {
    return { tipo: TIPO_PROPUESTA.PARCIAL, monto: parcial / 100 };
  }
  return { tipo: TIPO_PROPUESTA.NO_RECOMENDADO, monto: 0 };
}

export interface DatosPropuesta {
  tipo: TipoPropuesta;
  monto?: number;
  plazo?: number;
}

// Revisa que el monto corresponda al tipo y saca la cuota y la diferencia
export function armarPropuesta(compra: Compra, datos: DatosPropuesta) {
  const solicitado = centavos(compra.montoFinanciar);
  if (datos.tipo === TIPO_PROPUESTA.NO_RECOMENDADO) {
    return {
      montoFinanciado: 0,
      cuota: null,
      plazoMeses: null,
      diferencia: compra.montoFinanciar,
    };
  }

  const monto =
    datos.tipo === TIPO_PROPUESTA.COMPLETO
      ? solicitado
      : centavos(datos.monto ?? 0);
  if (datos.tipo === TIPO_PROPUESTA.PARCIAL) {
    if (monto <= 0) {
      throw new BadRequestException('El crédito parcial necesita un monto');
    }
    if (monto >= solicitado) {
      throw new BadRequestException(
        'El crédito parcial debe ser menor que el monto solicitado',
      );
    }
  }
  const plazoMeses = datos.plazo ?? compra.plazoMeses;
  return {
    montoFinanciado: monto / 100,
    cuota: Math.round(monto / plazoMeses) / 100,
    plazoMeses,
    diferencia: (solicitado - monto) / 100,
  };
}
