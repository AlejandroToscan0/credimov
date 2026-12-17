import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BancoModule } from './banco/banco.module';
import { ClienteModule } from './cliente/cliente.module';
import { opcionesBaseDatos } from './config/base-datos';
import { EvaluacionModule } from './evaluacion/evaluacion.module';
import { HealthModule } from './health/health.module';
import { SolicitudesModule } from './solicitudes/solicitudes.module';
import { VentasModule } from './ventas/ventas.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDatos }),
    HealthModule,
    SolicitudesModule,
    ClienteModule,
    BancoModule,
    EvaluacionModule,
    VentasModule,
  ],
})
export class AppModule {}
