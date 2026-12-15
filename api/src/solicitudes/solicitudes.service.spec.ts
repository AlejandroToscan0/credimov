import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Persona } from '../usuarios/entities/persona.entity';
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

describe('SolicitudesService', () => {
  let servicio: SolicitudesService;
  const solicitudes = {
    count: jest.fn(),
    create: jest.fn((valores: Partial<Solicitud>) => valores),
    save: jest.fn((solicitud: Solicitud) => Promise.resolve(solicitud)),
  };
  const personas = {
    findOne: jest.fn(),
    create: jest.fn((valores: Partial<Persona>) => valores),
    save: jest.fn((persona: Persona) => Promise.resolve(persona)),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        SolicitudesService,
        { provide: getRepositoryToken(Solicitud), useValue: solicitudes },
        { provide: getRepositoryToken(Persona), useValue: personas },
      ],
    }).compile();

    servicio = modulo.get<SolicitudesService>(SolicitudesService);
  });

  it('registra la solicitud de un cliente nuevo en estado pendiente', async () => {
    // Arrange
    personas.findOne.mockResolvedValue(null);
    solicitudes.count.mockResolvedValue(11);

    // Act
    const solicitud = await servicio.registrar(datos, 'asesor-1');

    // Assert
    expect(personas.create).toHaveBeenCalledWith(
      expect.objectContaining({
        identificacion: '0000000001',
        nombres: 'Cliente',
        apellidos: 'De Prueba',
      }),
    );
    expect(solicitud.cliente.identificacion).toBe('0000000001');
    expect(solicitud.asesor.id).toBe('asesor-1');
    expect(solicitud.producto).toBe('Refrigeradora de prueba');
    expect(solicitud.plazoMeses).toBe(12);
    expect(solicitud.numero).toBe('SOL-000012');
    expect(solicitud.montoFinanciar).toBe(1200);
    expect(solicitud.cuotaPedida).toBe(100);
    expect(solicitud.estado).toBe('registrada');
  });

  it('usa la misma persona si el cliente ya existe', async () => {
    // Arrange
    const existente = {
      id: 'p-1',
      identificacion: '0000000001',
      nombres: 'Cliente',
      apellidos: 'De Prueba',
      correo: 'cliente@prueba.ec',
      celular: '0980000000',
    } as Persona;
    personas.findOne.mockResolvedValue(existente);
    solicitudes.count.mockResolvedValue(0);

    // Act
    const solicitud = await servicio.registrar(datos, 'asesor-1');

    // Assert
    expect(personas.create).not.toHaveBeenCalled();
    expect(solicitud.cliente.id).toBe('p-1');
    expect(solicitud.cliente.celular).toBe('0990000000');
    expect(solicitud.cliente.correo).toBe('cliente@prueba.ec');
  });

  it('no guarda al cliente si la entrada no es válida', async () => {
    // Arrange
    const conEntradaAlta = { ...datos, entrada: 1250 };

    // Act
    const registro = servicio.registrar(conEntradaAlta, 'asesor-1');

    // Assert
    await expect(registro).rejects.toThrow(
      'La entrada debe ser menor que el precio',
    );
    expect(personas.save).not.toHaveBeenCalled();
    expect(solicitudes.save).not.toHaveBeenCalled();
  });
});
