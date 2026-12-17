import { TypeOrmModuleOptions } from '@nestjs/typeorm';

// Las tablas las crea db/init.sql, por eso synchronize queda apagado.
// Si no hay DB_* se usan los valores de POSTGRES_* del .env.
export function opcionesBaseDatos(): TypeOrmModuleOptions {
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? process.env.POSTGRES_DB,
    username: process.env.DB_USER ?? process.env.POSTGRES_USER,
    password: process.env.DB_PASSWORD ?? process.env.POSTGRES_PASSWORD,
    autoLoadEntities: true,
    synchronize: false,
    // Las fechas del DER no guardan la zona. La conexión usa la misma zona que
    // Node para que now() de la base y las fechas de la API coincidan.
    extra: { options: `-c timezone=${zona}` },
  };
}
