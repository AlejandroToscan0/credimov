import { Injectable } from '@nestjs/common';
import { evaluarCapacidad } from '../evaluacion/evaluar-capacidad';
import { MovimientosSimuladosService } from '../movimientos/movimientos-simulados.service';
import { CreditoService } from './credito.service';
import { CUENTAS_SIMULADAS } from './cuentas-simuladas';
import { resumirCuenta } from './resumir-cuenta';

@Injectable()
export class BancoService {
  constructor(
    private readonly movimientos: MovimientosSimuladosService,
    private readonly credito: CreditoService,
  ) {}

  consultarCuenta(cedula: string) {
    const cuenta = CUENTAS_SIMULADAS.find((c) => c.cedula === cedula);
    const consulta = this.movimientos.obtenerPorCedula(cedula);
    if (!cuenta || !consulta) {
      throw new Error(`La cuenta ${cedula} no tiene movimientos`);
    }
    return resumirCuenta(cuenta, consulta);
  }

  // Las reglas las pone el almacén. El banco las aplica aquí para que el
  // cliente sepa cuánto le alcanzaría antes de autorizar.
  async consultarSolicitudes(cedula: string) {
    const { reglas, solicitudes } = await this.credito.listar(cedula);
    const consulta = this.movimientos.obtenerPorCedula(cedula);
    return {
      porcentajeCuotaMaxima: reglas.porcentajeCuotaMaxima,
      capacidad: evaluarCapacidad(consulta?.movimientos ?? [], reglas),
      solicitudes,
    };
  }
}
