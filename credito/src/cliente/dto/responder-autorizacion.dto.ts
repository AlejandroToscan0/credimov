import { IsBoolean } from 'class-validator';

export class ResponderAutorizacionDto {
  @IsBoolean()
  autoriza: boolean;
}
