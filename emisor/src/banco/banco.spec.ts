import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configurarApp } from '../configurar-app';
import { BancoModule } from './banco.module';
import { CUENTAS_SIMULADAS } from './cuentas-simuladas';
import { SesionesService } from './sesiones.service';

const clave = '123456';
const id = '3f0c2a4e-7a0b-4a51-9d0c-111111111111';
const reglas = {
  porcentajeCuotaMaxima: 40,
  mesesRequeridos: 3,
  porcentajeVariacionMaxima: 30,
};

interface Cuenta {
  titular: string;
  saldo: number;
  promedios: { ingresos: number; gastosFijos: number; meses: number };
  movimientos: Array<{ tipo: string; uso: string }>;
}

describe('Portal del banco', () => {
  let app: INestApplication<App>;
  const almacen = jest.spyOn(globalThis, 'fetch');
  const http = () => request(app.getHttpServer());
  const responde = (estado: number, cuerpo: unknown) =>
    almacen.mockResolvedValueOnce(
      new Response(JSON.stringify(cuerpo), { status: estado }),
    );
  const entrar = async (cedula = '0000000004') => {
    const respuesta = await http()
      .post('/banco/ingreso')
      .send({ cedula, clave })
      .expect(200);
    const { token } = respuesta.body as { token: string };
    return { Authorization: `Bearer ${token}` };
  };

  beforeEach(async () => {
    almacen.mockReset();
    process.env.EMISOR_CLAVE_SERVICIO = 'clave-de-servicio-de-prueba';
    process.env.BANCO_CLAVE_DEMO = clave;
    const modulo = await Test.createTestingModule({
      imports: [BancoModule],
    }).compile();
    app = configurarApp(
      modulo.createNestApplication<INestApplication<App>>({ logger: false }),
    );
    await app.init();
  });

  afterEach(() => app.close());
  afterAll(() => almacen.mockRestore());

  it('el cliente ve su saldo y los promedios con los que se calcula la cuota', async () => {
    // Act
    const respuesta = await http()
      .get('/banco/cuenta')
      .set(await entrar());

    // Assert
    const cuenta = respuesta.body as Cuenta;
    expect(cuenta).toMatchObject({
      titular: 'María Vera',
      saldo: 230,
      promedios: { ingresos: 420, gastosFijos: 220, meses: 3 },
    });
    expect(cuenta.movimientos).toHaveLength(9);
    expect(cuenta.movimientos[0]).toMatchObject({
      tipo: 'egreso',
      uso: 'otro',
    });
  });

  it.each(CUENTAS_SIMULADAS.map(({ cedula }) => cedula))(
    'la cuenta de %s tiene movimientos y saldo a favor',
    async (cedula) => {
      // Act
      const respuesta = await http()
        .get('/banco/cuenta')
        .set(await entrar(cedula));

      // Assert
      const cuenta = respuesta.body as Cuenta;
      expect(cuenta.saldo).toBeGreaterThan(0);
      expect(cuenta.movimientos.length).toBeGreaterThan(0);
    },
  );

  it('con las reglas del almacén calcula cuánto le alcanza', async () => {
    // Arrange
    const sesion = await entrar();
    responde(200, { reglas, solicitudes: [{ id }] });

    // Act
    const respuesta = await http().get('/banco/solicitudes').set(sesion);

    // Assert
    expect(respuesta.body).toEqual({
      porcentajeCuotaMaxima: 40,
      capacidad: {
        resultado: 'acreditada',
        cuotaMaxima: 80,
        mesesEvaluados: 3,
      },
      solicitudes: [{ id }],
    });
  });

  it.each([
    ['autorizacion', { autoriza: true }],
    ['revocacion', {}],
    ['decision', { acepta: false }],
  ])(
    'pasa la %s al almacén con la cédula de la sesión',
    async (accion, datos) => {
      // Arrange
      const sesion = await entrar();
      responde(200, { estado: 'ok' });

      // Act
      await http()
        .post(`/banco/solicitudes/${id}/${accion}`)
        .set(sesion)
        .send(datos)
        .expect(200);

      // Assert
      expect(almacen).toHaveBeenCalledWith(
        `http://localhost:3002/banco/solicitudes/${id}/${accion}`,
        expect.objectContaining({
          body: JSON.stringify(datos),
          headers: expect.objectContaining({
            'x-cliente-cedula': '0000000004',
          }) as object,
        }),
      );
    },
  );

  it('lee el QR del asesor solo con la sesión abierta', async () => {
    // Arrange
    const token = 'x'.repeat(43);
    const leer = () => http().post('/banco/solicitudes/enlace').send({ token });
    const sesion = await entrar();
    responde(200, { id });

    // Act
    const sinSesion = await leer();
    const conSesion = await leer().set(sesion);

    // Assert
    expect(sinSesion.status).toBe(401);
    expect(conSesion.body).toEqual({ id });
    expect(almacen).toHaveBeenCalledTimes(1);
  });

  it('muestra el motivo cuando el almacén no acepta la acción', async () => {
    // Arrange
    const sesion = await entrar();
    responde(409, { message: 'Esta solicitud ya tiene una respuesta' });

    // Act
    const respuesta = await http()
      .post(`/banco/solicitudes/${id}/autorizacion`)
      .set(sesion)
      .send({ autoriza: true });

    // Assert
    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toMatchObject({
      message: 'Esta solicitud ya tiene una respuesta',
    });
  });

  it('avisa si el almacén falla o no contesta', async () => {
    // Arrange
    const sesion = await entrar();
    responde(500, { message: 'detalle interno' });
    almacen.mockRejectedValueOnce(new Error('sin red'));

    // Act
    const conError = await http().get('/banco/solicitudes').set(sesion);
    const sinRed = await http().get('/banco/solicitudes').set(sesion);

    // Assert
    expect([conError.status, sinRed.status]).toEqual([503, 503]);
    expect(JSON.stringify(conError.body)).not.toContain('detalle interno');
  });

  it('sin sesión no muestra nada, y al salir la sesión deja de servir', async () => {
    // Arrange
    const sesion = await entrar();

    // Act
    const sinSesion = await http().get('/banco/cuenta');
    await http().post('/banco/salida').set(sesion).expect(204);
    const despues = await http().get('/banco/cuenta').set(sesion);

    // Assert
    expect([sinSesion.status, despues.status]).toEqual([401, 401]);
  });

  it('bloquea la cuenta después de cinco claves malas', async () => {
    // Arrange
    const probar = (conClave: string) =>
      http()
        .post('/banco/ingreso')
        .send({ cedula: '0000000001', clave: conClave });

    // Act
    const malos: number[] = [];
    for (let i = 0; i < 5; i += 1) malos.push((await probar('000000')).status);
    const bloqueada = await probar(clave);

    // Assert
    expect(malos).toEqual([401, 401, 401, 401, 401]);
    expect(bloqueada.status).toBe(429);
  });

  it('no dice si la cédula existe', async () => {
    // Act
    const respuesta = await http()
      .post('/banco/ingreso')
      .send({ cedula: '1799999999', clave });

    // Assert
    expect(respuesta.status).toBe(401);
    expect(respuesta.body).toMatchObject({
      message: 'Cédula o clave incorrectas',
    });
  });
});

describe('SesionesService', () => {
  beforeEach(() => {
    process.env.BANCO_CLAVE_DEMO = clave;
  });

  it('la sesión vence a los 15 minutos sin uso', () => {
    // Arrange
    const sesiones = new SesionesService();
    const minuto = 60_000;
    const { token } = sesiones.ingresar('0000000001', clave, 0);

    // Act
    const alDiez = sesiones.validar(token, 10 * minuto);
    const alVeinte = sesiones.validar(token, 20 * minuto);

    // Assert
    expect([alDiez, alVeinte]).toEqual(['0000000001', '0000000001']);
    expect(() => sesiones.validar(token, 35 * minuto)).toThrow('terminó');
  });

  it('no arranca sin la clave de demostración', () => {
    // Arrange
    process.env.BANCO_CLAVE_DEMO = 'corta';

    // Act
    const crear = () => new SesionesService();

    // Assert
    expect(crear).toThrow('preparar-entorno');
  });
});
