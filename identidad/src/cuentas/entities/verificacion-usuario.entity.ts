import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('verificacion_usuario')
export class VerificacionUsuario {
  @PrimaryGeneratedColumn('uuid', { name: 'id_verificacion' })
  id: string;

  @Column({ name: 'id_usuario', type: 'uuid' })
  idUsuario: string;

  @Column({ name: 'codigo_hash', length: 64 })
  codigoHash: string;

  @Column({ name: 'vence_en', type: 'timestamp' })
  venceEn: Date;

  @Column({ type: 'smallint', default: 0 })
  intentos: number;

  @Column({ default: false })
  usado: boolean;

  @Column({ name: 'fecha_creacion', type: 'timestamp' })
  fechaCreacion: Date;
}
