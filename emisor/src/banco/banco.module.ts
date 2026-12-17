import { Module } from '@nestjs/common';
import { MovimientosModule } from '../movimientos/movimientos.module';
import { BancoController } from './banco.controller';
import { BancoService } from './banco.service';
import { CreditoService } from './credito.service';
import { SesionesService } from './sesiones.service';

@Module({
  imports: [MovimientosModule],
  controllers: [BancoController],
  providers: [BancoService, CreditoService, SesionesService],
})
export class BancoModule {}
