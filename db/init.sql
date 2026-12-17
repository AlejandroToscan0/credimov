-- CrediMov · modelo de datos (issue #8)
-- Sale de CrediMov_DER.sql (PowerDesigner). Son las 11 tablas del DER más lo que se
-- agregó después: verificacion_usuario, autorizacion.enlace_hash y la secuencia del
-- número de solicitud (ver docs/cambios-modelo.md).
-- Lo único que se agrega son valores por defecto (uuid, fechas y banderas) para que
-- la API no tenga que mandar todo en cada insert.
-- Se ejecuta solo la primera vez que se crea el volumen de PostgreSQL.
-- Todos los datos que se cargan aquí o desde la API son ficticios.

/* ===================== Seguridad ===================== */

create table persona (
   id_persona             uuid             not null default gen_random_uuid(),
   identificacion         varchar(13)      not null,
   nombres                varchar(80)      not null,
   apellidos              varchar(80)      not null,
   correo                 varchar(120)     null,
   celular                varchar(15)      null,
   fecha_registro         timestamp        not null default now(),
   constraint pk_persona primary key (id_persona),
   constraint ak_persona_identificacion unique (identificacion),
   constraint ak_persona_correo unique (correo)
);

comment on table persona is 'Datos personales de clientes y empleados, separados de las credenciales.';

create table usuario (
   id_usuario             uuid             not null default gen_random_uuid(),
   id_persona             uuid             not null,
   username               varchar(50)      not null,
   password_hash          varchar(255)     not null,
   estado                 varchar(20)      not null default 'pendiente',
   correo_verificado      boolean          not null default false,
   intentos_fallidos      smallint         not null default 0,
   bloqueado_hasta        timestamp        null,
   fecha_creacion         timestamp        not null default now(),
   constraint pk_usuario primary key (id_usuario),
   constraint ak_usuario_id_persona unique (id_persona),
   constraint ak_usuario_username unique (username)
);

comment on table usuario is 'Cuenta de acceso de un empleado (asesor, responsable de crédito o administrador).';
comment on column usuario.password_hash is 'Hash bcrypt de la contraseña. No se guarda texto plano.';
comment on column usuario.estado is 'Pendiente, activa o deshabilitada.';

create table rol (
   id_rol                 uuid             not null default gen_random_uuid(),
   nombre                 varchar(50)      not null,
   descripcion            varchar(200)     null,
   activo                 boolean          not null default true,
   constraint pk_rol primary key (id_rol),
   constraint ak_rol_nombre unique (nombre)
);

comment on table rol is 'Roles del sistema que determinan los permisos.';

create table usuario_rol (
   id_usuario             uuid             not null,
   id_rol                 uuid             not null,
   fecha_asignacion       timestamp        not null default now(),
   activo                 boolean          not null default true,
   fecha_cambio           timestamp        null,
   constraint pk_usuario_rol primary key (id_usuario, id_rol)
);

comment on table usuario_rol is 'Relación N a M entre usuario y rol; cada rol asignado se puede activar o desactivar.';

create table verificacion_usuario (
   id_verificacion        uuid             not null default gen_random_uuid(),
   id_usuario             uuid             not null,
   codigo_hash            varchar(64)      not null,
   vence_en               timestamp        not null,
   intentos               smallint         not null default 0,
   usado                  boolean          not null default false,
   fecha_creacion         timestamp        not null default now(),
   constraint pk_verificacion_usuario primary key (id_verificacion)
);

comment on table verificacion_usuario is 'Códigos de 6 dígitos que se envían al correo para activar una cuenta.';
comment on column verificacion_usuario.codigo_hash is 'HMAC-SHA-256 del código. El código nunca se guarda.';

create index ix_verificacion_usuario on verificacion_usuario (id_usuario, fecha_creacion desc);

-- R01 tiene cuenta
alter table usuario
   add constraint fk_usuario_id_persona foreign key (id_persona)
      references persona (id_persona)
      on delete restrict on update restrict;

-- R02 recibe
alter table usuario_rol
   add constraint fk_usuario_rol_id_usuario foreign key (id_usuario)
      references usuario (id_usuario)
      on delete restrict on update restrict;

-- R03 se asigna en
alter table usuario_rol
   add constraint fk_usuario_rol_id_rol foreign key (id_rol)
      references rol (id_rol)
      on delete restrict on update restrict;

-- R16 verifica su correo con
alter table verificacion_usuario
   add constraint fk_verificacion_usuario_id_usuario foreign key (id_usuario)
      references usuario (id_usuario)
      on delete restrict on update restrict;

/* ===================== Proceso de crédito ===================== */

-- Número visible de la solicitud (SOL-000001). Con la secuencia no se repite
-- aunque dos asesores registren al mismo tiempo.
create sequence solicitud_numero_seq;

create table solicitud (
   id_solicitud           uuid             not null default gen_random_uuid(),
   numero                 varchar(20)      not null,
   id_cliente             uuid             not null,
   id_asesor              uuid             not null,
   producto               varchar(150)     not null,
   precio                 numeric(10,2)    not null,
   entrada                numeric(10,2)    not null,
   monto_financiar        numeric(10,2)    not null,
   plazo_meses            smallint         not null,
   cuota_pedida           numeric(10,2)    not null,
   estado                 varchar(30)      not null default 'registrada',
   motivo_revision        varchar(200)     null,
   fecha_creacion         timestamp        not null default now(),
   fecha_cierre           timestamp        null,
   constraint pk_solicitud primary key (id_solicitud),
   constraint ak_solicitud_numero unique (numero),
   constraint ckc_solicitud_precio check (precio > 0),
   constraint ckc_solicitud_entrada check (entrada >= 0),
   constraint ckc_solicitud_plazo_meses check (plazo_meses > 0)
);

comment on table solicitud is 'Solicitud de compra a crédito que registra el asesor.';
comment on column solicitud.estado is 'Registrada, pendiente de autorización, autorizada, sin autorización, en revisión, con propuesta, venta a crédito, pago habitual o desistida.';

create table autorizacion (
   id_autorizacion        uuid             not null default gen_random_uuid(),
   id_solicitud           uuid             not null,
   estado                 varchar(20)      not null,
   version_texto          varchar(10)      not null,
   celular                varchar(15)      not null,
   enlace_hash            varchar(64)      not null,
   fecha_envio            timestamp        not null default now(),
   fecha_respuesta        timestamp        null,
   vence_en               timestamp        null,
   fecha_revocacion       timestamp        null,
   constraint pk_autorizacion primary key (id_autorizacion),
   constraint ak_autorizacion_enlace_hash unique (enlace_hash)
);

comment on table autorizacion is 'Autorización que el cliente da desde su celular para una solicitud.';
comment on column autorizacion.vence_en is 'Fin de la vigencia (parámetro vigencia_autorizacion_horas).';
comment on column autorizacion.enlace_hash is 'SHA-256 del enlace del cliente. El enlace completo no se guarda.';

create table acreditacion (
   id_acreditacion        uuid             not null default gen_random_uuid(),
   id_autorizacion        uuid             not null,
   codigo                 varchar(20)      not null,
   cuota_maxima           varchar(255)     null,
   meses_evaluados        smallint         not null,
   firma                  varchar(200)     not null,
   estado                 varchar(20)      not null,
   fecha_emision          timestamp        not null default now(),
   vence_en               timestamp        not null,
   fecha_uso              timestamp        null,
   constraint pk_acreditacion primary key (id_acreditacion),
   constraint ak_acreditacion_id_autorizacion unique (id_autorizacion),
   constraint ak_acreditacion_codigo unique (codigo)
);

comment on table acreditacion is 'Acreditación firmada que emite el servicio de movimientos y que el cliente muestra como QR.';
comment on column acreditacion.cuota_maxima is 'Cuota máxima acreditada, guardada cifrada. Se borra al cerrar o revocar.';

create table propuesta (
   id_propuesta           uuid             not null default gen_random_uuid(),
   id_solicitud           uuid             not null,
   id_responsable         uuid             not null,
   version                smallint         not null,
   tipo                   varchar(20)      not null,
   sugerencia_sistema     varchar(20)      not null,
   monto_financiado       numeric(10,2)    not null,
   cuota                  numeric(10,2)    null,
   plazo_meses            smallint         null,
   diferencia             numeric(10,2)    not null,
   motivo                 varchar(300)     not null,
   decision_cliente       varchar(20)      null,
   fecha_decision         timestamp        null,
   fecha_registro         timestamp        not null default now(),
   constraint pk_propuesta primary key (id_propuesta),
   constraint ak_propuesta_id_solicitud_version unique (id_solicitud, version),
   constraint ckc_propuesta_monto_financiado check (monto_financiado >= 0),
   constraint ckc_propuesta_diferencia check (diferencia >= 0)
);

comment on table propuesta is 'Propuesta de crédito que registra el responsable; cada cambio es una versión nueva.';

create table venta (
   id_venta               uuid             not null default gen_random_uuid(),
   id_solicitud           uuid             not null,
   id_propuesta           uuid             null,
   tipo                   varchar(20)      not null,
   monto_financiado       numeric(10,2)    null,
   diferencia_pagada      numeric(10,2)    not null default 0,
   forma_pago             varchar(20)      null,
   fecha_registro         timestamp        not null default now(),
   constraint pk_venta primary key (id_venta),
   constraint ak_venta_id_solicitud unique (id_solicitud),
   constraint ak_venta_id_propuesta unique (id_propuesta),
   constraint ckc_venta_diferencia_pagada check (diferencia_pagada >= 0)
);

comment on table venta is 'Venta con la que termina la solicitud, a crédito o con pago habitual.';
comment on column venta.id_propuesta is 'Propuesta aceptada; obligatoria si la venta es a crédito (lo valida la API).';

-- R04 es cliente en
alter table solicitud
   add constraint fk_solicitud_id_cliente foreign key (id_cliente)
      references persona (id_persona)
      on delete restrict on update restrict;

-- R05 atiende
alter table solicitud
   add constraint fk_solicitud_id_asesor foreign key (id_asesor)
      references usuario (id_usuario)
      on delete restrict on update restrict;

-- R06 requiere
alter table autorizacion
   add constraint fk_autorizacion_id_solicitud foreign key (id_solicitud)
      references solicitud (id_solicitud)
      on delete restrict on update restrict;

-- R07 genera
alter table acreditacion
   add constraint fk_acreditacion_id_autorizacion foreign key (id_autorizacion)
      references autorizacion (id_autorizacion)
      on delete restrict on update restrict;

-- R08 recibe
alter table propuesta
   add constraint fk_propuesta_id_solicitud foreign key (id_solicitud)
      references solicitud (id_solicitud)
      on delete restrict on update restrict;

-- R09 decide
alter table propuesta
   add constraint fk_propuesta_id_responsable foreign key (id_responsable)
      references usuario (id_usuario)
      on delete restrict on update restrict;

-- R10 termina en
alter table venta
   add constraint fk_venta_id_solicitud foreign key (id_solicitud)
      references solicitud (id_solicitud)
      on delete restrict on update restrict;

-- R11 respalda
alter table venta
   add constraint fk_venta_id_propuesta foreign key (id_propuesta)
      references propuesta (id_propuesta)
      on delete restrict on update restrict;

/* ===================== Control ===================== */

create table bitacora (
   id_bitacora            uuid             not null default gen_random_uuid(),
   id_usuario             uuid             null,
   id_solicitud           uuid             null,
   accion                 varchar(50)      not null,
   resultado              varchar(20)      not null,
   detalle                varchar(300)     null,
   fecha                  timestamp        not null default now(),
   constraint pk_bitacora primary key (id_bitacora)
);

comment on table bitacora is 'Registro de solo inserción de acciones y verificaciones.';
comment on column bitacora.detalle is 'Información adicional, sin datos financieros.';

create table parametro (
   id_parametro           uuid             not null default gen_random_uuid(),
   clave                  varchar(50)      not null,
   valor                  varchar(50)      not null,
   descripcion            varchar(200)     null,
   id_usuario_modifica    uuid             null,
   fecha_actualizacion    timestamp        not null default now(),
   constraint pk_parametro primary key (id_parametro),
   constraint ak_parametro_clave unique (clave)
);

comment on table parametro is 'Valores de negocio configurables. La API los lee de aquí, nunca van quemados en el código.';

-- R13 ejecuta
alter table bitacora
   add constraint fk_bitacora_id_usuario foreign key (id_usuario)
      references usuario (id_usuario)
      on delete restrict on update restrict;

-- R14 se audita en
alter table bitacora
   add constraint fk_bitacora_id_solicitud foreign key (id_solicitud)
      references solicitud (id_solicitud)
      on delete restrict on update restrict;

-- R15 modifica
alter table parametro
   add constraint fk_parametro_id_usuario_modifica foreign key (id_usuario_modifica)
      references usuario (id_usuario)
      on delete restrict on update restrict;

-- La bitácora es de solo inserción: no se puede cambiar ni borrar un registro
create function bitacora_solo_insercion() returns trigger as $$
begin
   raise exception 'La bitácora no se puede modificar ni borrar';
end;
$$ language plpgsql;

create trigger tr_bitacora_solo_insercion
   before update or delete on bitacora
   for each row execute function bitacora_solo_insercion();

/* ===================== Datos iniciales ===================== */

-- Los nombres de los roles son los mismos que usan la API y la web
insert into rol (nombre, descripcion) values
   ('asesor', 'Registra solicitudes, pide la autorización y registra la venta'),
   ('responsableCredito', 'Revisa el resumen financiero y registra la propuesta'),
   ('administrador', 'Administra usuarios, roles y parámetros');

insert into parametro (clave, valor, descripcion) values
   ('porcentaje_cuota_maxima', '40', 'Porcentaje del disponible mensual que puede ir a la cuota (RN-01)'),
   ('meses_requeridos', '3', 'Meses completos de movimientos para evaluar (RN-05)'),
   ('porcentaje_minimo_parcial', '50', 'Parte de la cuota pedida que debe cubrir la máxima para sugerir crédito parcial (RN-03)'),
   ('redondeo_parcial', '50', 'Múltiplo al que se redondea hacia abajo el monto del crédito parcial (RN-03)'),
   ('porcentaje_variacion_maxima', '30', 'Variación de ingresos entre meses que manda el caso a revisión (RN-05)'),
   ('vigencia_autorizacion_horas', '24', 'Horas que dura la autorización del cliente (RN-06)'),
   ('intentos_login', '5', 'Intentos fallidos seguidos antes de bloquear la cuenta'),
   ('minutos_bloqueo', '15', 'Minutos que dura el bloqueo de la cuenta'),
   ('minutos_codigo', '10', 'Minutos que dura el código de verificación del correo'),
   ('intentos_codigo', '5', 'Intentos que admite cada código de verificación');
