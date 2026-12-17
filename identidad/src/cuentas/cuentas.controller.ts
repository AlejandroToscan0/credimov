import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestConUsuario } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Limite } from '../comun/limite.guard';
import { ROL_ADMINISTRADOR } from '../usuarios/entities/rol.entity';
import { CuentasService } from './cuentas.service';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { CrearCuentaDto } from './dto/crear-cuenta.dto';
import { ReenviarCodigoDto } from './dto/reenviar-codigo.dto';
import { VerificarCuentaDto } from './dto/verificar-cuenta.dto';

@Controller('cuentas')
export class CuentasController {
  constructor(private readonly cuentas: CuentasService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROL_ADMINISTRADOR)
  listar() {
    return this.cuentas.listar();
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROL_ADMINISTRADOR)
  crear(@Body() datos: CrearCuentaDto, @Req() request: RequestConUsuario) {
    return this.cuentas.crear(datos, request.usuario!.sub);
  }

  @Patch(':id/estado')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROL_ADMINISTRADOR)
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: CambiarEstadoDto,
    @Req() request: RequestConUsuario,
  ) {
    return this.cuentas.cambiarEstado(
      id,
      datos.habilitada,
      request.usuario!.sub,
    );
  }

  // Estas dos son públicas: el empleado todavía no puede ingresar
  @Post('verificar')
  @HttpCode(200)
  @Limite(8)
  verificar(@Body() datos: VerificarCuentaDto) {
    return this.cuentas.verificar(datos);
  }

  @Post('reenviar')
  @HttpCode(200)
  @Limite(3)
  reenviar(@Body() datos: ReenviarCodigoDto) {
    return this.cuentas.reenviar(datos.correo);
  }
}
