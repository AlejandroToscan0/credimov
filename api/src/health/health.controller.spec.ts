import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const modulo: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    controller = modulo.get<HealthController>(HealthController);
  });

  it('responde estado ok', () => {
    // Arrange
    const esperado = { estado: 'ok' };

    // Act
    const respuesta = controller.revisar();

    // Assert
    expect(respuesta).toEqual(esperado);
  });
});
