import { Matches } from 'class-validator';

export class IngresarDto {
  @Matches(/^\d{10}$/, { message: 'La cédula tiene 10 dígitos' })
  cedula: string;

  @Matches(/^\d{6}$/, { message: 'La clave tiene 6 dígitos' })
  clave: string;
}
