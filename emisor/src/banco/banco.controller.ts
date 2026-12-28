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
import type { Request } from 'express';
import { BancoService } from './banco.service';
import { CreditoService } from './credito.service';
import { AbrirEnlaceDto } from './dto/abrir-enlace.dto';
import { IngresarDto } from './dto/ingresar.dto';
import { AutorizarDto, DecidirDto } from './dto/respuestas.dto';
import { leerToken, SesionGuard } from './sesion.guard';
import type { PeticionCliente } from './sesion.guard';
import { SesionesService } from './sesiones.service';

// Portal del banco ficticio. La cédula sale siempre de la sesión, nunca de lo
// que mande el cliente.
@Controller('banco')
export class BancoController {
  constructor(
    private readonly banco: BancoService,
    private readonly credito: CreditoService,
    private readonly sesiones: SesionesService,
  ) {}

  @Post('ingreso')
  @HttpCode(200)
  ingresar(@Body() datos: IngresarDto) {
    return this.sesiones.ingresar(datos.cedula, datos.clave);
  }

  @Post('salida')
  @HttpCode(204)
  salir(@Req() peticion: Request) {
    this.sesiones.salir(leerToken(peticion));
  }

  @Get('cuenta')
  @UseGuards(SesionGuard)
  cuenta(@Req() { cedula }: PeticionCliente) {
    return this.banco.consultarCuenta(cedula);
  }

  @Get('solicitudes')
  @UseGuards(SesionGuard)
  solicitudes(@Req() { cedula }: PeticionCliente) {
    return this.banco.consultarSolicitudes(cedula);
  }

  // El QR del asesor se lee con la sesión abierta. El almacén revisa que la
  // solicitud sea de quien entró.
  @Post('solicitudes/enlace')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  abrirEnlace(
    @Req() { cedula }: PeticionCliente,
    @Body() { token }: AbrirEnlaceDto,
  ) {
    return this.credito.enviar(cedula, '/enlace', { token });
  }

  @Post('solicitudes/:id/autorizacion')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  autorizar(
    @Req() { cedula }: PeticionCliente,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { autoriza }: AutorizarDto,
  ) {
    return this.credito.enviar(cedula, `/${id}/autorizacion`, { autoriza });
  }

  @Post('solicitudes/:id/revocacion')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  revocar(
    @Req() { cedula }: PeticionCliente,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.credito.enviar(cedula, `/${id}/revocacion`);
  }

  @Post('solicitudes/:id/decision')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  decidir(
    @Req() { cedula }: PeticionCliente,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { acepta }: DecidirDto,
  ) {
    return this.credito.enviar(cedula, `/${id}/decision`, { acepta });
  }
}
