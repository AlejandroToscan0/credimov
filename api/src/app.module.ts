import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { opcionesBaseDatos } from './config/base-datos';
import { HealthModule } from './health/health.module';
import { SolicitudesModule } from './solicitudes/solicitudes.module';
import { UsuariosModule } from './usuarios/usuarios.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDatos }),
    HealthModule,
    UsuariosModule,
    AuthModule,
    SolicitudesModule,
  ],
})
export class AppModule {}
