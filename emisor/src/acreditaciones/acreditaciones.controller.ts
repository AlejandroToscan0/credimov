import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AcreditacionesService } from './acreditaciones.service';
import { ClaveServicioGuard } from './clave-servicio.guard';
import { PedirAcreditacionDto } from './dto/pedir-acreditacion.dto';

@Controller('acreditaciones')
@UseGuards(ClaveServicioGuard)
export class AcreditacionesController {
  constructor(private readonly acreditaciones: AcreditacionesService) {}

  @Post()
  @HttpCode(200)
  emitir(@Body() pedido: PedirAcreditacionDto) {
    return this.acreditaciones.emitir(pedido);
  }
}
