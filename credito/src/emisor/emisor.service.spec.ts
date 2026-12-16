import { Logger } from '@nestjs/common';
import { ParametrosService } from '../parametros/parametros.service';
import { armarContenido } from './contenido-acreditacion';
import { EmisorService, MOTIVO_SIN_RESPUESTA } from './emisor.service';

const venceEn = new Date('2026-12-17T10:00:00Z');
const datos = {
  codigo: 'AC-0123456789AB',
  numeroSolicitud: 'SOL-000012',
  cuotaMaxima: 272,
  mesesEvaluados: 3,
  venceEn,
};
const correcta = {
  resultado: 'acreditada',
  codigo: datos.codigo,
  cuotaMaxima: 272,
  mesesEvaluados: 3,
  firma: 'firma',
  contenidoQr: armarContenido(datos, 'firma'),
};

describe('EmisorService', () => {
  const valores: Record<string, number> = {
    porcentaje_cuota_maxima: 40,
    meses_requeridos: 3,
    porcentaje_variacion_maxima: 30,
  };
  const parametros = {
    obtenerNumero: (clave: string) => Promise.resolve(valores[clave]),
  };
  const solicitar = jest.spyOn(globalThis, 'fetch');
  let servicio: EmisorService;
  const pedir = () =>
    servicio.pedirAcreditacion('SOL-000012', '0000000001', venceEn);

  beforeEach(() => {
    solicitar.mockReset();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    process.env.EMISOR_CLAVE_SERVICIO = 'clave-de-servicio-de-prueba';
    servicio = new EmisorService(parametros as unknown as ParametrosService);
  });

  afterAll(() => solicitar.mockRestore());

  it('devuelve la acreditación y manda las reglas de la tabla parametro', async () => {
    // Arrange
    solicitar.mockResolvedValue(Response.json(correcta));

    // Act
    const respuesta = await pedir();

    // Assert
    expect(respuesta).toEqual({
      resultado: 'acreditada',
      datos,
      firma: 'firma',
    });
    const [, opciones] = solicitar.mock.calls[0];
    expect(JSON.parse(opciones?.body as string)).toEqual({
      numeroSolicitud: 'SOL-000012',
      cedula: '0000000001',
      venceEn: venceEn.toISOString(),
      reglas: {
        porcentajeCuotaMaxima: 40,
        mesesRequeridos: 3,
        porcentajeVariacionMaxima: 30,
      },
    });
  });

  it('pasa el motivo cuando el emisor pide revisión', async () => {
    // Arrange
    solicitar.mockResolvedValue(
      Response.json({ resultado: 'revision', motivo: 'Faltan meses' }),
    );

    // Act
    const respuesta = await pedir();

    // Assert
    expect(respuesta).toEqual({
      resultado: 'revision',
      motivo: 'Faltan meses',
    });
  });

  it.each([
    ['no responde', () => Promise.reject(new Error('ECONNREFUSED'))],
    [
      'responde con error',
      () => Promise.resolve(new Response('', { status: 500 })),
    ],
    [
      'responde algo sin formato',
      () => Promise.resolve(Response.json({ resultado: 'acreditada' })),
    ],
    [
      'acredita otra solicitud',
      () =>
        Promise.resolve(
          Response.json({
            ...correcta,
            contenidoQr: correcta.contenidoQr.replace('SOL-000012', 'SOL-9'),
          }),
        ),
    ],
  ])('manda a revisión cuando el emisor %s', async (_caso, responder) => {
    // Arrange
    solicitar.mockImplementation(responder);

    // Act
    const respuesta = await pedir();

    // Assert
    expect(respuesta).toEqual({
      resultado: 'revision',
      motivo: MOTIVO_SIN_RESPUESTA,
    });
  });
});
