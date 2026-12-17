import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { numerico } from '../../comun/numerico';
import { Persona } from '../../usuarios/entities/persona.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';

// Primer estado de la solicitud según el DER
export const ESTADO_REGISTRADA = 'registrada';

@Entity('solicitud')
export class Solicitud {
  @PrimaryGeneratedColumn('uuid', { name: 'id_solicitud' })
  id: string;

  // Número visible, es el que va en el QR
  @Column({ length: 20, unique: true })
  numero: string;

  @ManyToOne(() => Persona, { eager: true })
  @JoinColumn({ name: 'id_cliente' })
  cliente: Persona;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'id_asesor' })
  asesor: Usuario;

  @Column({ length: 150 })
  producto: string;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numerico })
  precio: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numerico })
  entrada: number;

  @Column({
    name: 'monto_financiar',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numerico,
  })
  montoFinanciar: number;

  @Column({ name: 'plazo_meses', type: 'smallint' })
  plazoMeses: number;

  @Column({
    name: 'cuota_pedida',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numerico,
  })
  cuotaPedida: number;

  @Column({ length: 30, default: ESTADO_REGISTRADA })
  estado: string;

  // Aviso del emisor cuando los datos no alcanzan (RN-05)
  @Column({
    name: 'motivo_revision',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  motivoRevision: string | null;

  @CreateDateColumn({ name: 'fecha_creacion', type: 'timestamp' })
  fechaCreacion: Date;

  @Column({ name: 'fecha_cierre', type: 'timestamp', nullable: true })
  fechaCierre: Date | null;
}
