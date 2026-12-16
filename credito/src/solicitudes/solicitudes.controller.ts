import {
  Body,
  Controller,
  Get,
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
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { SolicitudesService } from './solicitudes.service';

@Controller('solicitudes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROL_ASESOR)
export class SolicitudesController {
  constructor(private readonly solicitudes: SolicitudesService) {}

  @Post()
  registrar(
    @Body() datos: CrearSolicitudDto,
    @Req() request: RequestConUsuario,
  ) {
    return this.solicitudes.registrar(datos, request.usuario!.sub);
  }

  @Get()
  listar(@Req() request: RequestConUsuario) {
    return this.solicitudes.listar(request.usuario!.sub);
  }

  // La web la consulta cada pocos segundos para saber si el cliente ya respondió
  @Get(':id')
  consultar(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: RequestConUsuario,
  ) {
    return this.solicitudes.consultar(id, request.usuario!.sub);
  }

  @Post(':id/enlace')
  renovarEnlace(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: RequestConUsuario,
  ) {
    return this.solicitudes.renovarEnlace(id, request.usuario!.sub);
  }
}
