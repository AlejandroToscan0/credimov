# Sprint Review 1

Preparamos estas notas el 14 de diciembre de 2026. Queda pendiente revisarlas con Jossue.

## Objetivo revisado

Buscamos cubrir el ingreso según el rol, el registro de una solicitud de crédito y la decisión del cliente sobre la revisión de sus movimientos.

## Resultado observado

- Preparamos la pantalla de ingreso, el menú por rol y el aviso de cuenta bloqueada.
- Conectamos el ingreso y el registro de solicitudes a los contratos de la API. Al confirmar el registro, pasamos la solicitud a la pantalla de autorización.
- Preparamos la pantalla de autorización con información sobre el uso de datos ficticios y el periodo de tres meses.
- Agregamos las opciones de autorizar o no autorizar. Cuando el cliente no autoriza, la pantalla explica que la evaluación se detiene y que puede continuar con el pago habitual.
- Verificamos el lint, las pruebas de la web y la compilación de producción de esta rama.

## Pendiente antes de cerrar el sprint

- Integrar la API de autorización de la tarea 18 del plan para guardar la decisión.
- Probar el flujo completo con las API de ingreso, solicitud y autorización ya unidas en `desarrollo`.
- Revisar con Jossue los criterios de aceptación y el resultado de la demostración.
- Confirmar que los pull requests estén unidos y que el pipeline termine en verde.

Jossue realizará los pull requests de cierre y creará la etiqueta `v0.1` después de la revisión y de las validaciones pendientes.
