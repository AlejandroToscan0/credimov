import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { generateKeyPairSync, verify } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../app.module';
import { configurarApp } from '../configurar-app';
import { FirmaService } from './firma.service';

const clave = 'clave-de-servicio-de-prueba';
const pedido = {
  numeroSolicitud: 'SOL-000012',
  cedula: '0000000001',
  venceEn: '2099-12-17T15:00:00.000Z',
  reglas: {
    porcentajeCuotaMaxima: 40,
    mesesRequeridos: 3,
    porcentajeVariacionMaxima: 30,
  },
};

describe('POST /acreditaciones', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const carpeta = mkdtempSync(join(tmpdir(), 'credimov-'));
  const archivo = join(carpeta, 'privada.pem');
  let app: INestApplication<App>;

  const pedir = (cambios = {}, claveServicio = clave) =>
    request(app.getHttpServer())
      .post('/acreditaciones')
      .set('x-clave-servicio', claveServicio)
      .send({ ...pedido, ...cambios });
  const firmaValida = (contenidoQr: string) => {
    const texto = contenidoQr.replace('CREDIMOV|ACRED|', '');
    const corte = texto.lastIndexOf('.');
    return verify(
      'sha256',
      Buffer.from(texto.slice(0, corte)),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(texto.slice(corte + 1), 'base64url'),
    );
  };

  beforeAll(async () => {
    writeFileSync(archivo, privateKey.export({ type: 'pkcs8', format: 'pem' }));
    process.env.EMISOR_CLAVE_PRIVADA = archivo;
    process.env.EMISOR_CLAVE_SERVICIO = clave;
    process.env.BANCO_CLAVE_DEMO = '123456';
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configurarApp(
      modulo.createNestApplication<INestApplication<App>>({ logger: false }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    rmSync(carpeta, { recursive: true });
  });

  it('entrega la cuota firmada y la firma se comprueba con la clave pública', async () => {
    // Act
    const respuesta = await pedir();

    // Assert
    expect(respuesta.status).toBe(200);
    const cuerpo = respuesta.body as {
      cuotaMaxima: number;
      contenidoQr: string;
    };
    expect(cuerpo.cuotaMaxima).toBe(272);
    expect(cuerpo.contenidoQr).toMatch(
      /^CREDIMOV\|ACRED\|AC-[0-9A-F]{12},SOL-000012,272\.00,3,2099-12-17T15:00:00Z\.[\w-]{86}$/,
    );
    expect(firmaValida(cuerpo.contenidoQr)).toBe(true);
  });

  it('la firma deja de servir si alguien cambia la cuota', async () => {
    // Arrange
    const respuesta = await pedir();
    const { contenidoQr } = respuesta.body as { contenidoQr: string };

    // Act
    const alterado = contenidoQr.replace('272.00', '972.00');

    // Assert
    expect(firmaValida(alterado)).toBe(false);
  });

  it('no devuelve ingresos, gastos ni movimientos', async () => {
    // Act
    const respuesta = await pedir();

    // Assert
    expect(Object.keys(respuesta.body as object).sort()).toEqual([
      'codigo',
      'contenidoQr',
      'cuotaMaxima',
      'firma',
      'mesesEvaluados',
      'numeroSolicitud',
      'resultado',
      'venceEn',
    ]);
  });

  it.each([
    ['datos incompletos', '0000000005', '2 de los 3 meses'],
    ['una cédula sin movimientos', '1799999999', 'No hay movimientos'],
  ])('con %s responde revisión y no firma nada', async (_c, cedula, motivo) => {
    // Act
    const respuesta = await pedir({ cedula });

    // Assert
    expect(respuesta.body).toEqual({
      resultado: 'revision',
      motivo: expect.stringContaining(motivo) as string,
    });
  });

  it.each(['', 'otra-clave'])(
    'rechaza la clave de servicio %p',
    async (mala) => {
      // Act
      const respuesta = await pedir({}, mala);

      // Assert
      expect(respuesta.status).toBe(401);
    },
  );

  it.each([
    ['un vencimiento pasado', { venceEn: '2020-01-01T00:00:00Z' }],
    ['una cédula corta', { cedula: '123' }],
    ['reglas vacías', { reglas: {} }],
    [
      'un porcentaje mayor a 100',
      { reglas: { ...pedido.reglas, porcentajeCuotaMaxima: 400 } },
    ],
  ])('responde 400 con %s', async (_caso, cambios) => {
    // Act
    const respuesta = await pedir(cambios);

    // Assert
    expect(respuesta.status).toBe(400);
  });

  it('no arranca sin la clave privada o con otra curva', () => {
    // Arrange
    const otra = join(carpeta, 'otra.pem');
    writeFileSync(
      otra,
      generateKeyPairSync('ec', { namedCurve: 'secp384r1' }).privateKey.export({
        type: 'pkcs8',
        format: 'pem',
      }),
    );
    const crearCon = (ruta: string) => () => {
      process.env.EMISOR_CLAVE_PRIVADA = ruta;
      return new FirmaService();
    };

    // Act
    const sinArchivo = crearCon(join(carpeta, 'no-existe.pem'));
    const otraCurva = crearCon(otra);

    // Assert
    expect(sinArchivo).toThrow('npm run claves');
    expect(otraCurva).toThrow('P-256');
    process.env.EMISOR_CLAVE_PRIVADA = archivo;
  });
});
