# CrediMov

Proyecto del Grupo 11 para Construcción y Evolución del Software (ESPE).

Aplicación web para evaluar crédito comercial en un almacén usando un resumen de movimientos bancarios que el cliente autoriza. Todos los datos que se usan son ficticios.

## Integrantes

- Shirley Otuna — Product Owner y desarrolladora.
- Jossue Toscano — Scrum Master y desarrollador.

## Estructura prevista

| Carpeta | Contenido |
| --- | --- |
| `api/` | API con NestJS y TypeORM, con pruebas en Jest. |
| `web/` | Aplicación web con React y Vite. |
| `db/` | Script de inicio para PostgreSQL 17 y datos de prueba. |
| `docs/` | Prototipo, requisitos, diagramas y notas de los sprints. |
| `.github/` | Configuración de GitHub Actions y plantillas de issues y pull requests. |

## Ramas

- `desarrollo`: integra los cambios de las ramas de cada issue mediante pull requests.
- `pruebas`: valida la integración con PostgreSQL antes del cierre del sprint.
- `master`: conserva las versiones estables del proyecto.

## Levantar la API y PostgreSQL con Docker

Estos pasos requieren Docker Desktop o Docker Engine con Docker Compose v2 o posterior. La imagen instala Node.js para la API y Compose inicia PostgreSQL en su propio contenedor.

Para seguirlos desde `desarrollo`, esa rama debe contener `docker-compose.yml` y `.env.example` de las tareas 5 y 1 del plan.

1. Desde la raíz del repositorio, copia el archivo de ejemplo:

   ```bash
   cp .env.example .env
   ```

   En PowerShell usa:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Abre `.env` y cambia los valores de `POSTGRES_PASSWORD` y `JWT_SECRET`. También puedes ajustar `POSTGRES_DB`, `POSTGRES_USER` y `PORT`. No subas el archivo `.env` al repositorio.

3. Valida la configuración sin mostrar los valores y levanta los contenedores:

   ```bash
   docker compose config --quiet
   docker compose up -d --build
   docker compose ps
   ```

   Docker Compose inicia PostgreSQL 17, espera a que acepte conexiones y después inicia la API. El puerto predeterminado de la API es `3000`.

4. Comprueba que la API responde:

   ```bash
   curl http://localhost:3000/health
   ```

   La respuesta esperada es:

   ```json
   {"estado":"ok"}
   ```

   En PowerShell también puedes usar:

   ```powershell
   Invoke-RestMethod http://localhost:3000/health
   ```

   Si cambiaste `PORT`, usa ese puerto en la URL.

5. Para revisar la salida de la API o detener el entorno:

   ```bash
   docker compose logs api
   docker compose down
   ```

`docker compose down` conserva el volumen de PostgreSQL.

Por ahora, `/health` confirma que el proceso HTTP de la API está activo. La carga del esquema y de los datos ficticios desde `db/init.sql` corresponde a la tarea 8 del plan. Este Compose inicia la API y PostgreSQL.
