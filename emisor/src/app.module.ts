import { Module } from '@nestjs/common';
import { AcreditacionesModule } from './acreditaciones/acreditaciones.module';
import { BancoModule } from './banco/banco.module';
import { HealthModule } from './health/health.module';

// Este servicio hace de banco. No se conecta a la base del almacén.
@Module({ imports: [HealthModule, AcreditacionesModule, BancoModule] })
export class AppModule {}
