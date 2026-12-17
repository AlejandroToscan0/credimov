import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Los dos resultados que admite el diccionario del DER
export const PERMITIDO = 'permitido';
export const RECHAZADO = 'rechazado';

// Solo inserción: la base rechaza cambios y borrados
@Entity('bitacora')
export class Bitacora {
  @PrimaryGeneratedColumn('uuid', { name: 'id_bitacora' })
  id: string;

  @Column({ name: 'id_usuario', type: 'uuid', nullable: true })
  idUsuario: string | null;

  @Column({ length: 50 })
  accion: string;

  @Column({ length: 20 })
  resultado: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  detalle: string | null;
}
