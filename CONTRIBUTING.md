# Cómo contribuir a CrediMov

## Ramas

- `desarrollo` reúne el trabajo diario mediante pull requests.
- `pruebas` valida la integración con PostgreSQL.
- `master` conserva las versiones estables.

Crea una rama por issue desde `desarrollo`. Usa `feature/`, `fix/`, `docs/`, `ci/`, `test/` o `chore/`, seguido del número y una descripción corta. Por ejemplo:

```bash
git switch desarrollo
git pull --ff-only origin desarrollo
git switch -c feature/4-web-base
```

## Commits

Haz un commit por cada paso que funcione. Antes del commit, ejecuta estos comandos en `api/` o `web/`, según el cambio:

```bash
npm run lint
npm test
```

Usa Conventional Commits en español y agrega el número del issue. Por ejemplo, `feat(web): agrega la página de inicio (#4)`. Los tipos del proyecto son `feat`, `fix`, `test`, `docs`, `refactor`, `chore` y `ci`.

Usa la identidad de Git que tengas configurada y la fecha real. Mantén fuera del repositorio los `.env`, credenciales, datos reales, `node_modules/`, `coverage/` y las instrucciones privadas de trabajo.

## Pull requests

1. Trae los cambios recientes con `git fetch origin` y `git merge origin/desarrollo`. Resuelve los conflictos en la rama del issue y vuelve a ejecutar lint y pruebas.
2. Sube la rama del issue con `git push -u origin feature/4-web-base`. Usa un merge para actualizar ramas publicadas y conserva el historial de commits.
3. Abre el PR con base `desarrollo`. Incluye `Refs #4` (o el número correspondiente), qué cambió y cómo se verificó. Para el arranque del proyecto, crea primero los issues del cronograma, porque GitHub usa la misma numeración para issues y PR.
4. Si Jossue solicita correcciones, aplícalas en la misma rama con un commit `fix(...)` y vuelve a pasar las verificaciones.

Jossue (`@AlejandroToscan0`) revisa los PR de Shirley y los integra con un merge commit cuando las verificaciones pasan. Después del merge se cierra el issue en el tablero. Al cerrar el sprint, Jossue integra `desarrollo` en `pruebas` y después `pruebas` en `master` mediante PR.
