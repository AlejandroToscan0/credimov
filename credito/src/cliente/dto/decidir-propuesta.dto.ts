import { IsBoolean } from 'class-validator';

export class DecidirPropuestaDto {
  @IsBoolean({ message: 'acepta debe ser true o false' })
  acepta: boolean;
}
