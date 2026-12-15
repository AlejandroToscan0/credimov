import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('persona')
export class Persona {
  @PrimaryGeneratedColumn('uuid', { name: 'id_persona' })
  id: string;

  // Cédula o RUC
  @Column({ length: 13, unique: true })
  identificacion: string;

  @Column({ length: 80 })
  nombres: string;

  @Column({ length: 80 })
  apellidos: string;

  @Column({ type: 'varchar', length: 120, nullable: true, unique: true })
  correo: string | null;

  @Column({ type: 'varchar', length: 15, nullable: true })
  celular: string | null;

  @CreateDateColumn({ name: 'fecha_registro', type: 'timestamp' })
  fechaRegistro: Date;
}
