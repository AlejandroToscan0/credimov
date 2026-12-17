import { Matches } from 'class-validator';

export class AbrirEnlaceDto {
  @Matches(/^[\w-]{43}$/, { message: 'El QR no es un enlace de CrediMov' })
  token: string;
}
