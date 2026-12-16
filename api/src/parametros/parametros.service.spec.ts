import { InternalServerErrorException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Parametro } from './entities/parametro.entity';
import { ParametrosService } from './parametros.service';

describe('ParametrosService', () => {
  let servicio: ParametrosService;
  const repositorio = { findOne: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        ParametrosService,
        { provide: getRepositoryToken(Parametro), useValue: repositorio },
      ],
    }).compile();

    servicio = modulo.get<ParametrosService>(ParametrosService);
  });

  it('devuelve el valor del parámetro como número', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue({
      clave: 'intentos_login',
      valor: '5',
    });

    // Act
    const valor = await servicio.obtenerNumero('intentos_login');

    // Assert
    expect(valor).toBe(5);
  });

  it('avisa cuando el parámetro no está cargado', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue(null);

    // Act
    const consulta = servicio.obtenerNumero('no_existe');

    // Assert
    await expect(consulta).rejects.toThrow(InternalServerErrorException);
  });

  it('avisa cuando el valor guardado no es un número', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue({
      clave: 'intentos_login',
      valor: 'cinco',
    });

    // Act
    const consulta = servicio.obtenerNumero('intentos_login');

    // Assert
    await expect(consulta).rejects.toThrow('no es un número');
  });
});
