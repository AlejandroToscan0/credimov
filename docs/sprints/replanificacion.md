# Replanificación del cronograma (issue #42)

Fecha: 10 de diciembre de 2026. Grupo 11: Shirley Otuna y Jossue Toscano.

## Qué no cumplimos

Según el cronograma que presentamos en octubre, a esta fecha ya debían estar cerradas las etiquetas `v0.0`, `v0.1` y `v0.2`, y el Sprint 3 debía terminar el 11 de diciembre. No llegamos a nada de eso. El repositorio recién se creó el 8 de diciembre con el commit inicial.

| Sprint | Fechas planeadas | Qué faltó |
| --- | --- | --- |
| Sprint 0 | 26-30 oct | Repo, API y web base, Docker, modelo de datos, CI y README |
| Sprint 1 | 2-13 nov | RF-01, RF-02 y RF-03 |
| Sprint 2 | 16-27 nov | RF-05, RF-06 y RF-07 |
| Sprint 3 | 30 nov-11 dic | RF-08, RF-09, RF-04, RF-10 y RF-11 |

## Por qué

En esas semanas le dimos prioridad a otras cosas de la materia:

- Corregir el documento de definición y requisitos (agregamos la acreditación con QR, RF-18 y RF-19).
- Hacer los diagramas del segundo parcial (DER en PowerDesigner, componentes, estados y objeto-estado).
- Los laboratorios 1 a 3 de CI/CD, que eran individuales.

Lo de los laboratorios no fue tiempo perdido: ahí aprendimos NestJS con TypeORM, Jest con cobertura, ESLint y el pipeline con PostgreSQL en GitHub Actions, y eso es lo que vamos a usar aquí. Pero el código del proyecto se quedó atrás.

Además, el plan nuevo arrancaba el 8 de diciembre y los dos primeros días tampoco hubo commits. Por eso este documento ya toma en cuenta ese retraso.

## Cómo lo vamos a recuperar

Nos mantenemos en la fecha de cierre del Sprint 4 (viernes 18 de diciembre, `v0.4`). Desde el Sprint 5 seguimos el cronograma original sin cambios.

Reglas que nos pusimos:

- Cada uno hace 5 commits por día, así terminamos con el mismo número.
- Cada commit va con su fecha real. No cambiamos fechas para que parezca que se hizo antes.
- Una rama por issue, PR hacia `desarrollo` y solo Jossue aprueba y une.
- Si algo no sale un día, pasa al siguiente y se anota en el issue. No juntamos todo de golpe.

Para alcanzar el 18 de diciembre vamos a trabajar también el sábado 12 y el domingo 13.

| Día | Fecha | Sprint | Jossue | Shirley |
| --- | --- | --- | --- | --- |
| 1 | jue 10 dic | 0 | #1, #42, #3 | #11, #40, #6 |
| 2 | vie 11 dic | 0 | #5, #8 | #6, #4, #7 |
| 3 | sáb 12 dic | 0 y 1 | #9, #41, #12 (`v0.0`), #14 | #7, #10, #13, #15 |
| 4 | dom 13 dic | 1 | #14, #16 | #15, #17 |
| 5 | lun 14 dic | 1 y 2 | #18, #21 | #19 (`v0.1`), #20 |
| 6 | mar 15 dic | 2 | #23 (`v0.2`) | #20, #22, #24 |
| 7 | mié 16 dic | 3 | #25, #27, #29 | #26, #28 |
| 8 | jue 17 dic | 3 y 4 | #29, #31, #43 | #28 (`v0.3`), #30, #44 |
| 9 | vie 18 dic | 4 | #43, #33 (`v0.4`) | #32, #30 |

Issues nuevos que agregamos al tablero:

| # | Quién | Issue |
| --- | --- | --- |
| 40 | Shirley | Subir los diagramas del segundo parcial a `docs/diagramas/` |
| 41 | Jossue | Pipeline por ramas (desarrollo, pruebas, master) como en los laboratorios |
| 42 | Jossue | Esta replanificación |
| 43 | Jossue | RF-18 Generar la acreditación con QR firmado |
| 44 | Shirley | RF-19 Verificar la acreditación QR en el almacén |

Al final quedamos con 19 issues cada uno hasta el Sprint 4.

## Riesgos

- El plan no deja días libres. Si un día se cae, perdemos la fecha del 18. En ese caso lo anotamos aquí y movemos solo lo que falte del Sprint 4.
- Cada mañana revisamos el repositorio antes de unir los PR, para no arrastrar errores de un día al siguiente.
