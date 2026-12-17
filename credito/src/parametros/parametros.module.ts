import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Parametro } from './entities/parametro.entity';
import { ParametrosService } from './parametros.service';

@Module({
  imports: [TypeOrmModule.forFeature([Parametro])],
  providers: [ParametrosService],
  exports: [ParametrosService],
})
export class ParametrosModule {}
