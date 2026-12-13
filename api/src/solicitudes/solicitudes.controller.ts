import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestConUsuario } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ROL_ASESOR } from '../usuarios/entities/rol.entity';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { SolicitudesService } from './solicitudes.service';

@Controller('solicitudes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SolicitudesController {
  constructor(private readonly solicitudesService: SolicitudesService) {}

  // Solo el asesor registra solicitudes (RF-02)
  @Post()
  @Roles(ROL_ASESOR)
  registrar(
    @Body() datos: CrearSolicitudDto,
    @Req() request: RequestConUsuario,
  ) {
    return this.solicitudesService.registrar(datos, request.usuario!.sub);
  }
}
