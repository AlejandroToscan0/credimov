import { Module } from '@nestjs/common';
import { ClienteModule } from '../cliente/cliente.module';
import { EmisorModule } from '../emisor/emisor.module';
import { BancoController } from './banco.controller';
import { BancoService } from './banco.service';

@Module({
  imports: [ClienteModule, EmisorModule],
  controllers: [BancoController],
  providers: [BancoService],
})
export class BancoModule {}
