# CrediMov API

API del proyecto hecha con NestJS.

## Comandos

```bash
npm install
npm run start:dev   # levanta la API en http://localhost:3000
npm run lint
npm test            # pruebas unitarias
npm run test:cov    # pruebas con cobertura
npm run test:e2e    # pruebas e2e con Supertest
```

El puerto se toma de la variable `PORT` (ver `.env.example` en la raíz).

## Con Docker

Desde la raíz del repositorio, con el `.env` creado a partir de `.env.example`:

```bash
docker compose up -d --build
curl http://localhost:3000/health   # {"estado":"ok"}
docker compose down                 # agregar -v para borrar también los datos
```
