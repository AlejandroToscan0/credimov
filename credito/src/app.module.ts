import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClienteModule } from './cliente/cliente.module';
import { opcionesBaseDatos } from './config/base-datos';
import { HealthModule } from './health/health.module';
import { SolicitudesModule } from './solicitudes/solicitudes.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDatos }),
    HealthModule,
    SolicitudesModule,
    ClienteModule,
  ],
})
export class AppModule {}
