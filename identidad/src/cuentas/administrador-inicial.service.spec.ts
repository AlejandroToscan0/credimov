import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AdministradorInicialService } from './administrador-inicial.service';

describe('AdministradorInicialService', () => {
  const manager = {
    findOneByOrFail: jest.fn(() => Promise.resolve({ id: 'r-1' })),
    existsBy: jest.fn(),
    create: jest.fn((_entidad: unknown, valores: object) => valores),
    save: jest.fn((valores: object) => Promise.resolve(valores)),
    insert: jest.fn(),
  };
  const db = {
    transaction: jest.fn((trabajo: (m: typeof manager) => unknown) =>
      Promise.resolve(trabajo(manager)),
    ),
  };
  const servicio = new AdministradorInicialService(db as unknown as DataSource);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    process.env.ADMIN_USERNAME = 'admin.prueba';
    process.env.ADMIN_CLAVE = 'ClaveAdmin2026';
  });

  it('crea el administrador cuando no hay ninguno', async () => {
    // Arrange
    manager.existsBy.mockResolvedValue(false);

    // Act
    await servicio.onApplicationBootstrap();

    // Assert
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'admin.prueba', estado: 'activa' }),
    );
    expect(manager.insert).toHaveBeenCalled();
  });

  it('no hace nada si ya existe uno', async () => {
    // Arrange
    manager.existsBy.mockResolvedValue(true);

    // Act
    await servicio.onApplicationBootstrap();

    // Assert
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('no acepta una clave corta', async () => {
    // Arrange
    manager.existsBy.mockResolvedValue(false);
    process.env.ADMIN_CLAVE = 'corta';

    // Act
    const arranque = servicio.onApplicationBootstrap();

    // Assert
    await expect(arranque).rejects.toThrow('al menos 10 caracteres');
  });

  it('no consulta la base si el entorno no trae los datos', async () => {
    // Arrange
    delete process.env.ADMIN_CLAVE;

    // Act
    await servicio.onApplicationBootstrap();

    // Assert
    expect(db.transaction).not.toHaveBeenCalled();
  });
});
