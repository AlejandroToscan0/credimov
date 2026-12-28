# Cambios al modelo de datos

Lo que cambió en `db/init.sql` frente al DER que entregamos (`CrediMov_DER.sql`). Falta pasarlo a PowerDesigner.

| Cambio | Para qué |
| --- | --- |
| Tabla `verificacion_usuario` | Códigos de 6 dígitos para activar las cuentas (RF-17). Es la misma del laboratorio 4, con claves y nombres como los del DER. Un `usuario` tiene varias verificaciones. |
| Columna `autorizacion.enlace_hash` | Encontrar la solicitud cuando el cliente abre su enlace (RF-03). Se guarda el SHA-256, así que con la base sola no se puede entrar al enlace. |
| Secuencia `solicitud_numero_seq` | Antes el número salía de contar las solicitudes y dos registros a la vez podían chocar. |
| Parámetros `minutos_codigo` (10) e `intentos_codigo` (5) | Límites del código de verificación. |

También corregimos las descripciones de dos parámetros: `meses_requeridos` y `porcentaje_variacion_maxima` son de la RN-05 en la versión 1.1 del documento. Los valores no cambiaron.

`autorizacion.vence_en` ahora se usa en dos momentos. Mientras el cliente no responde es el límite del enlace, y cuando autoriza pasa a ser el fin de las 24 horas.

## Con la propuesta y la venta

No se agregaron tablas ni columnas, se usaron `propuesta` y `venta` como estaban en el DER. Lo que conviene saber:

- `acreditacion.estado` empieza en `vigente`. Cuando el responsable lee el QR pasa a `usada` y se llena `fecha_uso`.
- `acreditacion.cuota_maxima` se borra cuando el cliente decide, cuando retira la autorización o cuando se cierra la solicitud.
- `bitacora.resultado` solo guarda `permitido` o `rechazado`, como dice el diccionario. Qué pasó va en `accion`.
- El ingreso de cada usuario ahora queda en la bitácora, sea correcto o no. Si el usuario no existe no se guarda lo que se escribió.

## Con el banco ficticio

La base no cambió. Los titulares, saldos y movimientos están en el código del `emisor`, y las sesiones del banco en su memoria.

El cliente ya no responde con el enlace solo: tiene que entrar a su banco, y el enlace se abre ahí. Si la solicitud es de otra cédula se guarda `abrir_enlace` como rechazado en la bitácora.

El documento v1.1 dice que el cliente no tiene cuenta. Sigue sin tenerla en el almacén, pero ahora entra a su banco con cédula y clave. Hay que ponerlo en la siguiente versión del documento.
