import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { Acreditacion } from '../cliente/entities/acreditacion.entity';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { Venta } from './venta.entity';
import { VentasService } from './ventas.service';

const ahora = new Date('2026-12-16T10:00:00Z');
const aceptada = {
  id: 'p-1',
  montoFinanciado: 950,
  diferencia: 250,
  decisionCliente: 'aceptada',
};

describe('VentasService', () => {
  let servicio: VentasService;
  let solicitud: object | null;
  let propuesta: object | null;
  const manager = {
    findOne: jest.fn((entidad: unknown) =>
      Promise.resolve(
        entidad === Autorizacion
          ? { id: 'a-1', estado: 'autorizada' }
          : propuesta,
      ),
    ),
    findOneBy: jest.fn(() => Promise.resolve(solicitud)),
    insert: jest.fn(),
    update: jest.fn(),
  };
  const db = {
    transaction: jest.fn((trabajo: (m: typeof manager) => unknown) =>
      Promise.resolve(trabajo(manager)),
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    solicitud = { id: 's-1', fechaCierre: null };
    propuesta = aceptada;
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [VentasService, { provide: DataSource, useValue: db }],
    }).compile();
    servicio = modulo.get(VentasService);
  });

  it('registra la venta a crédito con la diferencia que se pagó', async () => {
    // Act
    const resultado = await servicio.registrar(
      's-1',
      { tipo: 'credito', formaPago: 'efectivo' },
      'asesor-1',
      ahora,
    );

    // Assert
    expect(resultado.estado).toBe('venta_credito');
    expect(manager.insert).toHaveBeenCalledWith(Venta, {
      idSolicitud: 's-1',
      idPropuesta: 'p-1',
      tipo: 'credito',
      montoFinanciado: 950,
      diferenciaPagada: 250,
      formaPago: 'efectivo',
    });
  });

  it('en un crédito completo no hace falta la forma de pago', async () => {
    // Arrange
    propuesta = { ...aceptada, montoFinanciado: 1200, diferencia: 0 };

    // Act
    await servicio.registrar('s-1', { tipo: 'credito' }, 'asesor-1', ahora);

    // Assert
    expect(manager.insert).toHaveBeenCalledWith(
      Venta,
      expect.objectContaining({ diferenciaPagada: 0, formaPago: null }),
    );
  });

  it('con pago habitual cierra la autorización y borra la cuota', async () => {
    // Arrange
    propuesta = null;

    // Act
    const resultado = await servicio.registrar(
      's-1',
      { tipo: 'habitual', formaPago: 'tarjeta' },
      'asesor-1',
      ahora,
    );

    // Assert
    expect(resultado.estado).toBe('pago_habitual');
    expect(manager.update).toHaveBeenCalledWith(
      Autorizacion,
      { id: 'a-1' },
      { estado: 'cerrada' },
    );
    expect(manager.update).toHaveBeenCalledWith(
      Acreditacion,
      { idAutorizacion: 'a-1' },
      { cuotaMaximaCifrada: null },
    );
  });

  it('el cliente puede desistir', async () => {
    // Act
    await servicio.desistir('s-1', 'asesor-1', ahora);

    // Assert
    expect(manager.update).toHaveBeenCalledWith(
      Solicitud,
      { id: 's-1' },
      { estado: 'desistida', fechaCierre: ahora },
    );
    expect(manager.insert).not.toHaveBeenCalledWith(Venta, expect.anything());
  });

  it.each([
    [
      'a crédito sin que el cliente acepte',
      { tipo: 'credito' as const },
      { ...aceptada, decisionCliente: null },
      'todavía no acepta',
    ],
    [
      'a crédito sin decir cómo paga la diferencia',
      { tipo: 'credito' as const },
      aceptada,
      'forma de pago de la diferencia',
    ],
    [
      'habitual si el cliente ya aceptó el crédito',
      { tipo: 'habitual' as const, formaPago: 'efectivo' as const },
      aceptada,
      'ya aceptó el crédito',
    ],
    [
      'habitual sin forma de pago',
      { tipo: 'habitual' as const },
      null,
      'Falta la forma de pago',
    ],
  ])('no registra la venta %s', async (_caso, datos, fila, mensaje) => {
    // Arrange
    propuesta = fila;

    // Act
    const venta = servicio.registrar('s-1', datos, 'asesor-1', ahora);

    // Assert
    await expect(venta).rejects.toThrow(mensaje);
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it.each([
    ['es de otro asesor', null, 'no existe'],
    ['ya está cerrada', { id: 's-1', fechaCierre: ahora }, 'ya está cerrada'],
  ])('no cierra una solicitud que %s', async (_caso, fila, mensaje) => {
    // Arrange
    solicitud = fila;

    // Act
    const cierre = servicio.desistir('s-1', 'asesor-1', ahora);

    // Assert
    await expect(cierre).rejects.toThrow(mensaje);
    expect(manager.update).not.toHaveBeenCalled();
  });
});
