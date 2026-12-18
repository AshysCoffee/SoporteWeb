/* ==========================================================================
   02_tablas.sql  ·  Versión de esquema 2
   Crea todas las tablas, restricciones e índices, y rellena los catálogos
   fijos y los plazos de SLA iniciales.

   Requisitos: haber ejecutado 01_crear_bd.sql.
   Ejecución:
     sqlcmd -S .\SQLEXPRESS -E -C -b -i database\02_tablas.sql

   Todo va en una única transacción: o se crea entero o no se crea nada.
   Si la versión 2 ya está aplicada, el script no hace nada.

   NORMA: este archivo no se vuelve a editar una vez aplicado. Cualquier
   cambio posterior del esquema va en un script nuevo (04_..., 05_...).
   Detalle de cada tabla y de cada decisión: database/README.md
   ========================================================================== */

USE PompomSoporte;
GO

-- Obligatorias para las columnas calculadas indexadas y los índices filtrados.
-- sqlcmd arranca con QUOTED_IDENTIFIER OFF; el paquete mssql de Node ya las activa.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'PompomSoporte'
BEGIN
    RAISERROR(N'No se está usando la base PompomSoporte. Ejecuta antes 01_crear_bd.sql.', 16, 1);
    RETURN;
END

-- Dos IF anidados: SQL Server compila la condición entera aunque la
-- tabla aún no exista, así que no se pueden unir con AND
IF OBJECT_ID(N'dbo.versiones_esquema', N'U') IS NOT NULL
BEGIN
    IF EXISTS (SELECT 1 FROM dbo.versiones_esquema WHERE version = 2)
    BEGIN
        PRINT N'La versión 2 del esquema ya está aplicada: no se hace nada.';
        RETURN;
    END
END

