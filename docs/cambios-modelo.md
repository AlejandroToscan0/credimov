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
