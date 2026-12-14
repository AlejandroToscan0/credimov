import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Rol } from './rol.entity';
import { Usuario } from './usuario.entity';

// Clave compuesta (id_usuario, id_rol) como en el DER
@Entity('usuario_rol')
export class UsuarioRol {
  @PrimaryColumn('uuid', { name: 'id_usuario' })
  idUsuario: string;

  @PrimaryColumn('uuid', { name: 'id_rol' })
  idRol: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.roles)
  @JoinColumn({ name: 'id_usuario' })
  usuario: Usuario;

  @ManyToOne(() => Rol, { eager: true })
  @JoinColumn({ name: 'id_rol' })
  rol: Rol;

  @CreateDateColumn({ name: 'fecha_asignacion', type: 'timestamp' })
  fechaAsignacion: Date;

  @Column({ default: true })
  activo: boolean;

  @Column({ name: 'fecha_cambio', type: 'timestamp', nullable: true })
  fechaCambio: Date | null;
}
