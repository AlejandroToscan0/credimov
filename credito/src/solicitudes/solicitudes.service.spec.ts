import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Bitacora } from '../bitacora/bitacora.entity';
import { Autorizacion } from '../cliente/entities/autorizacion.entity';
import { resumirToken } from '../cliente/enlace';
import { ParametrosService } from '../parametros/parametros.service';
import { Persona } from '../personas/persona.entity';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { Solicitud } from './entities/solicitud.entity';
import { SolicitudesService } from './solicitudes.service';

const datos: CrearSolicitudDto = {
  cedula: '0000000001',
  nombres: 'Cliente',
  apellidos: 'De Prueba',
  celular: '0990000000',
  producto: 'Refrigeradora de prueba',
  precio: 1250,
  entrada: 50,
  plazo: 12,
};
const ahora = new Date('2026-12-16T10:00:00Z');
const manana = new Date('2026-12-17T10:00:00Z');

describe('SolicitudesService', () => {
  let servicio: SolicitudesService;
  const manager = {
    query: jest.fn(() => Promise.resolve([{ numero: '12' }])),
    findOneBy: jest.fn(),
    findOneOrFail: jest.fn(),
    existsBy: jest.fn(),
    create: jest.fn((_entidad: unknown, valores: object) => valores),
    save: jest.fn((valores: object) =>
      Promise.resolve({ id: 's-1', ...valores }),
    ),
    insert: jest.fn(),
    update: jest.fn(),
  };
  const db = {
    transaction: jest.fn((trabajo: (m: typeof manager) => unknown) =>
      Promise.resolve(trabajo(manager)),
    ),
  };
  const solicitudes = { find: jest.fn(), findOneBy: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    manager.findOneBy.mockResolvedValue(null);
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        SolicitudesService,
        { provide: DataSource, useValue: db },
        { provide: getRepositoryToken(Solicitud), useValue: solicitudes },
        {
          provide: ParametrosService,
          useValue: { obtenerNumero: () => Promise.resolve(24) },
        },
      ],
    }).compile();
    servicio = modulo.get(SolicitudesService);
  });

  describe('registrar', () => {
    it('registra la solicitud pendiente de autorización con su cuota', async () => {
      // Act
      const solicitud = await servicio.registrar(datos, 'asesor-1', ahora);

      // Assert
      expect(solicitud).toMatchObject({
        numero: 'SOL-000012',
        cliente: 'Cliente De Prueba',
        montoFinanciar: 1200,
        plazo: 12,
        cuotaPedida: 100,
        estado: 'pendiente_autorizacion',
      });
      expect(manager.insert).toHaveBeenCalledWith(
        Bitacora,
        expect.objectContaining({
          idUsuario: 'asesor-1',
          accion: 'registrar_solicitud',
        }),
      );
    });

    it('entrega el enlace al asesor y guarda solo su resumen', async () => {
      // Act
      const { enlaceCliente } = await servicio.registrar(
        datos,
        'asesor-1',
        ahora,
      );

      // Assert
      const token = enlaceCliente.replace('CREDIMOV|ENLACE|', '');
      expect(manager.insert).toHaveBeenCalledWith(
        Autorizacion,
        expect.objectContaining({
          enlaceHash: resumirToken(token),
          estado: 'pendiente',
          venceEn: manana,
        }),
      );
      expect(JSON.stringify(manager.insert.mock.calls)).not.toContain(token);
    });

    it('usa la misma persona si el cliente ya existe y no le cambia el correo', async () => {
      // Arrange
      manager.findOneBy.mockResolvedValue({
        id: 'p-1',
        identificacion: '0000000001',
        nombres: 'Cliente',
        apellidos: 'De Prueba',
        correo: 'cliente@prueba.ec',
        celular: '0980000000',
      });

      // Act
      await servicio.registrar(
        { ...datos, correo: 'otro@prueba.ec' },
        'asesor-1',
      );

      // Assert
      expect(manager.create).not.toHaveBeenCalledWith(
        Persona,
        expect.anything(),
      );
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'p-1',
          celular: '0990000000',
          correo: 'cliente@prueba.ec',
        }),
      );
    });

    it('rechaza el correo que ya tiene otra persona', async () => {
      // Arrange
      manager.existsBy.mockResolvedValue(true);

      // Act
      const registro = servicio.registrar(
        { ...datos, correo: 'otro@prueba.ec' },
        'asesor-1',
      );

      // Assert
      await expect(registro).rejects.toThrow('pertenece a otra persona');
    });

    it('no guarda nada si la entrada no es válida', async () => {
      // Arrange
      const conEntradaAlta = { ...datos, entrada: 1250 };

      // Act
      const registro = servicio.registrar(conEntradaAlta, 'asesor-1');

      // Assert
      await expect(registro).rejects.toThrow(
        'La entrada debe ser menor que el precio',
      );
      expect(db.transaction).not.toHaveBeenCalled();
    });
  });

  describe('consultar', () => {
    it('busca solo entre las solicitudes del asesor', async () => {
      // Arrange
      solicitudes.findOneBy.mockResolvedValue(null);

      // Act
      const consulta = servicio.consultar('s-1', 'asesor-2');

      // Assert
      await expect(consulta).rejects.toThrow('La solicitud no existe');
      expect(solicitudes.findOneBy).toHaveBeenCalledWith({
        id: 's-1',
        idAsesor: 'asesor-2',
      });
    });
  });

  describe('renovarEnlace', () => {
    it('da otras 24 horas si el cliente todavía no respondió', async () => {
      // Arrange
      solicitudes.findOneBy.mockResolvedValue({ id: 's-1', fechaCierre: null });
      manager.findOneOrFail.mockResolvedValue({
        id: 'a-1',
        estado: 'pendiente',
      });

      // Act
      const { enlaceCliente } = await servicio.renovarEnlace(
        's-1',
        'asesor-1',
        ahora,
      );

      // Assert
      const token = enlaceCliente.replace('CREDIMOV|ENLACE|', '');
      expect(manager.update).toHaveBeenCalledWith(
        Autorizacion,
        { id: 'a-1' },
        { enlaceHash: resumirToken(token), venceEn: manana },
      );
    });

    it('no alarga una autorización que ya fue dada', async () => {
      // Arrange
      solicitudes.findOneBy.mockResolvedValue({ id: 's-1', fechaCierre: null });
      manager.findOneOrFail.mockResolvedValue({
        id: 'a-1',
        estado: 'autorizada',
      });

      // Act
      await servicio.renovarEnlace('s-1', 'asesor-1', ahora);

      // Assert
      const [, , cambios] = manager.update.mock.calls[0] as [
        unknown,
        unknown,
        object,
      ];
      expect(Object.keys(cambios)).toEqual(['enlaceHash']);
    });

    it('no renueva el enlace de una solicitud cerrada', async () => {
      // Arrange
      solicitudes.findOneBy.mockResolvedValue({
        id: 's-1',
        fechaCierre: ahora,
      });

      // Act
      const renovacion = servicio.renovarEnlace('s-1', 'asesor-1', ahora);

      // Assert
      await expect(renovacion).rejects.toThrow('ya está cerrada');
    });
  });
});
