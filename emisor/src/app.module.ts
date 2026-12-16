import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { MovimientosModule } from './movimientos/movimientos.module';

// Este servicio hace de banco. No se conecta a la base del almacén.
@Module({ imports: [HealthModule, MovimientosModule] })
export class AppModule {}
