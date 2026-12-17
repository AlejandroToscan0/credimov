import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsNotEmptyObject,
  IsNumber,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class ReglasDto {
  @IsNumber()
  @Min(1)
  @Max(100)
  porcentajeCuotaMaxima: number;

  @IsInt()
  @Min(1)
  mesesRequeridos: number;

  @IsNumber()
  @Min(0)
  porcentajeVariacionMaxima: number;
}

export class PedirAcreditacionDto {
  @Matches(/^SOL-\d{6,}$/)
  numeroSolicitud: string;

  @Matches(/^\d{10}$/)
  cedula: string;

  @Type(() => Date)
  @IsDate()
  venceEn: Date;

  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => ReglasDto)
  reglas: ReglasDto;
}
