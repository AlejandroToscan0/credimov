import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CrearSolicitudDto {
  @Matches(/^\d{10}$/, { message: 'La cédula debe tener 10 dígitos' })
  cedula: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombres: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellidos: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(15)
  telefono: string;

  @IsOptional()
  @IsEmail()
  correo?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  producto: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  precio: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  entrada: number;

  @IsInt()
  @Min(1)
  plazo: number;
}
