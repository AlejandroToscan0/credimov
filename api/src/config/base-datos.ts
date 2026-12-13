import { TypeOrmModuleOptions } from '@nestjs/typeorm';

// Las tablas las crea db/init.sql, por eso synchronize queda apagado
export function opcionesBaseDatos(): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    autoLoadEntities: true,
    synchronize: false,
  };
}
