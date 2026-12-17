import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Bitacora } from '../bitacora/bitacora.entity';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { ParametrosModule } from '../parametros/parametros.module';
import { Persona } from '../personas/persona.entity';
import { Solicitud } from './entities/solicitud.entity';
import { SolicitudesController } from './solicitudes.controller';
import { SolicitudesService } from './solicitudes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Solicitud, Persona, Autorizacion, Bitacora]),
    AuthModule,
    ParametrosModule,
  ],
  controllers: [SolicitudesController],
  providers: [SolicitudesService],
})
export class SolicitudesModule {}
