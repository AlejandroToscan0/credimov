import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

// Deja la base de pruebas como nueva con db/init.sql. Borra todo lo que tenga,
// por eso solo acepta una base que termine en _test.
export default async function prepararBase() {
  process.env.DB_NAME ??= 'credimov_test';
  process.env.DB_USER ??= process.env.POSTGRES_USER ?? 'credimov';
  const base = process.env.DB_NAME;
  if (!base.endsWith('_test')) {
    throw new Error(`Las pruebas no se corren contra la base ${base}`);
  }

  const cliente = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    database: base,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? process.env.POSTGRES_PASSWORD,
  });
  await cliente.connect();
  try {
    await cliente.query('drop schema public cascade; create schema public');
    await cliente.query(
      readFileSync(join(__dirname, '../../db/init.sql'), 'utf8'),
    );
  } finally {
    await cliente.end();
  }
}
