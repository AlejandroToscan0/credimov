import type { MovimientoSimulado } from '../movimientos/movimientos-simulados.types';

export type Clasificacion =
  'ingreso_recurrente' | 'gasto_fijo' | 'duplicado' | 'otro';

export type MovimientoClasificado = MovimientoSimulado & {
  clasificacion: Clasificacion;
};

export interface CriteriosClasificacion {
  mesesIngresoRecurrente: number;
  categoriasGastoFijo: readonly string[];
}

// Sección 4.1 del documento: ingreso recurrente es el que aparece en al menos
// dos meses, y gasto fijo es arriendo, servicios básicos y cuotas.
export const CRITERIOS: CriteriosClasificacion = {
  mesesIngresoRecurrente: 2,
  categoriasGastoFijo: [
    'vivienda',
    'servicios',
    'telefonia',
    'prestamo',
    'seguro',
  ],
};

export function mesDe(movimiento: { fecha: string }): string {
  return movimiento.fecha.slice(0, 7);
}

// Un ingreso es recurrente si su categoría aparece en varios meses distintos.
// Sin categoría no se puede saber de dónde viene, por eso queda como otro.
export function clasificarMovimientos(
  movimientos: readonly MovimientoSimulado[],
  criterios: CriteriosClasificacion = CRITERIOS,
): MovimientoClasificado[] {
  const mesesPorIngreso = contarMesesPorIngreso(movimientos);

  return movimientos.map((movimiento) => ({
    ...movimiento,
    clasificacion: clasificar(movimiento, mesesPorIngreso, criterios),
  }));
}

function clasificar(
  movimiento: MovimientoSimulado,
  mesesPorIngreso: Map<string, Set<string>>,
  criterios: CriteriosClasificacion,
): Clasificacion {
  if (movimiento.duplicado) return 'duplicado';
  const categoria = movimiento.categoria;
  if (!categoria) return 'otro';

  if (movimiento.tipo === 'ingreso') {
    const meses = mesesPorIngreso.get(categoria)?.size ?? 0;
    return meses >= criterios.mesesIngresoRecurrente
      ? 'ingreso_recurrente'
      : 'otro';
  }
  return criterios.categoriasGastoFijo.includes(categoria)
    ? 'gasto_fijo'
    : 'otro';
}

function contarMesesPorIngreso(
  movimientos: readonly MovimientoSimulado[],
): Map<string, Set<string>> {
  const meses = new Map<string, Set<string>>();
  for (const movimiento of movimientos) {
    const { tipo, categoria, duplicado } = movimiento;
    if (tipo !== 'ingreso' || !categoria || duplicado) continue;
    const vistos = meses.get(categoria) ?? new Set<string>();
    meses.set(categoria, vistos.add(mesDe(movimiento)));
  }
  return meses;
}
