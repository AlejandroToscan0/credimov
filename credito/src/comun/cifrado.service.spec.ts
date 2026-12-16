import { CifradoService } from './cifrado.service';

describe('CifradoService', () => {
  beforeEach(() => {
    process.env.CIFRADO_CLAVE = 'ab'.repeat(32);
  });

  it('recupera el valor y no lo deja a la vista', () => {
    // Arrange
    const servicio = new CifradoService();

    // Act
    const guardado = servicio.cifrar('272.00');

    // Assert
    expect(guardado).not.toContain('272');
    expect(servicio.descifrar(guardado)).toBe('272.00');
  });

  it('cifra distinto cada vez aunque el valor sea el mismo', () => {
    // Arrange
    const servicio = new CifradoService();

    // Act
    const [uno, otro] = [servicio.cifrar('80.00'), servicio.cifrar('80.00')];

    // Assert
    expect(uno).not.toBe(otro);
  });

  it('se da cuenta si alguien cambió el valor en la base', () => {
    // Arrange
    const servicio = new CifradoService();
    const [iv, etiqueta] = servicio.cifrar('80.00').split('.');
    const [, , otrosDatos] = servicio.cifrar('99.00').split('.');

    // Act
    const descifrar = () =>
      servicio.descifrar([iv, etiqueta, otrosDatos].join('.'));

    // Assert
    expect(descifrar).toThrow();
  });

  it('no arranca sin una clave válida', () => {
    // Arrange
    process.env.CIFRADO_CLAVE = 'corta';

    // Act
    const crear = () => new CifradoService();

    // Assert
    expect(crear).toThrow('64 caracteres');
  });
});
