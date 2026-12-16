import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const ACREDITACION_EMITIDA = 'emitida';

@Entity('acreditacion')
export class Acreditacion {
  @PrimaryGeneratedColumn('uuid', { name: 'id_acreditacion' })
  id: string;

  @Column({ name: 'id_autorizacion', type: 'uuid', unique: true })
  idAutorizacion: string;

  @Column({ length: 20, unique: true })
  codigo: string;

  // Cifrada con AES-256 (RNF-03). Se borra al cerrar o revocar.
  @Column({
    name: 'cuota_maxima',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  cuotaMaximaCifrada: string | null;

  @Column({ name: 'meses_evaluados', type: 'smallint' })
  mesesEvaluados: number;

  @Column({ length: 200 })
  firma: string;

  @Column({ length: 20 })
  estado: string;

  @Column({ name: 'fecha_emision', type: 'timestamp' })
  fechaEmision: Date;

  @Column({ name: 'vence_en', type: 'timestamp' })
  venceEn: Date;
}
