import { Module } from '@nestjs/common';
import { AcreditacionesModule } from './acreditaciones/acreditaciones.module';
import { HealthModule } from './health/health.module';

// Este servicio hace de banco. No se conecta a la base del almacén.
@Module({ imports: [HealthModule, AcreditacionesModule] })
export class AppModule {}
