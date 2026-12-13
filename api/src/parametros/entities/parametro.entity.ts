import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Valores de negocio que se pueden cambiar sin tocar el código (RN-01 a RN-05)
@Entity('parametro')
export class Parametro {
  @PrimaryGeneratedColumn('uuid', { name: 'id_parametro' })
  id: string;

  @Column({ length: 40, unique: true })
  clave: string;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  valor: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;
}
