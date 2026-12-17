import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../comun/numerico';

export const TIPO_PROPUESTA = {
  COMPLETO: 'completo',
  PARCIAL: 'parcial',
  NO_RECOMENDADO: 'no_recomendado',
} as const;

export type TipoPropuesta =
  (typeof TIPO_PROPUESTA)[keyof typeof TIPO_PROPUESTA];

// Cada cambio del responsable es una fila nueva, la versión anterior no se toca
@Entity('propuesta')
export class Propuesta {
  @PrimaryGeneratedColumn('uuid', { name: 'id_propuesta' })
  id: string;

  @Column({ name: 'id_solicitud', type: 'uuid' })
  idSolicitud: string;

  @Column({ name: 'id_responsable', type: 'uuid' })
  idResponsable: string;

  @Column({ type: 'smallint' })
  version: number;

  @Column({ type: 'varchar', length: 20 })
  tipo: TipoPropuesta;

  // Se guarda aparte para saber cuándo el responsable decidió otra cosa
  @Column({ name: 'sugerencia_sistema', type: 'varchar', length: 20 })
  sugerenciaSistema: TipoPropuesta;

  @Column({
    name: 'monto_financiado',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numerico,
  })
  montoFinanciado: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numerico,
  })
  cuota: number | null;

  @Column({ name: 'plazo_meses', type: 'smallint', nullable: true })
  plazoMeses: number | null;

  // Lo que el cliente paga aparte
  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numerico,
  })
  diferencia: number;

  @Column({ length: 300 })
  motivo: string;

  @Column({
    name: 'decision_cliente',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  decisionCliente: string | null;

  @Column({ name: 'fecha_decision', type: 'timestamp', nullable: true })
  fechaDecision: Date | null;

  @Column({ name: 'fecha_registro', type: 'timestamp' })
  fechaRegistro: Date;
}

// Lo que ven el asesor, el responsable y el cliente
export function resumirPropuesta(propuesta: Propuesta) {
  return {
    version: propuesta.version,
    tipo: propuesta.tipo,
    montoFinanciado: propuesta.montoFinanciado,
    cuota: propuesta.cuota,
    plazo: propuesta.plazoMeses,
    diferencia: propuesta.diferencia,
    motivo: propuesta.motivo,
    decision: propuesta.decisionCliente,
  };
}
