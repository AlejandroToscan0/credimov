import { DataSource } from 'typeorm';
import { SesionService } from './sesion.service';

describe('SesionService', () => {
  const db = { query: jest.fn() };
  const servicio = new SesionService(db as unknown as DataSource);

  it('devuelve los roles de una cuenta activa', async () => {
    // Arrange
    db.query.mockResolvedValue([{ estado: 'activa', rol: 'asesor' }]);

    // Act
    const roles = await servicio.rolesVigentes('u-1');

    // Assert
    expect(roles).toEqual(['asesor']);
  });

  it('devuelve una lista vacía si la cuenta no tiene roles activos', async () => {
    // Arrange
    db.query.mockResolvedValue([{ estado: 'activa', rol: null }]);

    // Act
    const roles = await servicio.rolesVigentes('u-1');

    // Assert
    expect(roles).toEqual([]);
  });

  it.each([
    ['no existe', []],
    ['está deshabilitada', [{ estado: 'deshabilitada', rol: 'asesor' }]],
  ])('devuelve null si la cuenta %s', async (_caso, filas) => {
    // Arrange
    db.query.mockResolvedValue(filas);

    // Act
    const roles = await servicio.rolesVigentes('u-1');

    // Assert
    expect(roles).toBeNull();
  });
});
