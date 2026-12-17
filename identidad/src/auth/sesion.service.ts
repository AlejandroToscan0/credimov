import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class SesionService {
  constructor(private readonly db: DataSource) {}

  // Roles que la cuenta tiene en este momento, o null si ya no puede entrar.
  // Se consulta en cada petición para que deshabilitar una cuenta corte la sesión.
  async rolesVigentes(idUsuario: string): Promise<string[] | null> {
    const filas: Array<{ estado: string; rol: string | null }> =
      await this.db.query(
        `select u.estado, r.nombre as rol
           from usuario u
           left join usuario_rol ur on ur.id_usuario = u.id_usuario and ur.activo
           left join rol r on r.id_rol = ur.id_rol and r.activo
          where u.id_usuario = $1`,
        [idUsuario],
      );
    if (filas.length === 0 || filas[0].estado !== 'activa') return null;
    return filas.map((fila) => fila.rol).filter((rol) => rol !== null);
  }
}
