import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LimiteGuard } from './limite.guard';

const contexto = {
  getHandler: () => undefined,
  switchToHttp: () => ({
    getRequest: () => ({ ip: '127.0.0.1', method: 'POST', path: '/x' }),
  }),
} as unknown as ExecutionContext;

describe('LimiteGuard', () => {
  const reflector = { get: jest.fn() };
  let guard: LimiteGuard;

  beforeEach(() => {
    jest.useFakeTimers();
    guard = new LimiteGuard(reflector as unknown as Reflector);
  });

  afterEach(() => jest.useRealTimers());

  it('corta cuando se pasa del límite y vuelve a abrir al minuto', () => {
    // Arrange
    reflector.get.mockReturnValue(2);
    guard.canActivate(contexto);
    guard.canActivate(contexto);

    // Act
    const tercera = () => guard.canActivate(contexto);

    // Assert
    expect(tercera).toThrow('Demasiados intentos');
    jest.advanceTimersByTime(60_000);
    expect(tercera()).toBe(true);
  });

  it('no cuenta las rutas sin límite', () => {
    // Arrange
    reflector.get.mockReturnValue(undefined);

    // Act
    const resultados = Array.from({ length: 50 }, () =>
      guard.canActivate(contexto),
    );

    // Assert
    expect(resultados.every(Boolean)).toBe(true);
  });
});
