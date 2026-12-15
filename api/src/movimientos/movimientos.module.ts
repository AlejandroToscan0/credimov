import { Module } from '@nestjs/common';
import { MovimientosSimuladosService } from './movimientos-simulados.service';
import type { PerfilMovimientosSimulado } from './movimientos-simulados.types';
import {
  CATALOGO_MOVIMIENTOS_SIMULADOS,
  RELOJ_MOVIMIENTOS,
} from './movimientos.tokens';

const catalogoVacio: readonly PerfilMovimientosSimulado[] = [];

@Module({
  providers: [
    MovimientosSimuladosService,
    { provide: CATALOGO_MOVIMIENTOS_SIMULADOS, useValue: catalogoVacio },
    {
      provide: RELOJ_MOVIMIENTOS,
      useValue: { ahora: () => new Date() },
    },
  ],
  exports: [MovimientosSimuladosService],
})
export class MovimientosModule {}
