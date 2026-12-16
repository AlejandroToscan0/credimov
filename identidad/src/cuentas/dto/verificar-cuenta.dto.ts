import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { aCorreo } from './crear-cuenta.dto';

export class VerificarCuentaDto {
  @Transform(aCorreo)
  @IsEmail({}, { message: 'El correo no es válido' })
  correo: string;

  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos' })
  codigo: string;

  // bcrypt solo toma en cuenta los primeros 72 bytes
  @IsString()
  @MinLength(10, { message: 'La clave debe tener al menos 10 caracteres' })
  @MaxLength(72, { message: 'La clave admite hasta 72 caracteres' })
  claveNueva: string;
}
