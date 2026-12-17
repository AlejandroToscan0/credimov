import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { evaluarCapacidad } from '../evaluacion/evaluar-capacidad';
import { MovimientosSimuladosService } from '../movimientos/movimientos-simulados.service';
import { armarContenido, textoFirmado } from './contenido-acreditacion';
import { PedirAcreditacionDto } from './dto/pedir-acreditacion.dto';
import { FirmaService } from './firma.service';

@Injectable()
export class AcreditacionesService {
  constructor(
    private readonly movimientos: MovimientosSimuladosService,
    private readonly firma: FirmaService,
  ) {}

  // RF-05 a RF-08 y RF-18. De aquí no salen movimientos, ingresos ni gastos.
  emitir(pedido: PedirAcreditacionDto, ahora = new Date()) {
    if (pedido.venceEn <= ahora) {
      throw new BadRequestException('El vencimiento ya pasó');
    }
    const consulta = this.movimientos.obtenerPorCedula(pedido.cedula);
    if (!consulta) {
      return {
        resultado: 'revision' as const,
        motivo: 'No hay movimientos para esa cédula',
      };
    }
    const evaluacion = evaluarCapacidad(consulta.movimientos, pedido.reglas);
    if (evaluacion.resultado === 'revision') return evaluacion;

    const datos = {
      codigo: `AC-${randomBytes(6).toString('hex').toUpperCase()}`,
      numeroSolicitud: pedido.numeroSolicitud,
      cuotaMaxima: evaluacion.cuotaMaxima,
      mesesEvaluados: evaluacion.mesesEvaluados,
      venceEn: pedido.venceEn,
    };
    const firma = this.firma.firmar(textoFirmado(datos));
    return {
      resultado: evaluacion.resultado,
      ...datos,
      firma,
      contenidoQr: armarContenido(datos, firma),
    };
  }
}
