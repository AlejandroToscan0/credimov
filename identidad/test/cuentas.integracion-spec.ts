import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/configurar-app';
import { CorreoService } from '../src/cuentas/correo.service';

const admin = { username: 'admin.prueba', clave: 'ClaveAdmin2026' };
const asesor = {
  cedula: '0000000010',
  nombres: 'Ana',
  apellidos: 'De Prueba',
  correo: 'Ana@Prueba.ec',
  username: 'ana.asesor',
  rol: 'asesor',
};
const claveAsesor = 'ClaveAsesor2026';

describe('Identidad con PostgreSQL', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let tokenAdmin: string;
  let tokenAsesor: string;
  let idAsesor: string;
  const correos: Array<{ destino: string; codigo: string }> = [];
  const ultimoCodigo = () => correos[correos.length - 1].codigo;

  const http = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const contar = async (tabla: string) => {
    const filas: Array<{ total: number }> = await db.query(
      `select count(*)::int as total from ${tabla}`,
    );
    return filas[0].total;
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-pruebas';
    process.env.OTP_PEPPER = 'semilla-solo-para-pruebas';
    process.env.ADMIN_USERNAME = admin.username;
    process.env.ADMIN_CLAVE = admin.clave;
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CorreoService)
      .useValue({
        enviarCodigo: (destino: string, codigo: string) => {
          correos.push({ destino, codigo });
          return Promise.resolve(true);
        },
      })
      .compile();
    app = configurarApp(
      modulo.createNestApplication<INestApplication<App>>({ logger: false }),
    );
    await app.init();
    db = app.get(DataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('I01 el administrador inicial ingresa con los datos del entorno', async () => {
    const respuesta = await http().post('/auth/login').send(admin);

    expect(respuesta.status).toBe(200);
    const cuerpo = respuesta.body as { token: string; rol: string };
    expect(cuerpo.rol).toBe('administrador');
    tokenAdmin = cuerpo.token;
  });

  it('I02 crea persona, usuario, rol y código, y la cuenta queda pendiente', async () => {
    const respuesta = await http()
      .post('/cuentas')
      .set(bearer(tokenAdmin))
      .send(asesor);

    expect(respuesta.status).toBe(201);
    const cuerpo = respuesta.body as { id: string; estado: string };
    expect(cuerpo.estado).toBe('pendiente');
    idAsesor = cuerpo.id;
    expect(correos).toHaveLength(1);
    expect(correos[0].destino).toBe('ana@prueba.ec');
    const filas: Array<{ codigo_hash: string; rol: string }> = await db.query(
      `select v.codigo_hash, r.nombre as rol from usuario u
         join persona p on p.id_persona = u.id_persona
         join usuario_rol ur on ur.id_usuario = u.id_usuario
         join rol r on r.id_rol = ur.id_rol
         join verificacion_usuario v on v.id_usuario = u.id_usuario
        where p.identificacion = $1`,
      [asesor.cedula],
    );
    expect(filas).toHaveLength(1);
    expect(filas[0].rol).toBe('asesor');
    expect(filas[0].codigo_hash).not.toContain(correos[0].codigo);
  });

  it.each([
    [
      'la misma persona',
      { username: 'otro.usuario', correo: 'otro@prueba.ec' },
    ],
    ['el mismo usuario', { cedula: '0000000011', correo: 'otro@prueba.ec' }],
    ['el mismo correo', { cedula: '0000000011', username: 'otro.usuario' }],
  ])('I03 rechaza %s con 409', async (_caso, cambios) => {
    const respuesta = await http()
      .post('/cuentas')
      .set(bearer(tokenAdmin))
      .send({ ...asesor, ...cambios });

    expect(respuesta.status).toBe(409);
    // El administrador y Ana, nada más
    expect(await contar('persona')).toBe(2);
  });

  it('I04 si falla un paso se deshace todo', async () => {
    await db.query(`create function fallar() returns trigger as $$
      begin raise exception 'fallo de prueba'; end; $$ language plpgsql`);
    await db.query(`create trigger tr_fallar before insert on usuario_rol
      for each row execute function fallar()`);
    try {
      const respuesta = await http()
        .post('/cuentas')
        .set(bearer(tokenAdmin))
        .send({
          ...asesor,
          cedula: '0000000012',
          correo: 'falla@prueba.ec',
          username: 'falla.prueba',
        });

      expect(respuesta.status).toBe(500);
      expect(await contar('persona')).toBe(2);
      expect(await contar('usuario')).toBe(2);
    } finally {
      await db.query('drop trigger tr_fallar on usuario_rol');
      await db.query('drop function fallar()');
    }
  });

  it('I05 no deja entrar a una cuenta pendiente', async () => {
    const respuesta = await http()
      .post('/auth/login')
      .send({ username: asesor.username, clave: claveAsesor });

    expect(respuesta.status).toBe(401);
  });

  it('I06 un código incorrecto suma un intento y no activa la cuenta', async () => {
    const malo = ultimoCodigo() === '000000' ? '000001' : '000000';

    const respuesta = await http().post('/cuentas/verificar').send({
      correo: asesor.correo,
      codigo: malo,
      claveNueva: claveAsesor,
    });

    expect(respuesta.status).toBe(400);
    const filas: Array<{ intentos: number }> = await db.query(
      'select intentos from verificacion_usuario where id_usuario = $1',
      [idAsesor],
    );
    expect(filas[0].intentos).toBe(1);
  });

  it('I07 al reenviar, el código anterior deja de servir y el nuevo activa', async () => {
    const anterior = ultimoCodigo();
    await http()
      .post('/cuentas/reenviar')
      .send({ correo: asesor.correo })
      .expect(200);
    const datos = { correo: asesor.correo, claveNueva: claveAsesor };

    if (anterior !== ultimoCodigo()) {
      await http()
        .post('/cuentas/verificar')
        .send({ ...datos, codigo: anterior })
        .expect(400);
    }
    const respuesta = await http()
      .post('/cuentas/verificar')
      .send({ ...datos, codigo: ultimoCodigo() });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ estado: 'activa' });
  });

  it('I08 responde 401 sin token, 403 al asesor y 200 al administrador', async () => {
    const ingreso = await http()
      .post('/auth/login')
      .send({ username: asesor.username, clave: claveAsesor })
      .expect(200);
    tokenAsesor = (ingreso.body as { token: string }).token;

    const sinToken = await http().get('/cuentas');
    const comoAsesor = await http().get('/cuentas').set(bearer(tokenAsesor));
    const comoAdmin = await http().get('/cuentas').set(bearer(tokenAdmin));

    expect([sinToken.status, comoAsesor.status, comoAdmin.status]).toEqual([
      401, 403, 200,
    ]);
    expect(JSON.stringify(comoAdmin.body)).not.toContain('$2b$');
  });

  it('I09 bloquea la cuenta al quinto intento fallido', async () => {
    const malo = { username: asesor.username, clave: 'incorrecta' };
    for (let intento = 1; intento <= 5; intento += 1) {
      await http().post('/auth/login').send(malo).expect(401);
    }

    const respuesta = await http()
      .post('/auth/login')
      .send({ username: asesor.username, clave: claveAsesor });

    expect(respuesta.status).toBe(403);
    const { bloqueadoHasta } = respuesta.body as { bloqueadoHasta: string };
    const minutos = (Date.parse(bloqueadoHasta) - Date.now()) / 60_000;
    expect(minutos).toBeGreaterThan(14);
    expect(minutos).toBeLessThanOrEqual(15);
  });

  it('I10 al deshabilitar la cuenta, el token que ya tenía deja de servir', async () => {
    const cambiar = (habilitada: boolean) =>
      http()
        .patch(`/cuentas/${idAsesor}/estado`)
        .set(bearer(tokenAdmin))
        .send({ habilitada })
        .expect(200);

    await cambiar(false);
    const deshabilitada = await http().get('/cuentas').set(bearer(tokenAsesor));
    await cambiar(true);
    const ingreso = await http()
      .post('/auth/login')
      .send({ username: asesor.username, clave: claveAsesor });

    expect(deshabilitada.status).toBe(401);
    expect(ingreso.status).toBe(200);
  });

  it('I11 deja en la bitácora quién hizo cada cambio y no deja borrarla', async () => {
    const filas: Array<{ accion: string }> = await db.query(
      'select accion from bitacora order by fecha',
    );

    const cuentas = filas.filter(({ accion }) => accion !== 'ingresar');
    expect(cuentas.length).toBeLessThan(filas.length);
    expect(cuentas.map((fila) => fila.accion)).toEqual([
      'crear_cuenta',
      'verificar_cuenta',
      'deshabilitar_cuenta',
      'habilitar_cuenta',
    ]);
    await expect(db.query('delete from bitacora')).rejects.toThrow(
      'no se puede modificar ni borrar',
    );
  });

  it('I12 rechaza datos que no cumplen el formato', async () => {
    const respuesta = await http()
      .post('/cuentas')
      .set(bearer(tokenAdmin))
      .send({ ...asesor, cedula: '123', rol: 'administrador' });

    expect(respuesta.status).toBe(400);
  });

  it('I13 corta los reenvíos seguidos con 429', async () => {
    const estados: number[] = [];
    for (let intento = 1; intento <= 4; intento += 1) {
      const respuesta = await http()
        .post('/cuentas/reenviar')
        .send({ correo: 'nadie@prueba.ec' });
      estados.push(respuesta.status);
    }

    // I07 ya usó uno de los tres que se permiten por minuto
    expect(estados).toEqual([200, 200, 429, 429]);
  });
});
