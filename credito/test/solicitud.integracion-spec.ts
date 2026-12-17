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
import {
  armarContenido,
  textoFirmado,
} from '../src/emisor/contenido-acreditacion';
import { crearClavesDePrueba } from './claves-prueba';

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

interface Evaluacion {
  solicitud: { id: string; estado: string };
  acreditacion: { cuotaMaxima: number | null };
  sugerencia: { tipo: string; monto: number };
  propuesta: { version: number; tipo: string; diferencia: number } | null;
}

const motivo = 'La cuota queda por debajo de la máxima';

describe('Proceso de crédito con PostgreSQL', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let emisor: Server;
  let llamadasAlEmisor = 0;
  let tokenAsesor: string;
  let tokenOtroAsesor: string;
  let tokenResponsable: string;
  const titulares = new Map<string, string>();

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
    const solicitud = respuesta.body as Registrada;
    titulares.set(solicitud.enlaceCliente, { ...datos, ...cambios }.cedula);
    return solicitud;
  };
  // El cliente siempre llega desde su banco, con la cédula de su sesión
  const desdeBanco = (cedula: string, clave?: string) => ({
    'x-clave-servicio': clave ?? process.env.EMISOR_CLAVE_SERVICIO ?? '',
    'x-cliente-cedula': cedula,
  });
  const abrir = (enlace: string, cedula: string) =>
    http()
      .post('/banco/solicitudes/enlace')
      .set(desdeBanco(cedula))
      .send({ token: tokenDe(enlace) });
  const enviar = (id: string, accion: string, cuerpo: object, cedula: string) =>
    http()
      .post(`/banco/solicitudes/${id}/${accion}`)
      .set(desdeBanco(cedula))
      .send(cuerpo);
  // Lee el QR del asesor dentro de su cuenta y después responde
  const actuar = async (enlace: string, accion: string, cuerpo = {}) => {
    const cedula = titulares.get(enlace) ?? datos.cedula;
    const abierto = await abrir(enlace, cedula);
    if (abierto.status !== 200) return abierto;
    const { id } = abierto.body as { id: string };
    return enviar(id, accion, cuerpo, cedula);
  };
  const responder = (enlace: string, autoriza: unknown) =>
    actuar(enlace, 'autorizacion', { autoriza });
  const decidir = (enlace: string, acepta: boolean) =>
    actuar(enlace, 'decision', { acepta });
  const revocar = (enlace: string) => actuar(enlace, 'revocacion');
  const verificar = (contenido: string, token = tokenResponsable) =>
    http().post('/evaluaciones/verificar').set(bearer(token)).send({
      contenido,
    });
  const proponer = (id: string, cambios = {}) =>
    http()
      .post(`/evaluaciones/${id}/propuestas`)
      .set(bearer(tokenResponsable))
      .send({ tipo: 'completo', motivo, ...cambios });
  const vender = (id: string, venta: object, token = tokenAsesor) =>
    http().post(`/solicitudes/${id}/venta`).set(bearer(token)).send(venta);
  // Deja la solicitud autorizada y devuelve también el QR del cliente
  const autorizar = async (cambios = {}) => {
    const solicitud = await registrar(cambios);
    const respuesta = await responder(solicitud.enlaceCliente, true);
    const { contenidoQr } = respuesta.body as { contenidoQr: string };
    return { ...solicitud, contenidoQr };
  };
  const cuotaGuardada = async (id: string) => {
    const [fila] = await db.query<
      Array<{ cuota: string | null; estado: string }>
    >(
      `select a.cuota_maxima as cuota, a.estado
         from acreditacion a
         join autorizacion au on au.id_autorizacion = a.id_autorizacion
        where au.id_solicitud = $1`,
      [id],
    );
    return fila;
  };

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
    const claves = crearClavesDePrueba();
    // Emisor de mentira. Acredita 272, o 80 a la cédula 0000000004, y manda a
    // revisión la 0000000005. La firma sí es real.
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
          cuotaMaxima: pedido.cedula === '0000000004' ? 80 : 272,
          mesesEvaluados: 3,
          venceEn: new Date(pedido.venceEn),
        };
        const firma = claves.firmar(textoFirmado(acreditacion));
        respuesta.setHeader('Content-Type', 'application/json');
        respuesta.end(
          JSON.stringify(
            pedido.cedula === '0000000005'
              ? { resultado: 'revision', motivo: 'Solo hay 2 de 3 meses' }
              : {
                  resultado: 'acreditada',
                  ...acreditacion,
                  firma,
                  contenidoQr: armarContenido(acreditacion, firma),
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
    process.env.EMISOR_CLAVE_PUBLICA = claves.ruta;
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
    const consulta = await http()
      .get('/banco/solicitudes')
      .set(desdeBanco(datos.cedula));

    expect(respuesta.status).toBe(200);
    const { contenidoQr } = respuesta.body as { contenidoQr: string };
    expect(contenidoQr).toContain(`${solicitud.numero},272.00,3,`);
    const { solicitudes } = consulta.body as {
      solicitudes: Array<{ id: string; contenidoQr: string }>;
    };
    expect(solicitudes.find(({ id }) => id === solicitud.id)).toMatchObject({
      contenidoQr,
    });
    expect((await estadoDe(solicitud.id)).estado).toBe('autorizada');
  });

  it('I04 la cuota queda cifrada y no hay movimientos en la base', async () => {
    const filas = await db.query<Array<{ cuota: string }>>(
      `select cuota_maxima as cuota from acreditacion
        where cuota_maxima is not null`,
    );
    const tablas = await db.query<Array<{ tabla: string }>>(
      `select table_name as tabla from information_schema.tables
        where table_schema = 'public'`,
    );

    expect(filas.length).toBeGreaterThan(0);
    // Se mira solo esta columna: en la fila completa a veces sale un 272 por
    // casualidad, en la hora o en un identificador
    expect(filas[0].cuota).toMatch(/^[\w-]{16}\.[\w-]{22}\.[\w-]+$/);
    expect(filas[0].cuota).not.toContain('272.00');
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

    const inventado = await responder(
      `CREDIMOV|ENLACE|${'x'.repeat(43)}`,
      true,
    );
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

  it('I12 crédito parcial completo: QR, propuesta, aceptación y venta', async () => {
    const solicitud = await autorizar({ cedula: '0000000004' });

    const evaluacion = (await verificar(solicitud.contenidoQr))
      .body as Evaluacion;
    const propuesta = (
      await proponer(solicitud.id, { tipo: 'parcial', monto: 950 })
    ).body as Evaluacion;
    const aviso = await http()
      .get(`/solicitudes/${solicitud.id}`)
      .set(bearer(tokenAsesor));
    const decision = await decidir(solicitud.enlaceCliente, true);
    const sinPago = await vender(solicitud.id, { tipo: 'credito' });
    const venta = await vender(solicitud.id, {
      tipo: 'credito',
      formaPago: 'efectivo',
    });

    expect(evaluacion.acreditacion.cuotaMaxima).toBe(80);
    expect(evaluacion.sugerencia).toEqual({ tipo: 'parcial', monto: 950 });
    expect(propuesta.propuesta).toMatchObject({ version: 1, diferencia: 250 });
    expect(aviso.body).toMatchObject({
      estado: 'con_propuesta',
      propuesta: { montoFinanciado: 950, cuota: 79.17, motivo },
    });
    expect(decision.body).toEqual({ decision: 'aceptada' });
    expect(sinPago.status).toBe(400);
    expect(venta.body).toMatchObject({ estado: 'venta_credito' });
    const ventas = await db.query<object[]>(
      `select tipo, monto_financiado::float as monto,
              diferencia_pagada::float as diferencia, forma_pago as pago
         from venta where id_solicitud = $1`,
      [solicitud.id],
    );
    expect(ventas).toEqual([
      { tipo: 'credito', monto: 950, diferencia: 250, pago: 'efectivo' },
    ]);
    expect((await cuotaGuardada(solicitud.id)).cuota).toBeNull();
  });

  it('I13 el QR sirve una sola vez, aunque lo lean dos a la vez', async () => {
    const { contenidoQr } = await autorizar();

    const lecturas = await Promise.all([
      verificar(contenidoQr),
      verificar(contenidoQr),
    ]);

    expect(lecturas.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('I14 rechaza un QR con la cuota cambiada', async () => {
    const solicitud = await autorizar({ cedula: '0000000004' });
    const alterado = solicitud.contenidoQr.replace(',80.00,', ',800.00,');

    const lectura = await verificar(alterado);

    expect(lectura.status).toBe(422);
    expect((await cuotaGuardada(solicitud.id)).estado).toBe('vigente');
  });

  it('I15 solo el responsable lee el QR y solo el asesor vende', async () => {
    const solicitud = await autorizar();

    const lectura = await verificar(solicitud.contenidoQr, tokenAsesor);
    const venta = { tipo: 'habitual', formaPago: 'efectivo' };
    const deResponsable = await vender(solicitud.id, venta, tokenResponsable);
    const deOtro = await vender(solicitud.id, venta, tokenOtroAsesor);

    expect([lectura.status, deResponsable.status, deOtro.status]).toEqual([
      403, 403, 404,
    ]);
  });

  it('I16 el cliente retira la autorización y el QR deja de servir', async () => {
    const solicitud = await autorizar();

    const retiro = await revocar(solicitud.enlaceCliente);
    const lectura = await verificar(solicitud.contenidoQr);

    expect(retiro.body).toEqual({ estado: 'sin_autorizacion' });
    expect(lectura.status).toBe(409);
    expect(await cuotaGuardada(solicitud.id)).toEqual({
      cuota: null,
      estado: 'revocada',
    });
    expect((await estadoDe(solicitud.id)).estado).toBe('sin_autorizacion');
  });

  it('I17 con propuesta ya no se retira, pero se puede rechazar', async () => {
    const solicitud = await autorizar();
    await verificar(solicitud.contenidoQr).expect(200);
    await proponer(solicitud.id).expect(201);

    const retiro = await revocar(solicitud.enlaceCliente);
    const decision = await decidir(solicitud.enlaceCliente, false);
    const aCredito = await vender(solicitud.id, { tipo: 'credito' });
    const habitual = await vender(solicitud.id, {
      tipo: 'habitual',
      formaPago: 'tarjeta',
    });

    expect(retiro.status).toBe(409);
    expect(decision.body).toEqual({ decision: 'rechazada' });
    expect(aCredito.status).toBe(409);
    expect(habitual.body).toMatchObject({ estado: 'pago_habitual' });
  });

  it('I18 si el retiro y la propuesta llegan juntos, solo entra uno', async () => {
    const solicitud = await autorizar();
    await verificar(solicitud.contenidoQr).expect(200);

    const [retiro, propuesta] = await Promise.all([
      revocar(solicitud.enlaceCliente),
      proponer(solicitud.id),
    ]);

    expect([
      [200, 409],
      [409, 201],
    ]).toContainEqual([retiro.status, propuesta.status]);
  });

  it('I19 la propuesta pide motivo y no se registra sin leer el QR', async () => {
    const solicitud = await autorizar();

    const sinQr = await proponer(solicitud.id);
    await verificar(solicitud.contenidoQr).expect(200);
    const sinMotivo = await proponer(solicitud.id, { motivo: '   ' });
    const igual = await proponer(solicitud.id, {
      tipo: 'parcial',
      monto: 1200,
    });

    expect([sinQr.status, sinMotivo.status, igual.status]).toEqual([
      409, 400, 400,
    ]);
  });

  it('I20 corregir la propuesta crea otra versión hasta que el cliente decide', async () => {
    const solicitud = await autorizar();
    await verificar(solicitud.contenidoQr).expect(200);
    await proponer(solicitud.id).expect(201);

    const segunda = await proponer(solicitud.id, { plazo: 6 });
    expect((await decidir(solicitud.enlaceCliente, true)).status).toBe(200);
    const tercera = await proponer(solicitud.id, { plazo: 10 });

    expect((segunda.body as Evaluacion).propuesta).toMatchObject({
      version: 2,
      cuota: 200,
      plazo: 6,
    });
    expect(tercera.status).toBe(409);
  });

  it('I21 el cliente desiste y la solicitud queda cerrada', async () => {
    const solicitud = await autorizar();

    const desistir = () =>
      http()
        .post(`/solicitudes/${solicitud.id}/desistimiento`)
        .set(bearer(tokenAsesor));
    await desistir().expect(201);
    const otraVez = await desistir();
    const lectura = await verificar(solicitud.contenidoQr);

    expect(otraVez.status).toBe(409);
    expect(lectura.status).toBe(409);
    expect((await estadoDe(solicitud.id)).estado).toBe('desistida');
  });

  it('I22 el responsable ve solo lo que ya tiene el QR leído', async () => {
    const sinLeer = await autorizar();
    const leida = await autorizar();
    await verificar(leida.contenidoQr).expect(200);

    const respuesta = await http()
      .get('/evaluaciones')
      .set(bearer(tokenResponsable));

    const ids = (respuesta.body as Array<{ id: string }>).map(({ id }) => id);
    expect(ids).toContain(leida.id);
    expect(ids).not.toContain(sinLeer.id);
  });

  describe('desde el banco del cliente', () => {
    const cedula = '0000000004';

    it('I23 el cliente autoriza y decide sin abrir el enlace', async () => {
      // Arrange
      const { id } = await registrar({ cedula });

      // Act
      const autorizada = await enviar(
        id,
        'autorizacion',
        { autoriza: true },
        cedula,
      );
      const { contenidoQr } = autorizada.body as { contenidoQr: string };
      await verificar(contenidoQr).expect(200);
      await proponer(id, { tipo: 'parcial', monto: 950 }).expect(201);
      const decidida = await enviar(id, 'decision', { acepta: true }, cedula);

      // Assert
      expect(decidida.body).toEqual({ decision: 'aceptada' });
      await vender(id, { tipo: 'credito', formaPago: 'efectivo' }).expect(201);
      const anotadas = await db.query<Array<{ accion: string }>>(
        `select accion from bitacora
          where id_solicitud = $1 and detalle = 'Cliente, desde su banco'`,
        [id],
      );
      expect(anotadas.map(({ accion }) => accion)).toEqual(
        expect.arrayContaining(['autorizar', 'propuesta_aceptada']),
      );
    });

    it('I24 solo ve sus solicitudes y no puede tocar las de otro', async () => {
      // Arrange
      const propia = await registrar({ cedula });
      const ajena = await registrar();

      // Act
      const lista = await http()
        .get('/banco/solicitudes')
        .set(desdeBanco(cedula));
      const intento = await enviar(
        ajena.id,
        'autorizacion',
        { autoriza: true },
        cedula,
      );

      // Assert
      const { solicitudes } = lista.body as { solicitudes: { id: string }[] };
      const ids = solicitudes.map(({ id }) => id);
      expect(ids).toContain(propia.id);
      expect(ids).not.toContain(ajena.id);
      expect(intento.status).toBe(404);
    });

    it('I25 sin la clave de servicio no contesta', async () => {
      // Act
      const respuesta = await http()
        .get('/banco/solicitudes')
        .set(desdeBanco(cedula, 'otra-clave'));

      // Assert
      expect(respuesta.status).toBe(401);
    });

    it('I26 el QR del asesor no sirve sin sesión ni en la cuenta de otro', async () => {
      // Arrange
      const { id, enlaceCliente } = await registrar({ cedula });

      // Act
      const sinSesion = await http()
        .post(`/cliente/${tokenDe(enlaceCliente)}/autorizacion`)
        .send({ autoriza: true });
      const deOtro = await abrir(enlaceCliente, '0000000001');
      const delTitular = await abrir(enlaceCliente, cedula);

      // Assert
      expect([sinSesion.status, deOtro.status]).toEqual([404, 403]);
      expect(delTitular.body).toEqual({ id });
      expect((await estadoDe(id)).estado).toBe('pendiente_autorizacion');
    });
  });

  it('I27 si el emisor está apagado queda en revisión, no negada', async () => {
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

  it('I28 la bitácora guarda cada paso sin montos', async () => {
    const filas = await db.query<
      Array<{ accion: string; resultado: string; detalle: string | null }>
    >('select accion, resultado, detalle from bitacora');

    const pasos = new Set(
      filas.map(({ accion, resultado }) => `${accion}:${resultado}`),
    );
    expect([...pasos].sort()).toEqual([
      'abrir_enlace:rechazado',
      'autorizar:permitido',
      'cerrar_solicitud:permitido',
      'emitir_acreditacion:permitido',
      'enviar_a_revision:permitido',
      'no_autorizar:permitido',
      'propuesta_aceptada:permitido',
      'propuesta_rechazada:permitido',
      'registrar_propuesta:permitido',
      'registrar_solicitud:permitido',
      'renovar_enlace:permitido',
      'retirar_autorizacion:permitido',
      'verificar_qr:permitido',
      'verificar_qr:rechazado',
    ]);
    expect(JSON.stringify(filas)).not.toMatch(/272|950|1200/);
  });
});
