import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ClienteService } from './cliente.service';
import { DecidirPropuestaDto } from './dto/decidir-propuesta.dto';
import { ResponderAutorizacionDto } from './dto/responder-autorizacion.dto';

// Sin JWT: el cliente no tiene cuenta, entra con el token de su enlace
@Controller('cliente/:token')
export class ClienteController {
  constructor(private readonly cliente: ClienteService) {}

  @Get()
  consultar(@Param('token') token: string) {
    return this.cliente.consultar(token);
  }

  @Post('autorizacion')
  @HttpCode(200)
  responder(
    @Param('token') token: string,
    @Body() datos: ResponderAutorizacionDto,
  ) {
    return this.cliente.responder(token, datos.autoriza);
  }

  @Post('revocacion')
  @HttpCode(200)
  revocar(@Param('token') token: string) {
    return this.cliente.revocar(token);
  }

  @Post('decision')
  @HttpCode(200)
  decidir(@Param('token') token: string, @Body() datos: DecidirPropuestaDto) {
    return this.cliente.decidir(token, datos.acepta);
  }
}
