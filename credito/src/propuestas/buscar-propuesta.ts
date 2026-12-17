import { EntityManager } from 'typeorm';
import { Propuesta } from './propuesta.entity';

// La que vale siempre es la de versión más alta
export function buscarUltimaPropuesta(
  manager: EntityManager,
  idSolicitud: string,
): Promise<Propuesta | null> {
  return manager.findOne(Propuesta, {
    where: { idSolicitud },
    order: { version: 'DESC' },
  });
}
