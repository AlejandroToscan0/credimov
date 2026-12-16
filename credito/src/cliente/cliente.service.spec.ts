import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { CifradoService } from '../comun/cifrado.service';
import { EmisorService } from '../emisor/emisor.service';
import { ParametrosService } from '../parametros/parametros.service';
import { Propuesta } from '../propuestas/propuesta.entity';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';
import { ClienteService } from './cliente.service';
import { Acreditacion } from './entities/acreditacion.entity';
import { Autorizacion } from './entities/autorizacion.entity';

const ahora = new Date('2026-12-16T10:00:00.450Z');
const venceEn = new Date('2026-12-17T10:00:00Z');
const datosAcreditacion = {
  codigo: 'AC-0123456789AB',
  numeroSolicitud: 'SOL-000012',
  cuotaMaxima: 272,
  mesesEvaluados: 3,
  venceEn,
};
const contenido =
  'CREDIMOV|ACRED|AC-0123456789AB,SOL-000012,272.00,3,2026-12-17T10:00:00Z.firma';

describe('ClienteService', () => {
  let servicio: ClienteService;
  const manager = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    findOneOrFail: jest.fn(() =>
      Promise.resolve({
        id: 's-1',
        numero: 'SOL-000012',
        cliente: { identificacion: '0000000001' },
      }),
    ),
    insert: jest.fn(),
    update: jest.fn(),
  };
  const db = {
    manager,
    transaction: jest.fn((trabajo: (m: typeof manager) => unknown) =>
      Promise.resolve(trabajo(manager)),
    ),
  };
  const emisor = { pedirAcreditacion: jest.fn() };
  const cifrado = {
    cifrar: jest.fn(() => 'cifrada'),
    descifrar: jest.fn(() => '272.00'),
  };
  const pendiente = {
    id: 'a-1',
    idSolicitud: 's-1',
    estado: 'pendiente',
    venceEn: new Date('2026-12-16T18:00:00Z'),
  };

  // findOne sirve para dos tablas, por eso se contesta según cuál se pide
  function responderCon(filas: { autorizacion: unknown; propuesta?: unknown }) {
    manager.findOne.mockImplementation((entidad: unknown) =>
      Promise.resolve(
        entidad === Propuesta ? (filas.propuesta ?? null) : filas.autorizacion,
      ),
    );
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    responderCon({ autorizacion: pendiente });
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        ClienteService,
        { provide: DataSource, useValue: db },
        { provide: EmisorService, useValue: emisor },
        { provide: CifradoService, useValue: cifrado },
        {
          provide: ParametrosService,
          useValue: { obtenerNumero: () => Promise.resolve(24) },
        },
      ],
    }).compile();
    servicio = modulo.get(ClienteService);
  });

  describe('responder', () => {
    it('si autoriza, guarda la cuota cifrada y devuelve el QR por 24 horas', async () => {
      // Arrange
      emisor.pedirAcreditacion.mockResolvedValue({
        resultado: 'acreditada',
        datos: datosAcreditacion,
        firma: 'firma',
      });

      // Act
      const respuesta = await servicio.responder('token', true, ahora);

      // Assert
      expect(respuesta).toEqual({
        estado: 'autorizada',
        contenidoQr: contenido,
        venceEn,
      });
      expect(manager.insert).toHaveBeenCalledWith(
        Acreditacion,
        expect.objectContaining({ cuotaMaximaCifrada: 'cifrada', venceEn }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        Solicitud,
        { id: 's-1' },
        { estado: 'autorizada' },
      );
    });

    it('si no autoriza, no consulta al emisor', async () => {
      // Act
      const respuesta = await servicio.responder('token', false, ahora);

      // Assert
      expect(respuesta).toEqual({ estado: 'sin_autorizacion' });
      expect(emisor.pedirAcreditacion).not.toHaveBeenCalled();
      expect(manager.update).toHaveBeenCalledWith(
        Autorizacion,
        { id: 'a-1' },
        { estado: 'negada', fechaRespuesta: ahora, venceEn: null },
      );
    });

    it('pasa a revisión con el motivo y sin acreditación', async () => {
      // Arrange
      emisor.pedirAcreditacion.mockResolvedValue({
        resultado: 'revision',
        motivo: 'Faltan meses',
      });

      // Act
      const respuesta = await servicio.responder('token', true, ahora);

      // Assert
      expect(respuesta).toEqual({
        estado: 'en_revision',
        motivo: 'Faltan meses',
      });
      expect(manager.insert).not.toHaveBeenCalledWith(
        Acreditacion,
        expect.anything(),
      );
    });

    it.each([
      ['no existe', null, 'El enlace no es válido'],
      [
        'ya fue respondido',
        { ...pendiente, estado: 'negada' },
        'ya tiene una respuesta',
      ],
      ['venció', { ...pendiente, venceEn: ahora }, 'El enlace venció'],
    ])('rechaza el enlace que %s', async (_caso, autorizacion, mensaje) => {
      // Arrange
      responderCon({ autorizacion });

      // Act
      const respuesta = servicio.responder('token', true, ahora);

      // Assert
      await expect(respuesta).rejects.toThrow(mensaje);
      expect(emisor.pedirAcreditacion).not.toHaveBeenCalled();
    });
  });

  describe('revocar', () => {
    const autorizada = { ...pendiente, estado: 'autorizada' };

    it('anula el QR y borra la cuota', async () => {
      // Arrange
      responderCon({ autorizacion: autorizada });

      // Act
      const respuesta = await servicio.revocar('token', ahora);

      // Assert
      expect(respuesta).toEqual({ estado: 'sin_autorizacion' });
      expect(manager.update).toHaveBeenCalledWith(
        Acreditacion,
        { idAutorizacion: 'a-1' },
        { estado: 'revocada', cuotaMaximaCifrada: null },
      );
    });

    it.each([
      ['no ha autorizado', pendiente, null, 'No hay una autorización'],
      ['ya hay propuesta', autorizada, { id: 'p-1' }, 'Ya hay una propuesta'],
    ])('no se puede si %s', async (_caso, autorizacion, propuesta, mensaje) => {
      // Arrange
      responderCon({ autorizacion, propuesta });

      // Act
      const retiro = servicio.revocar('token', ahora);

      // Assert
      await expect(retiro).rejects.toThrow(mensaje);
      expect(manager.update).not.toHaveBeenCalled();
    });
  });

  describe('decidir', () => {
    const autorizacion = { ...pendiente, estado: 'autorizada' };
    const propuesta = { id: 'p-1', tipo: 'parcial', decisionCliente: null };

    it.each([
      [true, 'aceptada'],
      [false, 'rechazada'],
    ])(
      'si acepta es %s, queda %s y se cierra la autorización',
      async (acepta, decision) => {
        // Arrange
        responderCon({ autorizacion, propuesta });

        // Act
        const respuesta = await servicio.decidir('token', acepta, ahora);

        // Assert
        expect(respuesta).toEqual({ decision });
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
      },
    );

    it.each([
      ['no hay propuesta', null, 'No hay un crédito propuesto'],
      [
        'el crédito no se recomendó',
        { ...propuesta, tipo: 'no_recomendado' },
        'No hay un crédito propuesto',
      ],
      [
        'ya respondió',
        { ...propuesta, decisionCliente: 'aceptada' },
        'ya tiene una respuesta',
      ],
    ])('no se puede si %s', async (_caso, fila, mensaje) => {
      // Arrange
      responderCon({ autorizacion, propuesta: fila });

      // Act
      const decision = servicio.decidir('token', true, ahora);

      // Assert
      await expect(decision).rejects.toThrow(mensaje);
      expect(manager.update).not.toHaveBeenCalled();
    });
  });

  describe('consultar', () => {
    const solicitud = { numero: 'SOL-000012', estado: 'autorizada' };
    const acreditacion = {
      codigo: 'AC-0123456789AB',
      cuotaMaximaCifrada: 'cifrada',
      mesesEvaluados: 3,
      firma: 'firma',
      venceEn,
    };

    it('vuelve a mostrar el mismo QR si el cliente abre otra vez la app', async () => {
      // Arrange
      responderCon({
        autorizacion: {
          id: 'a-1',
          estado: 'autorizada',
          venceEn,
          solicitud,
        },
      });
      manager.findOneBy.mockResolvedValue(acreditacion);

      // Act
      const vista = await servicio.consultar('token', ahora);

      // Assert
      expect(vista.contenidoQr).toBe(contenido);
      expect(vista.autorizacion.estado).toBe('autorizada');
    });

    it('no muestra el QR cuando la autorización venció', async () => {
      // Arrange
      responderCon({
        autorizacion: {
          id: 'a-1',
          estado: 'autorizada',
          venceEn: ahora,
          solicitud,
        },
      });
      manager.findOneBy.mockResolvedValue(acreditacion);

      // Act
      const vista = await servicio.consultar('token', ahora);

      // Assert
      expect(vista.contenidoQr).toBeNull();
      expect(vista.autorizacion.estado).toBe('vencida');
    });

    it('responde que el enlace no es válido si no lo encuentra', async () => {
      // Arrange
      responderCon({ autorizacion: null });

      // Act
      const consulta = servicio.consultar('token', ahora);

      // Assert
      await expect(consulta).rejects.toThrow('El enlace no es válido');
    });
  });
});
