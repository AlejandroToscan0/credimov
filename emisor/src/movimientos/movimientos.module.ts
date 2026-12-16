import { Module } from '@nestjs/common';
import { MovimientosSimuladosService } from './movimientos-simulados.service';
import {
  CATALOGO_MOVIMIENTOS_SIMULADOS,
  RELOJ_MOVIMIENTOS,
} from './movimientos.tokens';
import { PERFILES_MOVIMIENTOS_SIMULADOS } from './perfiles-movimientos.simulados';

@Module({
  providers: [
    MovimientosSimuladosService,
    {
      provide: CATALOGO_MOVIMIENTOS_SIMULADOS,
      useValue: PERFILES_MOVIMIENTOS_SIMULADOS,
    },
    {
      provide: RELOJ_MOVIMIENTOS,
      useValue: { ahora: () => new Date() },
    },
  ],
  exports: [MovimientosSimuladosService],
})
export class MovimientosModule {}
