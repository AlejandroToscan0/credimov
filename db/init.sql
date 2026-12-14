-- CrediMov · modelo de datos (issue #8)
-- Sale de CrediMov_DER.sql (PowerDesigner). Mismas 11 tablas, columnas y claves.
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
