import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  ROL_ASESOR,
  ROL_RESPONSABLE,
} from '../../usuarios/entities/rol.entity';

export const aCorreo = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class CrearCuentaDto {
  @Matches(/^\d{10}$/, { message: 'La cédula debe tener 10 dígitos' })
  cedula: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  nombres: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  apellidos: string;

  @Transform(aCorreo)
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(120)
  correo: string;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  celular?: string;

  @Matches(/^[a-zA-Z0-9._-]{4,30}$/, {
    message: 'El usuario debe tener de 4 a 30 letras, números, punto o guion',
  })
  username: string;

  // RF-17: el administrador crea cuentas de asesor y de responsable
  @IsIn([ROL_ASESOR, ROL_RESPONSABLE], { message: 'El rol no es válido' })
  rol: string;
}
