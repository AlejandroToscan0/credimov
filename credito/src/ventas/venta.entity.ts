import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numerico } from '../comun/numerico';

export const TIPO_VENTA = { CREDITO: 'credito', HABITUAL: 'habitual' } as const;
export type TipoVenta = (typeof TIPO_VENTA)[keyof typeof TIPO_VENTA];

export const FORMAS_PAGO = ['efectivo', 'tarjeta', 'transferencia'] as const;
export type FormaPago = (typeof FORMAS_PAGO)[number];

@Entity('venta')
export class Venta {
  @PrimaryGeneratedColumn('uuid', { name: 'id_venta' })
  id: string;

  @Column({ name: 'id_solicitud', type: 'uuid', unique: true })
  idSolicitud: string;

  // Solo en las ventas a crédito
  @Column({ name: 'id_propuesta', type: 'uuid', nullable: true })
  idPropuesta: string | null;

  @Column({ type: 'varchar', length: 20 })
  tipo: TipoVenta;

  @Column({
    name: 'monto_financiado',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numerico,
  })
  montoFinanciado: number | null;

  @Column({
    name: 'diferencia_pagada',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numerico,
  })
  diferenciaPagada: number;

  @Column({
    name: 'forma_pago',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  formaPago: FormaPago | null;
}
