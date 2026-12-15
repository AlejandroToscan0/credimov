import { BadRequestException } from '@nestjs/common';

export interface MontoYCuota {
  monto: number;
  cuotaReferencial: number;
}

// Monto = precio - entrada. La cuota es referencial y sin intereses (monto / plazo).
// Se calcula en centavos para no arrastrar errores de decimales.
export function calcularMontoYCuota(
  precio: number,
  entrada: number,
  plazoMeses: number,
): MontoYCuota {
  const precioCentavos = Math.round(precio * 100);
  const entradaCentavos = Math.round(entrada * 100);
  const montoCentavos = precioCentavos - entradaCentavos;

  if (montoCentavos <= 0) {
    throw new BadRequestException('La entrada debe ser menor que el precio');
  }
  if (!Number.isInteger(plazoMeses) || plazoMeses < 1) {
    throw new BadRequestException('El plazo debe ser de al menos un mes');
  }

  return {
    monto: montoCentavos / 100,
    cuotaReferencial: Math.round(montoCentavos / plazoMeses) / 100,
  };
}
