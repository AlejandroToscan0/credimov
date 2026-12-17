import { crearClavesDePrueba } from '../../test/claves-prueba';
import { VerificadorService } from './verificador.service';

const texto = 'AC-0123456789AB,SOL-000012,80.00,3,2026-12-17T10:00:00Z';

describe('VerificadorService', () => {
  const claves = crearClavesDePrueba();
  const rutaOriginal = process.env.EMISOR_CLAVE_PUBLICA;

  beforeEach(() => {
    process.env.EMISOR_CLAVE_PUBLICA = claves.ruta;
  });

  afterAll(() => {
    if (rutaOriginal === undefined) delete process.env.EMISOR_CLAVE_PUBLICA;
    else process.env.EMISOR_CLAVE_PUBLICA = rutaOriginal;
  });

  it('acepta lo que firmó el emisor', () => {
    // Arrange
    const verificador = new VerificadorService();

    // Act
    const valida = verificador.esValida(texto, claves.firmar(texto));

    // Assert
    expect(valida).toBe(true);
  });

  it('rechaza el QR si alguien sube la cuota', () => {
    // Arrange
    const verificador = new VerificadorService();
    const alterado = texto.replace('80.00', '800.00');

    // Act
    const valida = verificador.esValida(alterado, claves.firmar(texto));

    // Assert
    expect(valida).toBe(false);
  });

  it('rechaza una firma hecha con otra clave', () => {
    // Arrange
    const verificador = new VerificadorService();
    const otras = crearClavesDePrueba();

    // Act
    const valida = verificador.esValida(texto, otras.firmar(texto));

    // Assert
    expect(valida).toBe(false);
  });

  it('no arranca si falta la clave pública', () => {
    // Arrange
    process.env.EMISOR_CLAVE_PUBLICA = '/no/existe.pem';

    // Act
    const crear = () => new VerificadorService();

    // Assert
    expect(crear).toThrow('No se pudo leer la clave pública');
  });
});
