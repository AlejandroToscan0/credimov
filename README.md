# CrediMov

Proyecto del Grupo 11 para Construcción y Evolución del Software (ESPE).

Aplicación web para evaluar crédito comercial en un almacén usando un resumen de movimientos bancarios que el cliente autoriza. Todos los datos que se usan son ficticios.

## Integrantes

- Shirley Otuna — Product Owner y desarrolladora.
- Jossue Toscano — Scrum Master y desarrollador.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `identidad/` | Microservicio de cuentas, ingreso y roles (puerto 3001). |
| `credito/` | Microservicio de solicitudes y autorización del cliente (puerto 3002). |
| `emisor/` | Hace de banco: movimientos simulados, cuota máxima y firma (puerto 3003). |
| `api/` | API anterior. La web ya no la usa y está por quitarse. |
| `web/` | Aplicación web con React y Vite. |
| `db/` | Script de inicio para PostgreSQL 17. |
| `scripts/` | Crea el `.env` con claves propias. |
| `docs/` | Cambios del modelo de datos y notas de los sprints. |
| `.github/` | GitHub Actions y plantillas de issues y pull requests. |

`identidad` y `credito` usan el mismo PostgreSQL porque en el DER `solicitud` apunta a `usuario`. `identidad` escribe en las tablas de cuentas y `credito` en las del proceso de crédito. Comparten `persona` y `bitacora`. El `emisor` no se conecta a esa base: de ahí solo sale la cuota máxima firmada.

## Ramas

- `desarrollo`: integra los cambios de las ramas de cada issue mediante pull requests.
- `pruebas`: valida la integración con PostgreSQL antes del cierre del sprint.
- `master`: conserva las versiones estables del proyecto.

## Levantar el proyecto

Hace falta Docker con Compose v2 y Node.js 22.

1. Crear el `.env`. El script pone claves al azar y no toca las que ya existan:

   ```bash
   node scripts/preparar-entorno.mjs
   ```

   Ahí quedan `ADMIN_USERNAME` y `ADMIN_CLAVE`, los datos para entrar la primera vez. Si quieres otra clave, cámbiala antes del paso 2 (mínimo 10 caracteres).

2. Crear las claves con las que firma el emisor. Quedan en `claves/` y no se suben:

   ```bash
   node emisor/scripts/generar-claves.mjs
   ```

3. Levantar los contenedores:

   ```bash
   docker compose up -d --build
   docker compose ps
   ```

   `db/init.sql` solo corre la primera vez. Si ya tenías la base de una versión anterior hay que crearla otra vez, y eso borra sus datos: `docker compose down -v`.

4. Comprobar que responden:

   ```bash
   curl http://localhost:3001/health
   curl http://localhost:3002/health
   curl http://localhost:3003/health
   ```

   Los tres contestan `{"estado":"ok"}`. Los correos de prueba se ven en http://localhost:8025.

5. Abrir la web en http://localhost:5173:

   ```bash
   cd web
   npm install
   npm run dev
   ```

### Cédulas de prueba

| Cédula | Perfil | Resultado al autorizar |
| --- | --- | --- |
| 0000000001 | Sueldo fijo | Acredita una cuota de 272 |
| 0000000002 | Independiente | En revisión, los ingresos cambian mucho |
| 0000000003 | Temporada | En revisión, los ingresos cambian mucho |
| 0000000004 | Ingresos bajos | Acredita una cuota de 80 |
| 0000000005 | Datos incompletos | En revisión, solo hay dos meses |

Para ver la salida de un servicio: `docker compose logs identidad`. Para detener todo sin borrar los datos: `docker compose down`.

## Rutas

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `POST /auth/login` (3001) | Todos | Devuelve el token y el rol |
| `GET /cuentas`, `POST /cuentas` (3001) | Administrador | Lista y crea cuentas. La nueva queda pendiente y llega un código al correo |
| `PATCH /cuentas/:id/estado` (3001) | Administrador | Habilita o deshabilita |
| `POST /cuentas/verificar`, `POST /cuentas/reenviar` (3001) | Empleado, sin token | Activa la cuenta con el código y la clave nueva, o pide otro código |
| `POST /solicitudes`, `GET /solicitudes`, `GET /solicitudes/:id` (3002) | Asesor | Registra y consulta sus solicitudes |
| `POST /solicitudes/:id/enlace` (3002) | Asesor | Crea otro enlace para el cliente y anula el anterior |
| `POST /acreditaciones` (3003) | Solo `credito`, con la clave de servicio | Evalúa los movimientos y firma la cuota máxima |
| `GET /cliente/:token` (3002) | Cliente, con su enlace | Texto de la autorización, estado y QR |
| `POST /cliente/:token/autorizacion` (3002) | Cliente, con su enlace | Autoriza o no |

## Pruebas

En `identidad/` y en `credito/`:

```bash
npm install
npm run lint
npm run test:cov
npm run test:integracion
```

En `emisor/` y en `web/` no hay pruebas de integración con la base: `npm run lint` y `npm test`.

Las de integración usan la base `credimov_test` del mismo contenedor. Se crea una sola vez:

```bash
docker compose exec db sh -c 'createdb -U "$POSTGRES_USER" credimov_test'
```

Cada corrida borra esa base y la vuelve a llenar con `db/init.sql`. Si `DB_NAME` no termina en `_test`, las pruebas no arrancan.
