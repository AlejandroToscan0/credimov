import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

// Valores de negocio que se pueden cambiar sin tocar el código (RN-01 a RN-06).
// En el DER el valor es texto, por eso se convierte al leerlo.
@Entity('parametro')
export class Parametro {
  @PrimaryGeneratedColumn('uuid', { name: 'id_parametro' })
  id: string;

  @Column({ length: 50, unique: true })
  clave: string;

  @Column({ length: 50 })
  valor: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  descripcion: string | null;

  @Column({ name: 'id_usuario_modifica', type: 'uuid', nullable: true })
  idUsuarioModifica: string | null;

  @UpdateDateColumn({ name: 'fecha_actualizacion', type: 'timestamp' })
  fechaActualizacion: Date;
}
