import type { MovimientoSimulado } from '../movimientos/movimientos-simulados.types';
import {
  Clasificacion,
  clasificarMovimientos,
  mesDe,
  MovimientoClasificado,
} from './clasificar-movimientos';

// Los fija la gerencia del almacén y llegan en cada petición
export interface Reglas {
  porcentajeCuotaMaxima: number;
  mesesRequeridos: number;
  porcentajeVariacionMaxima: number;
}

export type Evaluacion =
  | { resultado: 'acreditada'; cuotaMaxima: number; mesesEvaluados: number }
  | { resultado: 'revision'; motivo: string };

// El motivo lo lee el almacén, por eso no lleva montos ni porcentajes
export function evaluarCapacidad(
  movimientos: readonly MovimientoSimulado[],
  reglas: Reglas,
): Evaluacion {
  const validos = clasificarMovimientos(movimientos).filter(
    ({ clasificacion }) => clasificacion !== 'duplicado',
  );
  const meses = [...new Set(validos.map(mesDe))];

  if (meses.length < reglas.mesesRequeridos) {
    return revision(
      `Solo hay movimientos de ${meses.length} de los ${reglas.mesesRequeridos} meses que se necesitan`,
    );
  }
  if (
    validos.some(({ categoria, descripcion }) => !categoria || !descripcion)
  ) {
    return revision('Hay movimientos sin categoría o sin descripción');
  }

  const ingresos = totalesPorMes(validos, 'ingreso_recurrente', meses);
  if (variacion(ingresos) > reglas.porcentajeVariacionMaxima) {
    return revision('Los ingresos cambian demasiado de un mes a otro');
  }

  // RN-01: porcentaje × (promedio de ingresos − promedio de gastos fijos).
  // Se trabaja en centavos y se redondea hacia abajo para no pasarse de la regla.
  const gastosFijos = totalesPorMes(validos, 'gasto_fijo', meses);
  const disponible = sumar(ingresos) - sumar(gastosFijos);
  const cuotaCentavos = Math.floor(
    (disponible * reglas.porcentajeCuotaMaxima) / (100 * meses.length),
  );
  return {
    resultado: 'acreditada',
    // Si no queda disponible se acredita 0 y el almacén no recomienda el crédito
    cuotaMaxima: Math.max(cuotaCentavos, 0) / 100,
    mesesEvaluados: meses.length,
  };
}

// Lo mismo que usa la RN-01, pero para mostrárselo al cliente en su banco
export function promediosMensuales(movimientos: readonly MovimientoSimulado[]) {
  const validos = clasificarMovimientos(movimientos);
  const meses = [
    ...new Set(
      validos
        .filter(({ clasificacion }) => clasificacion !== 'duplicado')
        .map(mesDe),
    ),
  ];
  const promedio = (clasificacion: Clasificacion) =>
    meses.length === 0
      ? 0
      : Math.round(
          sumar(totalesPorMes(validos, clasificacion, meses)) / meses.length,
        ) / 100;
  return {
    ingresos: promedio('ingreso_recurrente'),
    gastosFijos: promedio('gasto_fijo'),
    meses: meses.length,
  };
}

// RN-05. El documento no da la fórmula: usamos la del prototipo,
// (mes más alto − mes más bajo) / promedio.
export function variacion(totales: readonly number[]): number {
  const promedio = sumar(totales) / totales.length;
  if (!promedio) return 0;
  return ((Math.max(...totales) - Math.min(...totales)) / promedio) * 100;
}

function totalesPorMes(
  movimientos: readonly MovimientoClasificado[],
  clasificacion: Clasificacion,
  meses: readonly string[],
): number[] {
  return meses.map((mes) =>
    sumar(
      movimientos
        .filter(
          (movimiento) =>
            movimiento.clasificacion === clasificacion &&
            mesDe(movimiento) === mes,
        )
        .map(({ monto }) => Math.round(monto * 100)),
    ),
  );
}

function sumar(valores: readonly number[]): number {
  return valores.reduce((total, valor) => total + valor, 0);
}

function revision(motivo: string): Evaluacion {
  return { resultado: 'revision', motivo };
}
