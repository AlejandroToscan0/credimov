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
  telefono: '0990000000',
  producto: 'Refrigeradora de prueba',
  precio: 1250,
  entrada: 50,
  plazo: 12,
};

describe('SolicitudesService', () => {
  let servicio: SolicitudesService;
  const solicitudes = {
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
    expect(solicitud.monto).toBe(1200);
    expect(solicitud.cuotaReferencial).toBe(100);
    expect(solicitud.estado).toBe('pendiente');
  });

  it('usa la misma persona si el cliente ya existe', async () => {
    // Arrange
    const existente = {
      id: 'p-1',
      identificacion: '0000000001',
      nombres: 'Cliente',
      apellidos: 'De Prueba',
      correo: 'cliente@prueba.ec',
      telefono: '0980000000',
    } as Persona;
    personas.findOne.mockResolvedValue(existente);

    // Act
    const solicitud = await servicio.registrar(datos, 'asesor-1');

    // Assert
    expect(personas.create).not.toHaveBeenCalled();
    expect(solicitud.cliente.id).toBe('p-1');
    expect(solicitud.cliente.telefono).toBe('0990000000');
    expect(solicitud.cliente.correo).toBe('cliente@prueba.ec');
  });
});