BEGIN TRY
    BEGIN TRANSACTION;

    /* ----------------------------------------------------------------------
       Control de versiones del esquema
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.versiones_esquema (
        version          INT            NOT NULL CONSTRAINT PK_versiones_esquema PRIMARY KEY,
        descripcion      NVARCHAR(200)  NOT NULL,
        fecha_aplicacion DATETIME2(0)   NOT NULL CONSTRAINT DF_versiones_esquema_fecha DEFAULT SYSUTCDATETIME()
    );

    /* ----------------------------------------------------------------------
       CATÁLOGOS
       Los id son fijos (no IDENTITY): el código del servidor puede
       referirse a ellos y valen lo mismo en todos los entornos.
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.roles (
        id            TINYINT       NOT NULL CONSTRAINT PK_roles PRIMARY KEY,
        clave         NVARCHAR(20)  NOT NULL CONSTRAINT UQ_roles_clave UNIQUE,
        nombre        NVARCHAR(40)  NOT NULL,
        pagina_inicio NVARCHAR(60)  NOT NULL
    );

    CREATE TABLE dbo.estados (
        id        TINYINT       NOT NULL CONSTRAINT PK_estados PRIMARY KEY,
        nombre    NVARCHAR(40)  NOT NULL CONSTRAINT UQ_estados_nombre UNIQUE,
        -- Sustituye a ESTADOS_SIN_ASIGNAR, ESTADOS_ACTIVOS y ESTADOS_FINALES
        grupo     NVARCHAR(20)  NOT NULL
            CONSTRAINT CK_estados_grupo CHECK (grupo IN (N'sin_asignar', N'en_curso', N'finalizada')),
        orden     TINYINT       NOT NULL,
        -- Reservado: el reloj del SLA se detendrá en estos estados
        pausa_sla BIT           NOT NULL CONSTRAINT DF_estados_pausa_sla DEFAULT 0
    );

    -- Cambios de estado que un rol puede hacer libremente.
    -- Asignar, escalar, aplazar, cerrar y valorar son acciones con reglas
    -- propias en el servidor y no se describen aquí.
    CREATE TABLE dbo.transiciones_estado (
        rol_id            TINYINT NOT NULL CONSTRAINT FK_transiciones_rol     REFERENCES dbo.roles (id),
        estado_origen_id  TINYINT NOT NULL CONSTRAINT FK_transiciones_origen  REFERENCES dbo.estados (id),
        estado_destino_id TINYINT NOT NULL CONSTRAINT FK_transiciones_destino REFERENCES dbo.estados (id),
        CONSTRAINT PK_transiciones_estado PRIMARY KEY (rol_id, estado_origen_id, estado_destino_id),
        CONSTRAINT CK_transiciones_distintas CHECK (estado_origen_id <> estado_destino_id)
    );

    CREATE TABLE dbo.areas (
        id                TINYINT        NOT NULL CONSTRAINT PK_areas PRIMARY KEY,
        clave             NVARCHAR(20)   NOT NULL CONSTRAINT UQ_areas_clave UNIQUE,
        nombre            NVARCHAR(60)   NOT NULL,
        descripcion       NVARCHAR(300)  NULL,
        -- Áreas que puede elegir una cuenta de cliente
        permitida_cliente BIT            NOT NULL CONSTRAINT DF_areas_permitida_cliente DEFAULT 0,
        -- Área reservada a los avisos de proveedor (no aparece en el portal)
        solo_avisos       BIT            NOT NULL CONSTRAINT DF_areas_solo_avisos DEFAULT 0,
        activa            BIT            NOT NULL CONSTRAINT DF_areas_activa DEFAULT 1
    );

    CREATE TABLE dbo.prioridades (
        id     TINYINT      NOT NULL CONSTRAINT PK_prioridades PRIMARY KEY,
        nombre NVARCHAR(20) NOT NULL CONSTRAINT UQ_prioridades_nombre UNIQUE,
        -- 0 = la más urgente; sirve para ordenar
        peso   TINYINT      NOT NULL
    );

    CREATE TABLE dbo.niveles_soporte (
        id     TINYINT      NOT NULL CONSTRAINT PK_niveles_soporte PRIMARY KEY,
        nombre NVARCHAR(10) NOT NULL CONSTRAINT UQ_niveles_soporte_nombre UNIQUE,
        orden  TINYINT      NOT NULL CONSTRAINT UQ_niveles_soporte_orden UNIQUE
    );

    CREATE TABLE dbo.tipos_equipo (
        id     TINYINT      NOT NULL CONSTRAINT PK_tipos_equipo PRIMARY KEY,
        nombre NVARCHAR(30) NOT NULL CONSTRAINT UQ_tipos_equipo_nombre UNIQUE,
        activo BIT          NOT NULL CONSTRAINT DF_tipos_equipo_activo DEFAULT 1
    );

    CREATE TABLE dbo.estados_equipo (
        id                 TINYINT      NOT NULL CONSTRAINT PK_estados_equipo PRIMARY KEY,
        nombre             NVARCHAR(30) NOT NULL CONSTRAINT UQ_estados_equipo_nombre UNIQUE,
        -- 0 en «Retirado»: el equipo no puede tener usuario ni recibir incidencias nuevas
        permite_asignacion BIT          NOT NULL
    );

    -- De quién es el equipo. Permite inventariar también móviles personales
    -- y equipos de clientes, para que todo equipo con incidencias tenga ficha.
    CREATE TABLE dbo.propiedades_equipo (
        id     TINYINT      NOT NULL CONSTRAINT PK_propiedades_equipo PRIMARY KEY,
        nombre NVARCHAR(30) NOT NULL CONSTRAINT UQ_propiedades_equipo_nombre UNIQUE
    );

    -- Las sedes no son fijas: las da de alta la administración
    CREATE TABLE dbo.sedes (
        id     SMALLINT     NOT NULL IDENTITY(1, 1) CONSTRAINT PK_sedes PRIMARY KEY,
        nombre NVARCHAR(60) NOT NULL CONSTRAINT UQ_sedes_nombre UNIQUE,
        activa BIT          NOT NULL CONSTRAINT DF_sedes_activa DEFAULT 1
    );

    /* ----------------------------------------------------------------------
       USUARIOS Y PERFIL DE TÉCNICO
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.usuarios (
        id                    INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_usuarios PRIMARY KEY,
        nombre_completo       NVARCHAR(100)  NOT NULL,
        email_empresa         NVARCHAR(254)  NOT NULL CONSTRAINT UQ_usuarios_email UNIQUE,
        telefono_empresa      NVARCHAR(20)   NOT NULL,
        empresa               NVARCHAR(100)  NOT NULL,
        sede_id               SMALLINT       NOT NULL CONSTRAINT FK_usuarios_sede REFERENCES dbo.sedes (id),
        seccion               NVARCHAR(100)  NOT NULL,
        puesto                NVARCHAR(100)  NULL,
        rol_id                TINYINT        NOT NULL CONSTRAINT FK_usuarios_rol REFERENCES dbo.roles (id),
        activo                BIT            NOT NULL CONSTRAINT DF_usuarios_activo DEFAULT 1,
        -- Formato: scrypt$N$r$p$sal_base64$hash_base64 (nunca la contraseña en claro)
        password_hash         NVARCHAR(255)  NOT NULL,
        debe_cambiar_password BIT            NOT NULL CONSTRAINT DF_usuarios_debe_cambiar DEFAULT 1,
        fecha_creacion        DATETIME2(3)   NOT NULL CONSTRAINT DF_usuarios_fecha_creacion DEFAULT SYSUTCDATETIME(),
        fecha_actualizacion   DATETIME2(3)   NOT NULL CONSTRAINT DF_usuarios_fecha_actualizacion DEFAULT SYSUTCDATETIME(),
        ultimo_acceso         DATETIME2(3)   NULL,
        CONSTRAINT CK_usuarios_email CHECK (email_empresa LIKE N'%_@_%._%'),
        CONSTRAINT CK_usuarios_nombre CHECK (LEN(nombre_completo) > 0)
    );
    CREATE INDEX IX_usuarios_rol ON dbo.usuarios (rol_id, activo);

    -- Una fila por técnico. Que el usuario tenga rol técnico lo comprueba el servidor.
    CREATE TABLE dbo.perfiles_tecnico (
        usuario_id       INT           NOT NULL CONSTRAINT PK_perfiles_tecnico PRIMARY KEY
                                       CONSTRAINT FK_perfiles_tecnico_usuario REFERENCES dbo.usuarios (id),
        nivel_soporte_id TINYINT       NOT NULL CONSTRAINT FK_perfiles_tecnico_nivel REFERENCES dbo.niveles_soporte (id),
        max_tickets      TINYINT       NOT NULL CONSTRAINT DF_perfiles_tecnico_max DEFAULT 5
                                       CONSTRAINT CK_perfiles_tecnico_max CHECK (max_tickets BETWEEN 1 AND 20),
        horario          NVARCHAR(100) NULL,
        disponible       BIT           NOT NULL CONSTRAINT DF_perfiles_tecnico_disponible DEFAULT 1
    );

    CREATE TABLE dbo.tecnico_especialidades (
        usuario_id INT     NOT NULL CONSTRAINT FK_tecnico_especialidades_tecnico REFERENCES dbo.perfiles_tecnico (usuario_id),
        area_id    TINYINT NOT NULL CONSTRAINT FK_tecnico_especialidades_area REFERENCES dbo.areas (id),
        CONSTRAINT PK_tecnico_especialidades PRIMARY KEY (usuario_id, area_id)
    );

    CREATE TABLE dbo.tecnico_certificaciones (
        id         INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_tecnico_certificaciones PRIMARY KEY,
        usuario_id INT           NOT NULL CONSTRAINT FK_tecnico_certificaciones_tecnico REFERENCES dbo.perfiles_tecnico (usuario_id),
        nombre     NVARCHAR(100) NOT NULL,
        CONSTRAINT UQ_tecnico_certificaciones UNIQUE (usuario_id, nombre)
    );

    /* ----------------------------------------------------------------------
       INVENTARIO DE EQUIPOS
       Fuente única de «qué equipo tiene cada usuario» (equipos.usuario_id).
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.equipos (
        id                INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_equipos PRIMARY KEY,
        codigo            NVARCHAR(20)   NOT NULL CONSTRAINT UQ_equipos_codigo UNIQUE,
        tipo_equipo_id    TINYINT        NOT NULL CONSTRAINT FK_equipos_tipo REFERENCES dbo.tipos_equipo (id),
        propiedad_id      TINYINT        NOT NULL CONSTRAINT DF_equipos_propiedad DEFAULT 1
                                         CONSTRAINT FK_equipos_propiedad REFERENCES dbo.propiedades_equipo (id),
        marca             NVARCHAR(60)   NOT NULL,
        modelo            NVARCHAR(80)   NOT NULL,
        numero_serie      NVARCHAR(60)   NULL,
        sistema_operativo NVARCHAR(60)   NULL,
        procesador        NVARCHAR(80)   NULL,
        ram_gb            SMALLINT       NULL CONSTRAINT CK_equipos_ram CHECK (ram_gb BETWEEN 1 AND 4096),
        almacenamiento    NVARCHAR(60)   NULL,
        -- 45 caracteres: cabe una IPv6 aunque hoy solo se validen IPv4
        direccion_ip      VARCHAR(45)    NULL,
        usuario_id        INT            NULL CONSTRAINT FK_equipos_usuario REFERENCES dbo.usuarios (id),
        sede_id           SMALLINT       NULL CONSTRAINT FK_equipos_sede REFERENCES dbo.sedes (id),
        estado_equipo_id  TINYINT        NOT NULL CONSTRAINT FK_equipos_estado REFERENCES dbo.estados_equipo (id),
        fecha_adquisicion DATE           NULL,
        notas             NVARCHAR(500)  NULL,
        fecha_creacion      DATETIME2(3) NOT NULL CONSTRAINT DF_equipos_fecha_creacion DEFAULT SYSUTCDATETIME(),
        fecha_actualizacion DATETIME2(3) NOT NULL CONSTRAINT DF_equipos_fecha_actualizacion DEFAULT SYSUTCDATETIME(),
        -- Mayúsculas, números y guiones; de 2 a 20 caracteres
        CONSTRAINT CK_equipos_codigo CHECK (
            LEN(codigo) >= 2
            AND codigo COLLATE Latin1_General_BIN2 NOT LIKE N'%[^A-Z0-9-]%'
            AND LEFT(codigo, 1) <> N'-'
        )
    );
    CREATE INDEX IX_equipos_usuario ON dbo.equipos (usuario_id);

    /* ----------------------------------------------------------------------
       SLA: plazos por prioridad con fecha de vigencia.
       Cambiar los plazos inserta filas nuevas; las incidencias ya creadas
       conservan sus fechas límite.
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.sla (
        id               INT          NOT NULL IDENTITY(1, 1) CONSTRAINT PK_sla PRIMARY KEY,
        prioridad_id     TINYINT      NOT NULL CONSTRAINT FK_sla_prioridad REFERENCES dbo.prioridades (id),
        horas_asignacion SMALLINT     NOT NULL,
        horas_resolucion SMALLINT     NOT NULL,
        vigente_desde    DATETIME2(3) NOT NULL CONSTRAINT DF_sla_vigente_desde DEFAULT SYSUTCDATETIME(),
        creado_por       INT          NULL CONSTRAINT FK_sla_creado_por REFERENCES dbo.usuarios (id),
        CONSTRAINT UQ_sla_prioridad_vigencia UNIQUE (prioridad_id, vigente_desde),
        CONSTRAINT CK_sla_horas CHECK (
            horas_asignacion >= 1 AND horas_resolucion <= 720 AND horas_asignacion < horas_resolucion
        )
    );

    /* ----------------------------------------------------------------------
       INCIDENCIAS Y AVISOS DE PROVEEDOR
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.incidencias (
        id                  INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_incidencias PRIMARY KEY,
        -- POM-0001 ... POM-9999, POM-10000 ... Lo calcula la base a partir del id
        codigo AS CAST(N'POM-' + CASE WHEN id < 10000
                                      THEN RIGHT(N'000' + CAST(id AS NVARCHAR(10)), 4)
                                      ELSE CAST(id AS NVARCHAR(10)) END AS NVARCHAR(16)) PERSISTED,
        tipo                NVARCHAR(20)   NOT NULL CONSTRAINT DF_incidencias_tipo DEFAULT N'incidencia',
        -- Solicitante: sale siempre de la sesión del servidor. NULL en avisos de proveedor
        usuario_id          INT            NULL CONSTRAINT FK_incidencias_usuario REFERENCES dbo.usuarios (id),
        area_id             TINYINT        NOT NULL CONSTRAINT FK_incidencias_area REFERENCES dbo.areas (id),
        prioridad_id        TINYINT        NOT NULL CONSTRAINT FK_incidencias_prioridad REFERENCES dbo.prioridades (id),
        estado_id           TINYINT        NOT NULL CONSTRAINT DF_incidencias_estado DEFAULT 1
                                           CONSTRAINT FK_incidencias_estado REFERENCES dbo.estados (id),
        nivel_soporte_id    TINYINT        NOT NULL CONSTRAINT DF_incidencias_nivel DEFAULT 1
                                           CONSTRAINT FK_incidencias_nivel REFERENCES dbo.niveles_soporte (id),
        tecnico_asignado_id INT            NULL CONSTRAINT FK_incidencias_tecnico REFERENCES dbo.usuarios (id),
        -- Solo equipos del inventario. NULL si la incidencia no afecta a un equipo
        equipo_id           INT            NULL CONSTRAINT FK_incidencias_equipo REFERENCES dbo.equipos (id),
        titulo              NVARCHAR(150)  NOT NULL,
        descripcion         NVARCHAR(4000) NOT NULL,
        diagnostico         NVARCHAR(1500) NULL,
        -- Visible para el solicitante
        respuesta_soporte   NVARCHAR(1500) NULL,
        -- Nunca se envía al solicitante
        notas_internas      NVARCHAR(1500) NULL,
        -- Avisos de proveedor
        proveedor_nombre    NVARCHAR(100)  NULL,
        proveedor_contacto  NVARCHAR(150)  NULL,
        origen              NVARCHAR(10)   NOT NULL CONSTRAINT DF_incidencias_origen DEFAULT N'manual',
        referencia_correo   NVARCHAR(255)  NULL,
        pendiente_revision  BIT            NOT NULL CONSTRAINT DF_incidencias_pendiente_revision DEFAULT 0,
        -- SLA: se fijan al crear y se recalculan si cambia la prioridad
        fecha_limite_asignacion DATETIME2(3) NULL,
        fecha_limite_resolucion DATETIME2(3) NULL,
        -- Valoración del solicitante (cierra la incidencia)
        valoracion_puntuacion TINYINT       NULL,
        valoracion_comentario NVARCHAR(500) NULL,
        valoracion_fecha      DATETIME2(3)  NULL,
        fecha_creacion      DATETIME2(3)   NOT NULL CONSTRAINT DF_incidencias_fecha_creacion DEFAULT SYSUTCDATETIME(),
        fecha_actualizacion DATETIME2(3)   NOT NULL CONSTRAINT DF_incidencias_fecha_actualizacion DEFAULT SYSUTCDATETIME(),
        fecha_resolucion    DATETIME2(3)   NULL,

        CONSTRAINT CK_incidencias_tipo CHECK (tipo IN (N'incidencia', N'aviso_proveedor')),
        -- Una incidencia tiene solicitante; un aviso tiene proveedor y no tiene solicitante
        CONSTRAINT CK_incidencias_solicitante CHECK (
            (tipo = N'incidencia' AND usuario_id IS NOT NULL AND proveedor_nombre IS NULL)
            OR (tipo = N'aviso_proveedor' AND usuario_id IS NULL AND proveedor_nombre IS NOT NULL)
        ),
        CONSTRAINT CK_incidencias_origen CHECK (origen IN (N'manual', N'correo')),
        CONSTRAINT CK_incidencias_origen_correo CHECK (origen = N'manual' OR referencia_correo IS NOT NULL),
        CONSTRAINT CK_incidencias_titulo CHECK (LEN(titulo) > 0),
        CONSTRAINT CK_incidencias_valoracion CHECK (
            (valoracion_puntuacion IS NULL AND valoracion_comentario IS NULL AND valoracion_fecha IS NULL)
            OR (valoracion_puntuacion BETWEEN 1 AND 5 AND valoracion_fecha IS NOT NULL)
        ),
        CONSTRAINT CK_incidencias_limites_sla CHECK (
            fecha_limite_asignacion IS NULL OR fecha_limite_resolucion IS NULL
            OR fecha_limite_asignacion <= fecha_limite_resolucion
        )
    );
    CREATE UNIQUE INDEX UX_incidencias_codigo ON dbo.incidencias (codigo);
    -- Evita registrar dos veces el mismo correo de proveedor
    CREATE UNIQUE INDEX UX_incidencias_referencia_correo ON dbo.incidencias (referencia_correo)
        WHERE referencia_correo IS NOT NULL;
    CREATE INDEX IX_incidencias_estado ON dbo.incidencias (estado_id, prioridad_id);
    CREATE INDEX IX_incidencias_tecnico ON dbo.incidencias (tecnico_asignado_id, estado_id);
    CREATE INDEX IX_incidencias_usuario ON dbo.incidencias (usuario_id, fecha_creacion);
    CREATE INDEX IX_incidencias_equipo ON dbo.incidencias (equipo_id);
    CREATE INDEX IX_incidencias_fecha_creacion ON dbo.incidencias (fecha_creacion);

    CREATE TABLE dbo.comentarios (
        id            INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_comentarios PRIMARY KEY,
        incidencia_id INT            NOT NULL CONSTRAINT FK_comentarios_incidencia REFERENCES dbo.incidencias (id),
        autor_id      INT            NOT NULL CONSTRAINT FK_comentarios_autor REFERENCES dbo.usuarios (id),
        -- publico: lo ve el solicitante; interno: solo el equipo de soporte
        tipo          NVARCHAR(10)   NOT NULL,
        texto         NVARCHAR(1000) NOT NULL,
        fecha         DATETIME2(3)   NOT NULL CONSTRAINT DF_comentarios_fecha DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_comentarios_tipo CHECK (tipo IN (N'publico', N'interno')),
        CONSTRAINT CK_comentarios_texto CHECK (LEN(texto) > 0)
    );
    CREATE INDEX IX_comentarios_incidencia ON dbo.comentarios (incidencia_id, fecha);

    CREATE TABLE dbo.historial_incidencias (
        id                  INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_historial_incidencias PRIMARY KEY,
        incidencia_id       INT            NOT NULL CONSTRAINT FK_historial_incidencia REFERENCES dbo.incidencias (id),
        fecha               DATETIME2(3)   NOT NULL CONSTRAINT DF_historial_fecha DEFAULT SYSUTCDATETIME(),
        -- NULL = acción automática del sistema
        actor_id            INT            NULL CONSTRAINT FK_historial_actor REFERENCES dbo.usuarios (id),
        -- creacion, asignacion, reasignacion, estado, escalado, prioridad,
        -- edicion, comentario, valoracion (ver database/README.md)
        tipo                NVARCHAR(30)   NOT NULL,
        detalle             NVARCHAR(1000) NOT NULL,
        -- Texto legible del antes y el después («Asignada», «N2», «Diego Salinas»)
        valor_anterior      NVARCHAR(100)  NULL,
        valor_nuevo         NVARCHAR(100)  NULL,
        -- En asignaciones, escalados y reasignaciones: quién exactamente
        tecnico_anterior_id INT            NULL CONSTRAINT FK_historial_tecnico_anterior REFERENCES dbo.usuarios (id),
        tecnico_nuevo_id    INT            NULL CONSTRAINT FK_historial_tecnico_nuevo REFERENCES dbo.usuarios (id)
    );
    CREATE INDEX IX_historial_incidencia ON dbo.historial_incidencias (incidencia_id, fecha, id);

    /* ----------------------------------------------------------------------
       SESIONES (se guarda el hash del token, nunca el token)
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.sesiones (
        token_hash       BINARY(32)   NOT NULL CONSTRAINT PK_sesiones PRIMARY KEY,
        usuario_id       INT          NOT NULL CONSTRAINT FK_sesiones_usuario REFERENCES dbo.usuarios (id),
        fecha_creacion   DATETIME2(0) NOT NULL CONSTRAINT DF_sesiones_fecha_creacion DEFAULT SYSUTCDATETIME(),
        ultima_actividad DATETIME2(0) NOT NULL CONSTRAINT DF_sesiones_ultima_actividad DEFAULT SYSUTCDATETIME(),
        fecha_expiracion DATETIME2(0) NOT NULL,
        fecha_revocacion DATETIME2(0) NULL
    );
    CREATE INDEX IX_sesiones_usuario ON dbo.sesiones (usuario_id);

    /* ----------------------------------------------------------------------
       DATOS FIJOS DE LOS CATÁLOGOS
       ---------------------------------------------------------------------- */
    INSERT INTO dbo.roles (id, clave, nombre, pagina_inicio) VALUES
        (1, N'admin',       N'Administrador', N'admin.html'),
        (2, N'responsable', N'Responsable',   N'responsable.html'),
        (3, N'tecnico',     N'Técnico',       N'tecnico.html'),
        (4, N'empleado',    N'Empleado',      N'index.html'),
        (5, N'cliente',     N'Cliente',       N'index.html');

    INSERT INTO dbo.estados (id, nombre, grupo, orden, pausa_sla) VALUES
        (1, N'Nueva',                   N'sin_asignar', 1, 0),
        (2, N'Pendiente de asignación', N'sin_asignar', 2, 0),
        (3, N'Asignada',                N'en_curso',    3, 0),
        (4, N'En proceso',              N'en_curso',    4, 0),
        (5, N'Pendiente del usuario',   N'en_curso',    5, 1),
        (6, N'Escalada',                N'sin_asignar', 6, 0),
        (7, N'Resuelta',                N'finalizada',  7, 0),
        (8, N'Cerrada',                 N'finalizada',  8, 0);

    -- Las mismas que TRANSICIONES_TECNICO en datos.js
    INSERT INTO dbo.transiciones_estado (rol_id, estado_origen_id, estado_destino_id) VALUES
        (3, 3, 4),   -- Asignada → En proceso
        (3, 4, 5),   -- En proceso → Pendiente del usuario
        (3, 4, 7),   -- En proceso → Resuelta
        (3, 5, 4),   -- Pendiente del usuario → En proceso
        (3, 5, 7);   -- Pendiente del usuario → Resuelta

    INSERT INTO dbo.areas (id, clave, nombre, descripcion, permitida_cliente, solo_avisos) VALUES
        (1, N'hardware',    N'Hardware y equipamiento',
            N'Ordenadores, monitores, impresoras, teclados, móviles y otros dispositivos físicos.', 0, 0),
        (2, N'software',    N'Software y aplicaciones',
            N'Programas y aplicaciones que fallan, van lentos, no abren o necesitan instalación o actualización.', 1, 0),
        (3, N'redes',       N'Redes y conectividad',
            N'Wi-Fi, internet, VPN, acceso a carpetas compartidas o cortes de conexión.', 0, 0),
        (4, N'cuentas',     N'Cuentas y permisos',
            N'Contraseñas, bloqueos de cuenta, altas y bajas, y permisos de acceso a sistemas.', 1, 0),
        (5, N'proveedores', N'Avisos de proveedores',
            N'Avisos de servicios externos: caídas, mantenimientos y cambios de los proveedores.', 0, 1);

    INSERT INTO dbo.prioridades (id, nombre, peso) VALUES
        (1, N'Alta', 0), (2, N'Media', 1), (3, N'Baja', 2);

    INSERT INTO dbo.niveles_soporte (id, nombre, orden) VALUES
        (1, N'N1', 1), (2, N'N2', 2), (3, N'N3', 3);

    INSERT INTO dbo.tipos_equipo (id, nombre) VALUES
        (1, N'Sobremesa'), (2, N'Portátil'), (3, N'Monitor'), (4, N'Impresora'),
        (5, N'Servidor'),  (6, N'Red'),      (7, N'Periférico'), (8, N'Móvil');

    INSERT INTO dbo.estados_equipo (id, nombre, permite_asignacion) VALUES
        (1, N'En uso', 1), (2, N'En almacén', 1), (3, N'En reparación', 1), (4, N'Retirado', 0);

    INSERT INTO dbo.propiedades_equipo (id, nombre) VALUES
        (1, N'Empresa'), (2, N'Personal'), (3, N'Cliente');

    -- Plazos iniciales (los mismos que SLA_POR_DEFECTO en datos.js).
    -- Vigentes «desde siempre» para que cubran cualquier incidencia previa.
    INSERT INTO dbo.sla (prioridad_id, horas_asignacion, horas_resolucion, vigente_desde) VALUES
        (1,  2,  24, '2000-01-01T00:00:00'),
        (2,  8,  72, '2000-01-01T00:00:00'),
        (3, 24, 120, '2000-01-01T00:00:00');

    INSERT INTO dbo.versiones_esquema (version, descripcion) VALUES
        (1, N'Base de datos creada (01_crear_bd.sql)'),
        (2, N'Tablas, catálogos y SLA inicial (02_tablas.sql)');

    COMMIT TRANSACTION;
    PRINT N'Esquema versión 2 creado correctamente.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO
