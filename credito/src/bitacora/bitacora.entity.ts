import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Los dos resultados que admite el diccionario del DER
export const PERMITIDO = 'permitido';
export const RECHAZADO = 'rechazado';

// Solo inserción: la base rechaza cambios y borrados.
// En detalle nunca van montos ni datos financieros.
@Entity('bitacora')
export class Bitacora {
  @PrimaryGeneratedColumn('uuid', { name: 'id_bitacora' })
  id: string;

  // Queda vacío cuando la acción la hace el cliente, que no tiene cuenta
  @Column({ name: 'id_usuario', type: 'uuid', nullable: true })
  idUsuario: string | null;

  @Column({ name: 'id_solicitud', type: 'uuid', nullable: true })
  idSolicitud: string | null;

  @Column({ length: 50 })
  accion: string;

  @Column({ length: 20 })
  resultado: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  detalle: string | null;
}
