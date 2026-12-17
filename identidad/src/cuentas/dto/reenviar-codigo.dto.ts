import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';
import { aCorreo } from './crear-cuenta.dto';

export class ReenviarCodigoDto {
  @Transform(aCorreo)
  @IsEmail({}, { message: 'El correo no es válido' })
  correo: string;
}
