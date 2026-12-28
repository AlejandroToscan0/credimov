import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CifradoService } from '../comun/cifrado.service';
import { EmisorModule } from '../emisor/emisor.module';
import { ParametrosModule } from '../parametros/parametros.module';
import { ClienteService } from './cliente.service';
import { Acreditacion } from './entities/acreditacion.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Acreditacion]),
    EmisorModule,
    ParametrosModule,
  ],
  providers: [ClienteService, CifradoService],
  exports: [ClienteService],
})
export class ClienteModule {}
