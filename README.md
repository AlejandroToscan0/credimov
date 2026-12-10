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

> En construcción. Las instrucciones para levantar el proyecto se agregan más adelante.
