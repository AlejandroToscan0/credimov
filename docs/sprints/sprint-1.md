# Sprint Review 1

Estado: borrador preparado el 14 de diciembre de 2026. La revisión con Jossue todavía está pendiente.

## Objetivo revisado

Buscamos cubrir el ingreso según el rol, el registro de una solicitud de crédito y la decisión del cliente sobre la revisión de sus movimientos.

## Resultado observado

- Preparamos la pantalla de ingreso, el menú por rol y el aviso de cuenta bloqueada.
- Preparamos el formulario de solicitud con cálculo sin intereses y validación de campos.
- Preparamos la pantalla de autorización con información sobre el uso de datos ficticios y el periodo de tres meses.
- Agregamos las opciones de autorizar o no autorizar. Cuando el cliente no autoriza, la pantalla explica que la evaluación se detiene y que puede continuar con el pago habitual.
- Ejecutamos lint, 19 pruebas de la web y el build de producción en esta rama.

## Pendiente antes de cerrar el sprint

- Integrar en esta rama el envío de la solicitud y el paso de `solicitudParaAutorizar` que se completaron en la rama del issue #17.
- Integrar la API del issue #18. Hasta entonces la decisión de autorización es solo presentacional y no se guarda.
- Probar el flujo completo con las API de ingreso, solicitud y autorización ya unidas en `desarrollo`.
- Revisar con Jossue los criterios de aceptación y el resultado de la demostración.
- Confirmar que los pull requests estén unidos y que el pipeline termine en verde.

No damos por cerrada la Sprint 1 ni afirmamos que exista la etiqueta `v0.1`. Jossue realizará los pull requests de cierre y creará la etiqueta después de la revisión y de las validaciones pendientes.
