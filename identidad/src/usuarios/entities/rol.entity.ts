import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Nombres de los roles tal como los usa la web
export const ROL_ASESOR = 'asesor';
export const ROL_RESPONSABLE = 'responsableCredito';
export const ROL_ADMINISTRADOR = 'administrador';

@Entity('rol')
export class Rol {
  @PrimaryGeneratedColumn('uuid', { name: 'id_rol' })
  id: string;

  @Column({ length: 50, unique: true })
  nombre: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  descripcion: string | null;

  // Un rol desactivado no da permisos a nadie
  @Column({ default: true })
  activo: boolean;
}
