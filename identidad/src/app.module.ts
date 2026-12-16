import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { LimiteGuard } from './comun/limite.guard';
import { opcionesBaseDatos } from './config/base-datos';
import { CuentasModule } from './cuentas/cuentas.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: opcionesBaseDatos }),
    HealthModule,
    AuthModule,
    CuentasModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: LimiteGuard }],
})
export class AppModule {}
