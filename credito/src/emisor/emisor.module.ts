import { Module } from '@nestjs/common';
import { ParametrosModule } from '../parametros/parametros.module';
import { EmisorService } from './emisor.service';

@Module({
  imports: [ParametrosModule],
  providers: [EmisorService],
  exports: [EmisorService],
})
export class EmisorModule {}
