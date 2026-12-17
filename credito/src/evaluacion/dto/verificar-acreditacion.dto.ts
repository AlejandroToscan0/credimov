import { IsString, MaxLength } from 'class-validator';

export class VerificarAcreditacionDto {
  @IsString({ message: 'Falta el contenido del QR' })
  @MaxLength(400, { message: 'El código leído no es de CrediMov' })
  contenido: string;
}
