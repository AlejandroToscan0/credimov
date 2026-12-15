export type TipoPerfilMovimientos =
  | 'sueldo_fijo'
  | 'independiente'
  | 'temporada'
  | 'ingresos_bajos'
  | 'datos_incompletos';

export type TipoMovimientoSimulado = 'ingreso' | 'egreso';

export interface PlantillaMovimientoSimulado {
  readonly id: string;
  readonly mesesAtras: 0 | 1 | 2;
  readonly diaDelMes: number;
  readonly tipo: TipoMovimientoSimulado;
  readonly categoria: string | null;
  readonly descripcion: string | null;
  readonly monto: number;
}

export interface PerfilMovimientosSimulado {
  readonly cedula: string;
  readonly perfil: TipoPerfilMovimientos;
  readonly movimientos: readonly PlantillaMovimientoSimulado[];
}

export interface MovimientoSimulado {
  id: string;
  fecha: string;
  tipo: TipoMovimientoSimulado;
  categoria: string | null;
  descripcion: string | null;
  monto: number;
}

export interface ConsultaMovimientosSimulados {
  cedula: string;
  perfil: TipoPerfilMovimientos;
  desde: string;
  hasta: string;
  movimientos: MovimientoSimulado[];
}

export interface RelojMovimientos {
  ahora(): Date;
}
