import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestConUsuario } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ROL_ASESOR } from '../auth/roles';
import { Roles } from '../auth/roles.decorator';
import { RegistrarVentaDto } from './registrar-venta.dto';
import { VentasService } from './ventas.service';

@Controller('solicitudes/:id')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROL_ASESOR)
export class VentasController {
  constructor(private readonly ventas: VentasService) {}

  @Post('venta')
  registrar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RegistrarVentaDto,
    @Req() request: RequestConUsuario,
  ) {
    return this.ventas.registrar(id, datos, request.usuario!.sub);
  }

  @Post('desistimiento')
  desistir(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: RequestConUsuario,
  ) {
    return this.ventas.desistir(id, request.usuario!.sub);
  }
}
