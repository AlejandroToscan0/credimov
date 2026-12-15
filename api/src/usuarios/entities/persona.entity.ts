import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('persona')
export class Persona {
  @PrimaryGeneratedColumn('uuid', { name: 'id_persona' })
  id: string;

  @Column({ length: 100 })
  nombres: string;

  @Column({ length: 100 })
  apellidos: string;

  // Cédula del cliente o del empleado
  @Column({ length: 20, unique: true })
  identificacion: string;

  @Column({ length: 100, nullable: true })
  correo: string | null;

  @Column({ length: 15, nullable: true })
  telefono: string | null;

  @Column({ length: 20, default: 'activo' })
  estado: string;
}
