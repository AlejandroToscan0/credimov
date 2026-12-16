import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Bitacora } from '../bitacora/bitacora.entity';
import { ParametrosModule } from '../parametros/parametros.module';
import { AdministradorInicialService } from './administrador-inicial.service';
import { CodigoService } from './codigo.service';
import { CorreoService } from './correo.service';
import { CuentasController } from './cuentas.controller';
import { CuentasService } from './cuentas.service';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([VerificacionUsuario, Bitacora]),
    AuthModule,
    ParametrosModule,
  ],
  controllers: [CuentasController],
  providers: [
    CuentasService,
    CodigoService,
    CorreoService,
    AdministradorInicialService,
  ],
})
export class CuentasModule {}
