export type TipoPerfilMovimientos =
  | 'sueldo_fijo'
  | 'independiente'
  | 'temporada'
  | 'ingresos_bajos'
  | 'datos_incompletos';

export type TipoMovimientoSimulado = 'ingreso' | 'egreso';

export interface MetadatosTransferenciaSimulada {
  readonly identificacionTitularOrigen?: string;
  readonly identificacionTitularDestino?: string;
}

export interface PlantillaMovimientoSimulado {
  readonly id: string;
  readonly referenciaOperacion?: string;
  // 0 es el último mes completo
  readonly mesesAtras: 0 | 1 | 2;
  readonly diaDelMes: number;
  readonly tipo: TipoMovimientoSimulado;
  readonly categoria: string | null;
  readonly descripcion: string | null;
  readonly monto: number;
  readonly transferencia?: MetadatosTransferenciaSimulada;
}

export interface PerfilMovimientosSimulado {
  readonly cedula: string;
  readonly perfil: TipoPerfilMovimientos;
  readonly movimientos: readonly PlantillaMovimientoSimulado[];
}

export interface MovimientoSimulado {
  id: string;
  referenciaOperacion?: string;
  fecha: string;
  tipo: TipoMovimientoSimulado;
  categoria: string | null;
  descripcion: string | null;
  monto: number;
  transferencia?: MetadatosTransferenciaSimulada;
  duplicado: boolean;
  duplicadoDe: string | null;
}

export interface ConsultaMovimientosSimulados {
  cedula: string;
  perfil: TipoPerfilMovimientos;
  desde: string;
  hasta: string;
  movimientos: MovimientoSimulado[];
  transferenciasPropias: MovimientoSimulado[];
}

export interface RelojMovimientos {
  ahora(): Date;
}
