import { Module } from '@nestjs/common';
import { MovimientosModule } from '../movimientos/movimientos.module';
import { AcreditacionesController } from './acreditaciones.controller';
import { AcreditacionesService } from './acreditaciones.service';
import { FirmaService } from './firma.service';

@Module({
  imports: [MovimientosModule],
  controllers: [AcreditacionesController],
  providers: [AcreditacionesService, FirmaService],
})
export class AcreditacionesModule {}
