import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Solicitud } from '../../solicitudes/entities/solicitud.entity';

@Entity('autorizacion')
export class Autorizacion {
  @PrimaryGeneratedColumn('uuid', { name: 'id_autorizacion' })
  id: string;

  @Column({ name: 'id_solicitud', type: 'uuid' })
  idSolicitud: string;

  @ManyToOne(() => Solicitud)
  @JoinColumn({ name: 'id_solicitud' })
  solicitud: Solicitud;

  @Column({ length: 20 })
  estado: string;

  // Qué texto leyó el cliente cuando respondió
  @Column({ name: 'version_texto', length: 10 })
  versionTexto: string;

  @Column({ length: 15 })
  celular: string;

  @Column({ name: 'enlace_hash', length: 64, unique: true })
  enlaceHash: string;

  @Column({ name: 'fecha_envio', type: 'timestamp' })
  fechaEnvio: Date;

  @Column({ name: 'fecha_respuesta', type: 'timestamp', nullable: true })
  fechaRespuesta: Date | null;

  // Antes de responder es el límite del enlace; después, el de la autorización
  @Column({ name: 'vence_en', type: 'timestamp', nullable: true })
  venceEn: Date | null;

  @Column({ name: 'fecha_revocacion', type: 'timestamp', nullable: true })
  fechaRevocacion: Date | null;
}
