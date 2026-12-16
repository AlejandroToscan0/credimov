import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Persona } from './persona.entity';
import { UsuarioRol } from './usuario-rol.entity';

// Estados de la cuenta según el DER: pendiente, activa o deshabilitada
export const CUENTA_PENDIENTE = 'pendiente';
export const CUENTA_ACTIVA = 'activa';
export const CUENTA_DESHABILITADA = 'deshabilitada';

@Entity('usuario')
export class Usuario {
  @PrimaryGeneratedColumn('uuid', { name: 'id_usuario' })
  id: string;

  @OneToOne(() => Persona)
  @JoinColumn({ name: 'id_persona' })
  persona: Persona;

  @Column({ length: 50, unique: true })
  username: string;

  // Nunca se guarda la contraseña, solo el hash de bcrypt
  @Column({ name: 'password_hash', length: 255 })
  passwordHash: string;

  @Column({ length: 20, default: CUENTA_PENDIENTE })
  estado: string;

  @Column({ name: 'correo_verificado', default: false })
  correoVerificado: boolean;

  @Column({ name: 'intentos_fallidos', type: 'smallint', default: 0 })
  intentosFallidos: number;

  @Column({ name: 'bloqueado_hasta', type: 'timestamp', nullable: true })
  bloqueadoHasta: Date | null;

  @CreateDateColumn({ name: 'fecha_creacion', type: 'timestamp' })
  fechaCreacion: Date;

  @OneToMany(() => UsuarioRol, (usuarioRol) => usuarioRol.usuario)
  roles: UsuarioRol[];
}
