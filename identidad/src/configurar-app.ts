import { INestApplication, ValidationPipe } from '@nestjs/common';

// La usan main.ts y las pruebas de integración, para validar igual en los dos casos
export function configurarApp<T extends INestApplication>(app: T): T {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  return app;
}
