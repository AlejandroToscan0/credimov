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

@Entity('solicitud')
export class Solicitud {
  @PrimaryGeneratedColumn('uuid', { name: 'id_solicitud' })
  id: string;

  @ManyToOne(() => Persona, { eager: true })
  @JoinColumn({ name: 'id_persona_cliente' })
  cliente: Persona;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'id_usuario_asesor' })
  asesor: Usuario;

  @Column({ length: 150 })
  producto: string;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numerico })
  precio: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numerico,
  })
  entrada: number;

  @Column({ name: 'plazo_meses', type: 'smallint' })
  plazoMeses: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numerico })
  monto: number;

  @Column({
    name: 'cuota_referencial',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numerico,
  })
  cuotaReferencial: number;

  @Column({ length: 30, default: 'pendiente' })
  estado: string;

  @CreateDateColumn({ name: 'fecha_creacion', type: 'timestamptz' })
  fechaCreacion: Date;
}
