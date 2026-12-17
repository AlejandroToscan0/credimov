import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bitacora } from '../bitacora/bitacora.entity';
import { leerSecreto } from '../config/secretos';
import { ParametrosModule } from '../parametros/parametros.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { SesionService } from './sesion.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Bitacora]),
    UsuariosModule,
    ParametrosModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: leerSecreto('JWT_SECRET'),
        signOptions: { expiresIn: '8h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SesionService, JwtAuthGuard, RolesGuard],
  exports: [JwtModule, SesionService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
