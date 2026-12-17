import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { DecidirPropuestaDto } from '../cliente/dto/decidir-propuesta.dto';
import { ResponderAutorizacionDto } from '../cliente/dto/responder-autorizacion.dto';
import { BancoService } from './banco.service';
import { ClaveServicioGuard } from './clave-servicio.guard';
import { AbrirEnlaceDto } from './dto/abrir-enlace.dto';

// La cédula va en una cabecera para que no quede escrita en las direcciones
const CEDULA = 'x-cliente-cedula';

@Controller('banco/solicitudes')
@UseGuards(ClaveServicioGuard)
export class BancoController {
  constructor(private readonly banco: BancoService) {}

  @Get()
  listar(@Headers(CEDULA) cedula = '') {
    return this.banco.listar(cedula);
  }

  @Post('enlace')
  @HttpCode(200)
  abrirEnlace(@Headers(CEDULA) cedula = '', @Body() { token }: AbrirEnlaceDto) {
    return this.banco.abrirEnlace(cedula, token);
  }

  @Post(':id/autorizacion')
  @HttpCode(200)
  responder(
    @Headers(CEDULA) cedula = '',
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ResponderAutorizacionDto,
  ) {
    return this.banco.responder(cedula, id, datos.autoriza);
  }

  @Post(':id/revocacion')
  @HttpCode(200)
  revocar(
    @Headers(CEDULA) cedula = '',
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.banco.revocar(cedula, id);
  }

  @Post(':id/decision')
  @HttpCode(200)
  decidir(
    @Headers(CEDULA) cedula = '',
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: DecidirPropuestaDto,
  ) {
    return this.banco.decidir(cedula, id, datos.acepta);
  }
}
