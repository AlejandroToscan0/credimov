import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { Bitacora } from '../bitacora/bitacora.entity';
import { Acreditacion } from '../cliente/entities/acreditacion.entity';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { CifradoService } from '../comun/cifrado.service';
import { ParametrosService } from '../parametros/parametros.service';
import { Propuesta } from '../propuestas/propuesta.entity';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { EvaluacionService } from './evaluacion.service';
import { VerificadorService } from './verificador.service';

const ahora = new Date('2026-12-16T10:00:00Z');
const manana = new Date('2026-12-17T10:00:00Z');
const qr =
  'CREDIMOV|ACRED|AC-0123456789AB,SOL-000012,80.00,3,2026-12-17T10:00:00Z.firma';
const solicitud = {
  id: 's-1',
  numero: 'SOL-000012',
  cliente: {
    nombres: 'Cliente',
    apellidos: 'De Prueba',
    identificacion: '0000000004',
  },
  producto: 'Refrigeradora',
  montoFinanciar: 1200,
  plazoMeses: 12,
  cuotaPedida: 100,
  estado: 'autorizada',
};
const motivo = 'La cuota queda por debajo de la máxima';

describe('EvaluacionService', () => {
  let servicio: EvaluacionService;
  let acreditacion: Record<string, unknown> | null;
  let autorizacion: Record<string, unknown> | null;
  let propuesta: Record<string, unknown> | null;

  const buscar = (entidad: unknown): Promise<unknown> => {
    if (entidad === Acreditacion) return Promise.resolve(acreditacion);
    if (entidad === Autorizacion) return Promise.resolve(autorizacion);
    if (entidad === Solicitud) return Promise.resolve(solicitud);
    return Promise.resolve(propuesta);
  };
  const manager = {
    find: jest.fn((entidad: unknown) =>
      buscar(entidad).then((fila) => (fila ? [fila] : [])),
    ),
    findOne: jest.fn(buscar),
    findOneBy: jest.fn(buscar),
    findOneByOrFail: jest.fn(buscar),
    insert: jest.fn(),
    // Refleja el cambio para que la consulta que sigue lo vea
    update: jest.fn((entidad: unknown, _filtro: unknown, cambios: object) => {
      if (entidad === Acreditacion) {
        acreditacion = { ...acreditacion, ...cambios };
      }
    }),
  };
  const db = {
    manager,
    transaction: jest.fn((trabajo: (m: typeof manager) => unknown) =>
      Promise.resolve(trabajo(manager)),
    ),
  };
  const verificador = { esValida: jest.fn() };
  const parametros: Record<string, number> = {
    porcentaje_minimo_parcial: 50,
    redondeo_parcial: 50,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    verificador.esValida.mockReturnValue(true);
    propuesta = null;
    acreditacion = {
      id: 'ac-1',
      idAutorizacion: 'a-1',
      codigo: 'AC-0123456789AB',
      cuotaMaximaCifrada: 'cifrada',
      mesesEvaluados: 3,
      estado: 'vigente',
      venceEn: manana,
    };
    autorizacion = {
      id: 'a-1',
      idSolicitud: 's-1',
      estado: 'autorizada',
      venceEn: manana,
      solicitud,
    };
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        EvaluacionService,
        { provide: DataSource, useValue: db },
        { provide: VerificadorService, useValue: verificador },
        { provide: CifradoService, useValue: { descifrar: () => '80.00' } },
        {
          provide: ParametrosService,
          useValue: {
            obtenerNumero: (clave: string) =>
              Promise.resolve(parametros[clave]),
          },
        },
      ],
    }).compile();
    servicio = modulo.get(EvaluacionService);
  });

  describe('verificar', () => {
    it('marca el QR como usado y muestra la cuota con la sugerencia', async () => {
      // Act
      const evaluacion = await servicio.verificar(qr, 'resp-1', ahora);

      // Assert
      expect(evaluacion.acreditacion.cuotaMaxima).toBe(80);
      expect(evaluacion.sugerencia).toEqual({ tipo: 'parcial', monto: 950 });
      expect(manager.update).toHaveBeenCalledWith(
        Acreditacion,
        { id: 'ac-1' },
        { estado: 'usada', fechaUso: ahora },
      );
    });

    it('no le muestra la cédula al responsable', async () => {
      // Act
      const evaluacion = await servicio.verificar(qr, 'resp-1', ahora);

      // Assert
      expect(JSON.stringify(evaluacion)).not.toContain('0000000004');
    });

    it.each([
      ['usada', 'ya fue leído'],
      ['revocada', 'retiró su autorización'],
      ['vencida', 'ya no está vigente'],
    ])('rechaza y anota un QR en estado %s', async (estado, mensaje) => {
      // Arrange
      acreditacion = { ...acreditacion, estado };

      // Act
      const verificacion = servicio.verificar(qr, 'resp-1', ahora);

      // Assert
      await expect(verificacion).rejects.toThrow(mensaje);
      expect(manager.insert).toHaveBeenCalledWith(
        Bitacora,
        expect.objectContaining({
          idUsuario: 'resp-1',
          idSolicitud: 's-1',
          accion: 'verificar_qr',
          resultado: 'rechazado',
        }),
      );
    });

    it('rechaza el QR vencido y borra la cuota', async () => {
      // Act
      const verificacion = servicio.verificar(qr, 'resp-1', manana);

      // Assert
      await expect(verificacion).rejects.toThrow('venció');
      expect(manager.update).toHaveBeenCalledWith(
        Acreditacion,
        { id: 'ac-1' },
        { estado: 'vencida', cuotaMaximaCifrada: null },
      );
    });

    it('rechaza un QR alterado sin buscarlo en la base', async () => {
      // Arrange
      verificador.esValida.mockReturnValue(false);

      // Act
      const verificacion = servicio.verificar(qr, 'resp-1', ahora);

      // Assert
      await expect(verificacion).rejects.toThrow('La firma no es válida');
      expect(manager.findOneBy).not.toHaveBeenCalled();
    });

    it('rechaza un QR que no es de acreditación', async () => {
      // Act
      const verificacion = servicio.verificar(
        'CREDIMOV|ENLACE|abc',
        'resp-1',
        ahora,
      );

      // Assert
      await expect(verificacion).rejects.toThrow('no es una acreditación');
      expect(verificador.esValida).not.toHaveBeenCalled();
    });

    it('rechaza una acreditación que no está registrada', async () => {
      // Arrange
      acreditacion = null;

      // Act
      const verificacion = servicio.verificar(qr, 'resp-1', ahora);

      // Assert
      await expect(verificacion).rejects.toThrow('no es de este almacén');
    });
  });

  describe('registrarPropuesta', () => {
    const parcial = { tipo: 'parcial' as const, monto: 950, motivo };

    beforeEach(() => {
      acreditacion = { ...acreditacion, estado: 'usada' };
    });

    it('guarda la primera versión con su motivo y lo que sugirió el sistema', async () => {
      // Act
      await servicio.registrarPropuesta('s-1', parcial, 'resp-1', ahora);

      // Assert
      expect(manager.insert).toHaveBeenCalledWith(
        Propuesta,
        expect.objectContaining({
          version: 1,
          tipo: 'parcial',
          sugerenciaSistema: 'parcial',
          montoFinanciado: 950,
          cuota: 79.17,
          diferencia: 250,
          motivo,
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        Solicitud,
        { id: 's-1' },
        { estado: 'con_propuesta' },
      );
    });

    it('un cambio es una versión nueva', async () => {
      // Arrange
      propuesta = { version: 1, tipo: 'parcial' };

      // Act
      await servicio.registrarPropuesta('s-1', parcial, 'resp-1', ahora);

      // Assert
      expect(manager.insert).toHaveBeenCalledWith(
        Propuesta,
        expect.objectContaining({ version: 2 }),
      );
    });

    it.each([
      ['no se ha leído el QR', { estado: 'vigente' }, {}, 'leer el QR'],
      ['el cliente se retiró', { estado: 'revocada' }, {}, 'retiró'],
      [
        'el cliente ya decidió',
        { cuotaMaximaCifrada: null },
        { estado: 'cerrada' },
        'ya no admite propuestas',
      ],
      ['pasaron las 24 horas', {}, { venceEn: ahora }, 'venció'],
    ])(
      'no la registra si %s',
      async (_caso, cambiosAcreditacion, cambiosAutorizacion, mensaje) => {
        // Arrange
        acreditacion = { ...acreditacion, ...cambiosAcreditacion };
        autorizacion = { ...autorizacion, ...cambiosAutorizacion };

        // Act
        const registro = servicio.registrarPropuesta(
          's-1',
          parcial,
          'resp-1',
          ahora,
        );

        // Assert
        await expect(registro).rejects.toThrow(mensaje);
        expect(manager.insert).not.toHaveBeenCalled();
      },
    );
  });

  it('lista las solicitudes que ya tienen el QR leído', async () => {
    // Act
    const lista = await servicio.listar();

    // Assert
    expect(lista).toEqual([
      expect.objectContaining({ id: 's-1', numero: 'SOL-000012' }),
    ]);
  });

  it('no deja consultar una solicitud sin QR leído', async () => {
    // Arrange
    acreditacion = null;

    // Act
    const consulta = servicio.consultar('s-1');

    // Assert
    await expect(consulta).rejects.toThrow('Primero hay que leer el QR');
  });
});
