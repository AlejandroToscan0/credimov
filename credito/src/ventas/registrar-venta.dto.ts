import { IsIn, IsOptional } from 'class-validator';
import { FORMAS_PAGO, TIPO_VENTA } from './venta.entity';
import type { FormaPago, TipoVenta } from './venta.entity';

export class RegistrarVentaDto {
  @IsIn(Object.values(TIPO_VENTA), {
    message: 'La venta debe ser a crédito o con pago habitual',
  })
  tipo: TipoVenta;

  // En un crédito completo no hay nada que pagar aparte
  @IsOptional()
  @IsIn(FORMAS_PAGO, {
    message: 'La forma de pago debe ser efectivo, tarjeta o transferencia',
  })
  formaPago?: FormaPago;
}
