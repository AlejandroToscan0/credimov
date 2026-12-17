import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { leerSecreto } from '../config/secretos';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { SesionService } from './sesion.service';

// El token lo firma el servicio de identidad; aquí solo se comprueba
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({ secret: leerSecreto('JWT_SECRET') }),
    }),
  ],
  providers: [SesionService, JwtAuthGuard, RolesGuard],
  exports: [JwtModule, SesionService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
