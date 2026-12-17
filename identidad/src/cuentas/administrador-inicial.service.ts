import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { Persona } from '../usuarios/entities/persona.entity';
import { Rol, ROL_ADMINISTRADOR } from '../usuarios/entities/rol.entity';
import { CUENTA_ACTIVA, Usuario } from '../usuarios/entities/usuario.entity';
import { UsuarioRol } from '../usuarios/entities/usuario-rol.entity';

// Las cuentas las crea el administrador, así que la primera tiene que salir de
// otro lado: se toma del .env y solo si todavía no hay ninguno.
@Injectable()
export class AdministradorInicialService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdministradorInicialService.name);

  constructor(private readonly db: DataSource) {}

  async onApplicationBootstrap() {
    const username = process.env.ADMIN_USERNAME;
    const clave = process.env.ADMIN_CLAVE;
    if (!username || !clave) return;

    await this.db.transaction(async (manager) => {
      const rol = await manager.findOneByOrFail(Rol, {
        nombre: ROL_ADMINISTRADOR,
      });
      if (await manager.existsBy(UsuarioRol, { idRol: rol.id })) return;
      if (clave.length < 10) {
        throw new Error('ADMIN_CLAVE debe tener al menos 10 caracteres');
      }

      const persona = await manager.save(
        manager.create(Persona, {
          identificacion: '0000000000',
          nombres: 'Administrador',
          apellidos: 'CrediMov',
        }),
      );
      const usuario = await manager.save(
        manager.create(Usuario, {
          persona,
          username,
          passwordHash: await bcrypt.hash(clave, 12),
          estado: CUENTA_ACTIVA,
          correoVerificado: true,
        }),
      );
      await manager.insert(UsuarioRol, {
        idUsuario: usuario.id,
        idRol: rol.id,
      });
      this.logger.log(`Se creó el administrador inicial ${username}`);
    });
  }
}
