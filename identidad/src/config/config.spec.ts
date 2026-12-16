import { opcionesBaseDatos } from './base-datos';
import { leerSecreto } from './secretos';

describe('configuración', () => {
  const original = process.env;

  beforeEach(() => {
    process.env = { ...original };
  });

  afterAll(() => {
    process.env = original;
  });

  it('lee un secreto del entorno', () => {
    // Arrange
    process.env.SECRETO_PRUEBA = 'valor-largo-de-prueba';

    // Act
    const valor = leerSecreto('SECRETO_PRUEBA');

    // Assert
    expect(valor).toBe('valor-largo-de-prueba');
  });

  it.each([undefined, '', 'corto'])('rechaza el secreto %p', (valor) => {
    // Arrange
    if (valor === undefined) delete process.env.SECRETO_PRUEBA;
    else process.env.SECRETO_PRUEBA = valor;

    // Act
    const leer = () => leerSecreto('SECRETO_PRUEBA');

    // Assert
    expect(leer).toThrow('SECRETO_PRUEBA');
  });

  it('usa las variables POSTGRES_* cuando no hay DB_*', () => {
    // Arrange
    delete process.env.DB_NAME;
    process.env.POSTGRES_DB = 'credimov_demo';

    // Act
    const opciones = opcionesBaseDatos();

    // Assert
    expect(opciones).toMatchObject({
      database: 'credimov_demo',
      synchronize: false,
    });
  });
});
