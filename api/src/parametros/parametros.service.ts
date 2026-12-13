import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Parametro } from './entities/parametro.entity';

@Injectable()
export class ParametrosService {
  constructor(
    @InjectRepository(Parametro)
    private readonly parametros: Repository<Parametro>,
  ) {}

  async obtenerNumero(clave: string): Promise<number> {
    const parametro = await this.parametros.findOne({ where: { clave } });
    if (!parametro) {
      throw new InternalServerErrorException(`Falta el parámetro ${clave}`);
    }
    return Number(parametro.valor);
  }
}
