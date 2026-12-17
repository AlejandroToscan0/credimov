import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CifradoService } from '../comun/cifrado.service';
import { ParametrosModule } from '../parametros/parametros.module';
import { Propuesta } from '../propuestas/propuesta.entity';
import { EvaluacionController } from './evaluacion.controller';
import { EvaluacionService } from './evaluacion.service';
import { VerificadorService } from './verificador.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Propuesta]),
    AuthModule,
    ParametrosModule,
  ],
  controllers: [EvaluacionController],
  providers: [EvaluacionService, VerificadorService, CifradoService],
})
export class EvaluacionModule {}
