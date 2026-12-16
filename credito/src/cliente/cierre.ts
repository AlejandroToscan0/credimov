import { EntityManager } from 'typeorm';
import { ACREDITACION, AUTORIZACION } from '../solicitudes/estados';
import { Acreditacion } from './entities/acreditacion.entity';
import { Autorizacion } from './entities/autorizacion.entity';

// Todo lo que cambia el estado de una solicitud bloquea antes esta fila. Así,
// si el cliente y el almacén actúan a la vez, el segundo espera y ve el cambio.
export function bloquearAutorizacion(
  manager: EntityManager,
  idSolicitud: string,
): Promise<Autorizacion | null> {
  return manager.findOne(Autorizacion, {
    where: { idSolicitud },
    order: { fechaEnvio: 'DESC' },
    lock: { mode: 'pessimistic_write' },
  });
}

// RF-11: al cerrar ya no hay motivo para guardar la cuota, se borra.
export async function cerrarAutorizacion(
  manager: EntityManager,
  autorizacion: Autorizacion,
): Promise<void> {
  const { id, estado } = autorizacion;
  if (estado === AUTORIZACION.PENDIENTE || estado === AUTORIZACION.AUTORIZADA) {
    await manager.update(
      Autorizacion,
      { id },
      { estado: AUTORIZACION.CERRADA },
    );
  }
  await manager.update(
    Acreditacion,
    { idAutorizacion: id },
    { cuotaMaximaCifrada: null },
  );
  // Un QR que nadie llegó a leer ya no sirve
  await manager.update(
    Acreditacion,
    { idAutorizacion: id, estado: ACREDITACION.VIGENTE },
    { estado: ACREDITACION.VENCIDA },
  );
}

export function haVencido(
  autorizacion: Pick<Autorizacion, 'venceEn'>,
  ahora: Date,
): boolean {
  return autorizacion.venceEn !== null && autorizacion.venceEn <= ahora;
}
