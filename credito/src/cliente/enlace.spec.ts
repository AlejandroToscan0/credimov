import { crearEnlace, resumirToken } from './enlace';

describe('crearEnlace', () => {
  it('arma el contenido del QR y guarda solo el resumen del token', () => {
    // Act
    const enlace = crearEnlace();

    // Assert
    const [marca, tipo, token] = enlace.contenido.split('|');
    expect([marca, tipo]).toEqual(['CREDIMOV', 'ENLACE']);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(enlace.hash).toBe(resumirToken(token));
    expect(enlace.hash).not.toContain(token);
  });

  it('no repite enlaces', () => {
    // Act
    const contenidos = Array.from(
      { length: 50 },
      () => crearEnlace().contenido,
    );

    // Assert
    expect(new Set(contenidos).size).toBe(50);
  });
});
