import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { TIPO_PROPUESTA } from '../../propuestas/propuesta.entity';
import type { TipoPropuesta } from '../../propuestas/propuesta.entity';

export class RegistrarPropuestaDto {
  @IsIn(Object.values(TIPO_PROPUESTA), {
    message: 'El tipo debe ser completo, parcial o no recomendado',
  })
  tipo: TipoPropuesta;

  // Solo hace falta en el crédito parcial
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El monto debe ser un número con hasta dos decimales' },
  )
  @IsPositive({ message: 'El monto debe ser mayor que cero' })
  @Max(99999999.99, { message: 'El monto es demasiado alto' })
  monto?: number;

  // Si no viene se usa el que pidió el cliente
  @IsOptional()
  @IsInt({ message: 'El plazo debe ser un número entero de meses' })
  @Min(1, { message: 'El plazo debe ser de al menos un mes' })
  @Max(120, { message: 'El plazo es demasiado largo' })
  plazo?: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El motivo es obligatorio' })
  @Length(15, 300, { message: 'El motivo debe tener de 15 a 300 caracteres' })
  motivo: string;
}
