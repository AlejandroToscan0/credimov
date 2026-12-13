import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { opcionesBaseDatos } from './config/base-datos';
import { HealthModule } from './health/health.module';
import { UsuariosModule } from './usuarios/usuarios.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDatos }),
    HealthModule,
    UsuariosModule,
  ],
})
export class AppModule {}
