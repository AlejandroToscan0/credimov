import { Inject, Injectable } from '@nestjs/common';
import type {
  ConsultaMovimientosSimulados,
  MovimientoSimulado,
  PerfilMovimientosSimulado,
  PlantillaMovimientoSimulado,
  RelojMovimientos,
} from './movimientos-simulados.types';
import {
  CATALOGO_MOVIMIENTOS_SIMULADOS,
  RELOJ_MOVIMIENTOS,
} from './movimientos.tokens';
import {
  marcarDuplicados,
  separarTransferenciasPropias,
} from './procesar-movimientos';

@Injectable()
export class MovimientosSimuladosService {
  constructor(
    @Inject(CATALOGO_MOVIMIENTOS_SIMULADOS)
    private readonly perfiles: readonly PerfilMovimientosSimulado[],
    @Inject(RELOJ_MOVIMIENTOS)
    private readonly reloj: RelojMovimientos,
  ) {}

  obtenerPorCedula(cedula: string): ConsultaMovimientosSimulados | null {
    const cedulaNormalizada = cedula.trim().toUpperCase();
    if (!cedulaNormalizada) return null;

    const perfil = this.perfiles.find(
      (candidato) => candidato.cedula.toUpperCase() === cedulaNormalizada,
    );
    if (!perfil) return null;

    const ahora = new Date(this.reloj.ahora().getTime());
    if (Number.isNaN(ahora.getTime())) {
      throw new Error('El reloj de movimientos devolvió una fecha no válida');
    }

    // RN-05 pide meses completos, por eso el mes en curso no entra
    const hasta = new Date(
      Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1) - 1,
    );
    const desde = new Date(
      Date.UTC(hasta.getUTCFullYear(), hasta.getUTCMonth() - 2, 1),
    );
    const movimientosOrdenados = perfil.movimientos
      .map((plantilla) => this.crearMovimiento(plantilla, hasta))
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    const movimientosMarcados = marcarDuplicados(movimientosOrdenados);
    const { movimientosConsiderados, transferenciasPropias } =
      separarTransferenciasPropias(movimientosMarcados);

    return {
      cedula: perfil.cedula,
      perfil: perfil.perfil,
      desde: desde.toISOString(),
      hasta: hasta.toISOString(),
      movimientos: movimientosConsiderados,
      transferenciasPropias,
    };
  }

  private crearMovimiento(
    plantilla: PlantillaMovimientoSimulado,
    referencia: Date,
  ): MovimientoSimulado {
    const totalMeses =
      referencia.getUTCFullYear() * 12 +
      referencia.getUTCMonth() -
      plantilla.mesesAtras;
    const anio = Math.floor(totalMeses / 12);
    const mes = totalMeses % 12;
    const ultimoDia = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
    const dia = Math.min(Math.max(plantilla.diaDelMes, 1), ultimoDia);
    const fecha = new Date(Date.UTC(anio, mes, dia));

    return {
      id: plantilla.id,
      referenciaOperacion: plantilla.referenciaOperacion,
      fecha: fecha.toISOString(),
      tipo: plantilla.tipo,
      categoria: plantilla.categoria,
      descripcion: plantilla.descripcion,
      monto: plantilla.monto,
      transferencia: plantilla.transferencia
        ? { ...plantilla.transferencia }
        : undefined,
      duplicado: false,
      duplicadoDe: null,
    };
  }
}
