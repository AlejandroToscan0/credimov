import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';
import { armarContenido } from '../src/emisor/contenido-acreditacion';

const datos = {
  cedula: '0000000001',
  nombres: 'Cliente',
  apellidos: 'De Prueba',
  celular: '0990000000',
  producto: 'Refrigeradora de prueba',
  precio: 1250,
  entrada: 50,
  plazo: 12,
};

interface Registrada {
  id: string;
  numero: string;
  cuotaPedida: number;
  enlaceCliente: string;
}

describe('Solicitud y autorización con PostgreSQL', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let emisor: Server;
  let llamadasAlEmisor = 0;
  let tokenAsesor: string;
  let tokenOtroAsesor: string;
  let tokenResponsable: string;

  const http = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const tokenDe = (contenido: string) => contenido.split('|')[2];
  const estadoDe = async (id: string) => {
    const respuesta = await http()
      .get(`/solicitudes/${id}`)
      .set(bearer(tokenAsesor))
      .expect(200);
    return respuesta.body as { estado: string; motivoRevision: string | null };
  };
  const registrar = async (cambios = {}) => {
    const respuesta = await http()
      .post('/solicitudes')
      .set(bearer(tokenAsesor))
      .send({ ...datos, ...cambios })
      .expect(201);
    return respuesta.body as Registrada;
  };
  const responder = (enlace: string, autoriza: unknown) =>
    http()
      .post(`/cliente/${tokenDe(enlace)}/autorizacion`)
      .send({ autoriza });

  // Las cuentas las crea el servicio de identidad; aquí se insertan directo
  async function crearEmpleado(username: string, rol: string, cedula: string) {
    const [{ id }] = await db.query<Array<{ id: string }>>(
      `with p as (
         insert into persona (identificacion, nombres, apellidos)
         values ($1, $2, 'De Prueba') returning id_persona),
       u as (
         insert into usuario (id_persona, username, password_hash, estado)
         select id_persona, $2, 'x', 'activa' from p returning id_usuario),
       ur as (
         insert into usuario_rol (id_usuario, id_rol)
         select u.id_usuario, r.id_rol from u, rol r where r.nombre = $3)
       select id_usuario as id from u`,
      [cedula, username, rol],
    );
    return app.get(JwtService).signAsync({ sub: id, username });
  }

  beforeAll(async () => {
    // Emisor de mentira: acredita 272 y manda a revisión la cédula 0000000005
    emisor = createServer((peticion, respuesta) => {
      llamadasAlEmisor += 1;
      let texto = '';
      peticion.on('data', (parte: Buffer) => (texto += parte.toString()));
      peticion.on('end', () => {
        const pedido = JSON.parse(texto) as {
          numeroSolicitud: string;
          cedula: string;
          venceEn: string;
        };
        const acreditacion = {
          codigo: `AC-${pedido.numeroSolicitud.slice(4).padStart(12, '0')}`,
          numeroSolicitud: pedido.numeroSolicitud,
          cuotaMaxima: 272,
          mesesEvaluados: 3,
          venceEn: new Date(pedido.venceEn),
        };
        respuesta.setHeader('Content-Type', 'application/json');
        respuesta.end(
          JSON.stringify(
            pedido.cedula === '0000000005'
              ? { resultado: 'revision', motivo: 'Solo hay 2 de 3 meses' }
              : {
                  resultado: 'acreditada',
                  ...acreditacion,
                  firma: 'firma-de-prueba',
                  contenidoQr: armarContenido(acreditacion, 'firma-de-prueba'),
                },
          ),
        );
      });
    });
    await new Promise<void>((listo) => emisor.listen(0, '127.0.0.1', listo));
    const { port } = emisor.address() as AddressInfo;

    process.env.JWT_SECRET = 'secreto-solo-para-pruebas';
    process.env.CIFRADO_CLAVE = 'ab'.repeat(32);
    process.env.EMISOR_CLAVE_SERVICIO = 'clave-de-servicio-de-prueba';
    process.env.EMISOR_URL = `http://127.0.0.1:${port}`;
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configurarApp(
      modulo.createNestApplication<INestApplication<App>>({ logger: false }),
    );
    await app.init();
    db = app.get(DataSource);
    tokenAsesor = await crearEmpleado('asesor1', 'asesor', '0000000101');
    tokenOtroAsesor = await crearEmpleado('asesor2', 'asesor', '0000000102');
    tokenResponsable = await crearEmpleado(
      'responsable1',
      'responsableCredito',
      '0000000103',
    );
  });

  afterAll(async () => {
    await app?.close();
    emisor.close();
  });

  it('I01 registra la solicitud y entrega el enlace del cliente', async () => {
    const solicitud = await registrar();

    expect(solicitud).toMatchObject({
      numero: 'SOL-000001',
      montoFinanciar: 1200,
      cuotaPedida: 100,
      estado: 'pendiente_autorizacion',
    });
    const token = tokenDe(solicitud.enlaceCliente);
    const filas = await db.query<Array<{ fila: string }>>(
      'select autorizacion::text as fila from autorizacion',
    );
    expect(filas).toHaveLength(1);
    expect(filas[0].fila).not.toContain(token);
  });

  it('I02 responde 401 sin token, 403 al responsable y 404 a otro asesor', async () => {
    const solicitud = await registrar();
    const ruta = `/solicitudes/${solicitud.id}`;

    const sinToken = await http().get(ruta);
    const responsable = await http().get(ruta).set(bearer(tokenResponsable));
    const otroAsesor = await http().get(ruta).set(bearer(tokenOtroAsesor));

    expect([sinToken.status, responsable.status, otroAsesor.status]).toEqual([
      401, 403, 404,
    ]);
  });

  it('I03 el cliente autoriza, recibe su QR y lo puede volver a ver', async () => {
    const solicitud = await registrar();

    const respuesta = await responder(solicitud.enlaceCliente, true);
    const consulta = await http().get(
      `/cliente/${tokenDe(solicitud.enlaceCliente)}`,
    );

    expect(respuesta.status).toBe(200);
    const { contenidoQr } = respuesta.body as { contenidoQr: string };
    expect(contenidoQr).toContain(`${solicitud.numero},272.00,3,`);
    expect((consulta.body as { contenidoQr: string }).contenidoQr).toBe(
      contenidoQr,
    );
    expect((await estadoDe(solicitud.id)).estado).toBe('autorizada');
  });

  it('I04 la cuota queda cifrada y no hay movimientos en la base', async () => {
    const filas = await db.query<Array<{ fila: string }>>(
      'select acreditacion::text as fila from acreditacion',
    );
    const tablas = await db.query<Array<{ tabla: string }>>(
      `select table_name as tabla from information_schema.tables
        where table_schema = 'public'`,
    );

    expect(filas.length).toBeGreaterThan(0);
    expect(filas[0].fila).not.toContain('272');
    expect(tablas.some(({ tabla }) => tabla.includes('movimiento'))).toBe(
      false,
    );
  });

  it('I05 si el cliente no autoriza, no se llama al emisor', async () => {
    const solicitud = await registrar();
    const antes = llamadasAlEmisor;

    const respuesta = await responder(solicitud.enlaceCliente, false);

    expect(respuesta.body).toEqual({ estado: 'sin_autorizacion' });
    expect(llamadasAlEmisor).toBe(antes);
    expect((await estadoDe(solicitud.id)).estado).toBe('sin_autorizacion');
  });

  it('I06 con datos insuficientes queda en revisión con el motivo', async () => {
    const solicitud = await registrar({ cedula: '0000000005' });

    const respuesta = await responder(solicitud.enlaceCliente, true);

    expect(respuesta.body).toEqual({
      estado: 'en_revision',
      motivo: 'Solo hay 2 de 3 meses',
    });
    expect(await estadoDe(solicitud.id)).toMatchObject({
      estado: 'en_revision',
      motivoRevision: 'Solo hay 2 de 3 meses',
    });
  });

  it('I07 dos respuestas al mismo tiempo generan una sola acreditación', async () => {
    const solicitud = await registrar();

    const respuestas = await Promise.all([
      responder(solicitud.enlaceCliente, true),
      responder(solicitud.enlaceCliente, true),
    ]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('I08 rechaza un enlace inventado y una respuesta que no es sí o no', async () => {
    const solicitud = await registrar();

    const inventado = await responder('CREDIMOV|ENLACE|inventado', true);
    const sinFormato = await responder(solicitud.enlaceCliente, 'si');

    expect(inventado.status).toBe(404);
    expect(sinFormato.status).toBe(400);
  });

  it('I09 al renovar el enlace, el anterior deja de servir', async () => {
    const solicitud = await registrar();

    const renovado = await http()
      .post(`/solicitudes/${solicitud.id}/enlace`)
      .set(bearer(tokenAsesor))
      .expect(201);
    const { enlaceCliente } = renovado.body as { enlaceCliente: string };

    expect((await responder(solicitud.enlaceCliente, true)).status).toBe(404);
    expect((await responder(enlaceCliente, true)).status).toBe(200);
  });

  it('I10 un enlace vencido responde 410', async () => {
    const solicitud = await registrar();
    await db.query(
      `update autorizacion set vence_en = now() - interval '1 minute'
        where id_solicitud = $1`,
      [solicitud.id],
    );

    const respuesta = await responder(solicitud.enlaceCliente, true);

    expect(respuesta.status).toBe(410);
  });

  it('I11 veinte registros a la vez no repiten el número', async () => {
    const solicitudes = await Promise.all(
      Array.from({ length: 20 }, (_, indice) =>
        registrar({ cedula: `00000002${String(indice).padStart(2, '0')}` }),
      ),
    );

    const numeros = new Set(solicitudes.map(({ numero }) => numero));
    expect(numeros.size).toBe(20);
  });

  it('I12 si el emisor está apagado queda en revisión, no negada', async () => {
    const solicitud = await registrar();
    await new Promise((listo) => {
      emisor.close(listo);
      emisor.closeAllConnections();
    });

    const respuesta = await responder(solicitud.enlaceCliente, true);

    expect(respuesta.body).toEqual({
      estado: 'en_revision',
      motivo: 'El servicio de movimientos no respondió',
    });
  });

  it('I13 la bitácora guarda cada paso sin montos', async () => {
    const filas = await db.query<
      Array<{ accion: string; resultado: string; detalle: string | null }>
    >('select accion, resultado, detalle from bitacora');

    const pasos = new Set(
      filas.map(({ accion, resultado }) => `${accion}:${resultado}`),
    );
    expect([...pasos].sort()).toEqual([
      'autorizar:permitido',
      'emitir_acreditacion:permitido',
      'enviar_a_revision:permitido',
      'no_autorizar:permitido',
      'registrar_solicitud:permitido',
      'renovar_enlace:permitido',
    ]);
    expect(JSON.stringify(filas)).not.toContain('272');
  });
});
