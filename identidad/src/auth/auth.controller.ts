import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Limite } from '../comun/limite.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Limite(20)
  ingresar(@Body() datos: LoginDto) {
    return this.authService.ingresar(datos);
  }
}
