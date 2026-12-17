import { IsBoolean } from 'class-validator';

export class AutorizarDto {
  @IsBoolean({ message: 'autoriza debe ser verdadero o falso' })
  autoriza: boolean;
}

export class DecidirDto {
  @IsBoolean({ message: 'acepta debe ser verdadero o falso' })
  acepta: boolean;
}
