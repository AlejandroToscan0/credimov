import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestConUsuario } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ROL_RESPONSABLE } from '../auth/roles';
import { Roles } from '../auth/roles.decorator';
import { RegistrarPropuestaDto } from './dto/registrar-propuesta.dto';
import { VerificarAcreditacionDto } from './dto/verificar-acreditacion.dto';
import { EvaluacionService } from './evaluacion.service';

@Controller('evaluaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROL_RESPONSABLE)
export class EvaluacionController {
  constructor(private readonly evaluacion: EvaluacionService) {}

  @Post('verificar')
  @HttpCode(200)
  verificar(
    @Body() datos: VerificarAcreditacionDto,
    @Req() request: RequestConUsuario,
  ) {
    return this.evaluacion.verificar(datos.contenido, request.usuario!.sub);
  }

  @Get()
  listar() {
    return this.evaluacion.listar();
  }

  @Get(':id')
  consultar(@Param('id', ParseUUIDPipe) id: string) {
    return this.evaluacion.consultar(id);
  }

  @Post(':id/propuestas')
  registrarPropuesta(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RegistrarPropuestaDto,
    @Req() request: RequestConUsuario,
  ) {
    return this.evaluacion.registrarPropuesta(id, datos, request.usuario!.sub);
  }
}
