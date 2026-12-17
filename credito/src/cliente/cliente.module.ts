import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CifradoService } from '../comun/cifrado.service';
import { EmisorModule } from '../emisor/emisor.module';
import { ParametrosModule } from '../parametros/parametros.module';
import { ClienteController } from './cliente.controller';
import { ClienteService } from './cliente.service';
import { Acreditacion } from './entities/acreditacion.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Acreditacion]),
    EmisorModule,
    ParametrosModule,
  ],
  controllers: [ClienteController],
  providers: [ClienteService, CifradoService],
  exports: [ClienteService],
})
export class ClienteModule {}
