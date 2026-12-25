/* ==========================================================================
   04_operativa.sql  ·  Versión de esquema 4
   Tablas de la operativa diaria del soporte:
     1. Plantillas de problemas frecuentes (formulario guiado del portal)
        y registro de autoservicio («Esto lo ha resuelto»)
     2. Confirmación y reapertura por el solicitante, cierre automático
     3. Escalados con ficha de traspaso y lista de comprobación del técnico
     4. Incidencias graves (problemas que afectan a muchos a la vez)
     5. Base de conocimiento
     6. Altas y bajas de empleados (listas de tareas)

   Requisitos: versión 2 del esquema (02_tablas.sql). No depende de los
   datos de demostración (versión 3), así que vale también en producción.
   Ejecución:
     sqlcmd -S .\SQLEXPRESS -E -C -b -i database\04_operativa.sql

   Solo añade tablas y columnas (nulas o con valor por defecto): no borra
   ni cambia nada de lo que ya existe. Una única transacción.
   Detalle de cada tabla: database/README.md, apartado 12.
   ========================================================================== */

USE PompomSoporte;
GO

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

IF OBJECT_ID(N'dbo.versiones_esquema', N'U') IS NULL
BEGIN
    RAISERROR(N'Falta la versión 2 del esquema. Ejecuta antes 02_tablas.sql.', 16, 1);
    RETURN;
END

IF NOT EXISTS (SELECT 1 FROM dbo.versiones_esquema WHERE version = 2)
BEGIN
    RAISERROR(N'Falta la versión 2 del esquema. Ejecuta antes 02_tablas.sql.', 16, 1);
    RETURN;
END

IF EXISTS (SELECT 1 FROM dbo.versiones_esquema WHERE version = 4)
BEGIN
    PRINT N'La versión 4 del esquema ya está aplicada: no se hace nada.';
    RETURN;
END

BEGIN TRY
    BEGIN TRANSACTION;

    /* ----------------------------------------------------------------------
       1. PLANTILLAS DE PROBLEMAS FRECUENTES
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.plantillas (
        id                  SMALLINT      NOT NULL IDENTITY(1, 1) CONSTRAINT PK_plantillas PRIMARY KEY,
        titulo              NVARCHAR(80)  NOT NULL CONSTRAINT UQ_plantillas_titulo UNIQUE,
        resumen             NVARCHAR(160) NULL,
        area_id             TINYINT       NOT NULL CONSTRAINT FK_plantillas_area REFERENCES dbo.areas (id),
        prioridad_id        TINYINT       NOT NULL CONSTRAINT FK_plantillas_prioridad REFERENCES dbo.prioridades (id),
        -- 1 = los clientes no la ven aunque sea de un área permitida
        solo_empleados      BIT           NOT NULL CONSTRAINT DF_plantillas_solo_empleados DEFAULT 0,
        activa              BIT           NOT NULL CONSTRAINT DF_plantillas_activa DEFAULT 1,
        fecha_creacion      DATETIME2(3)  NOT NULL CONSTRAINT DF_plantillas_fecha_creacion DEFAULT SYSUTCDATETIME(),
        fecha_actualizacion DATETIME2(3)  NOT NULL CONSTRAINT DF_plantillas_fecha_actualizacion DEFAULT SYSUTCDATETIME(),
        actualizado_por     INT           NULL CONSTRAINT FK_plantillas_actualizado_por REFERENCES dbo.usuarios (id),
        CONSTRAINT CK_plantillas_titulo CHECK (LEN(titulo) >= 4)
    );

    -- Preguntas que se hacen al solicitante (máximo 8 por plantilla, lo controla el servidor)
    CREATE TABLE dbo.plantilla_preguntas (
        id           INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_plantilla_preguntas PRIMARY KEY,
        plantilla_id SMALLINT      NOT NULL CONSTRAINT FK_plantilla_preguntas_plantilla REFERENCES dbo.plantillas (id),
        orden        TINYINT       NOT NULL,
        etiqueta     NVARCHAR(120) NOT NULL,
        obligatoria  BIT           NOT NULL CONSTRAINT DF_plantilla_preguntas_obligatoria DEFAULT 0,
        -- Opciones de respuesta como lista JSON: ["No sale nada","Atasco"]. NULL = texto libre
        opciones     NVARCHAR(600) NULL,
        CONSTRAINT UQ_plantilla_preguntas_orden UNIQUE (plantilla_id, orden),
        CONSTRAINT CK_plantilla_preguntas_opciones CHECK (opciones IS NULL OR ISJSON(opciones) = 1)
    );

    -- Pasos: «usuario» = pruébalo antes de enviar; «diagnostico» = comprobaciones del técnico
    CREATE TABLE dbo.plantilla_pasos (
        id           INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_plantilla_pasos PRIMARY KEY,
        plantilla_id SMALLINT      NOT NULL CONSTRAINT FK_plantilla_pasos_plantilla REFERENCES dbo.plantillas (id),
        tipo         NVARCHAR(12)  NOT NULL,
        orden        TINYINT       NOT NULL,
        texto        NVARCHAR(300) NOT NULL,
        CONSTRAINT UQ_plantilla_pasos_orden UNIQUE (plantilla_id, tipo, orden),
        CONSTRAINT CK_plantilla_pasos_tipo CHECK (tipo IN (N'usuario', N'diagnostico'))
    );

    /* ----------------------------------------------------------------------
       5. BASE DE CONOCIMIENTO (antes que autoservicio, que la referencia)
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.articulos (
        id                   INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_articulos PRIMARY KEY,
        -- KB-001 ... KB-999, KB-1000 ...
        codigo AS CAST(N'KB-' + CASE WHEN id < 1000
                                     THEN RIGHT(N'00' + CAST(id AS NVARCHAR(10)), 3)
                                     ELSE CAST(id AS NVARCHAR(10)) END AS NVARCHAR(16)) PERSISTED,
        titulo               NVARCHAR(120)  NOT NULL,
        area_id              TINYINT        NOT NULL CONSTRAINT FK_articulos_area REFERENCES dbo.areas (id),
        plantilla_id         SMALLINT       NULL CONSTRAINT FK_articulos_plantilla REFERENCES dbo.plantillas (id),
        sintoma              NVARCHAR(1500) NOT NULL,
        causa                NVARCHAR(1500) NULL,
        solucion             NVARCHAR(3000) NOT NULL,
        solucion_temporal    NVARCHAR(800)  NULL,
        -- 1 = se ofrece en el portal antes de abrir una incidencia
        visible_solicitantes BIT            NOT NULL CONSTRAINT DF_articulos_visible DEFAULT 0,
        -- Incidencia resuelta de la que nació el artículo
        incidencia_origen_id INT            NULL CONSTRAINT FK_articulos_incidencia REFERENCES dbo.incidencias (id),
        autor_id             INT            NOT NULL CONSTRAINT FK_articulos_autor REFERENCES dbo.usuarios (id),
        fecha_creacion       DATETIME2(3)   NOT NULL CONSTRAINT DF_articulos_fecha_creacion DEFAULT SYSUTCDATETIME(),
        fecha_actualizacion  DATETIME2(3)   NOT NULL CONSTRAINT DF_articulos_fecha_actualizacion DEFAULT SYSUTCDATETIME(),
        -- Pasada esta fecha se marca «por revisar» (90 días tras cada revisión)
        fecha_revision       DATE           NOT NULL,
        revisado_por         INT            NULL CONSTRAINT FK_articulos_revisado_por REFERENCES dbo.usuarios (id),
        consultas            INT            NOT NULL CONSTRAINT DF_articulos_consultas DEFAULT 0,
        util                 INT            NOT NULL CONSTRAINT DF_articulos_util DEFAULT 0,
        -- 0 = archivado: no se ofrece, pero se conserva
        activo               BIT            NOT NULL CONSTRAINT DF_articulos_activo DEFAULT 1,
        CONSTRAINT CK_articulos_titulo CHECK (LEN(titulo) >= 6),
        CONSTRAINT CK_articulos_contadores CHECK (consultas >= 0 AND util >= 0)
    );
    CREATE UNIQUE INDEX UX_articulos_codigo ON dbo.articulos (codigo);
    CREATE INDEX IX_articulos_area ON dbo.articulos (area_id, activo);
    CREATE INDEX IX_articulos_plantilla ON dbo.articulos (plantilla_id) WHERE plantilla_id IS NOT NULL;
    CREATE INDEX IX_articulos_revision ON dbo.articulos (fecha_revision) WHERE activo = 1;

    -- Problemas que se resolvieron sin llegar a ser incidencia
    CREATE TABLE dbo.autoservicio (
        id           INT          NOT NULL IDENTITY(1, 1) CONSTRAINT PK_autoservicio PRIMARY KEY,
        plantilla_id SMALLINT     NULL CONSTRAINT FK_autoservicio_plantilla REFERENCES dbo.plantillas (id),
        articulo_id  INT          NULL CONSTRAINT FK_autoservicio_articulo REFERENCES dbo.articulos (id),
        usuario_id   INT          NOT NULL CONSTRAINT FK_autoservicio_usuario REFERENCES dbo.usuarios (id),
        fecha        DATETIME2(3) NOT NULL CONSTRAINT DF_autoservicio_fecha DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_autoservicio_plantilla ON dbo.autoservicio (plantilla_id, fecha);

    /* ----------------------------------------------------------------------
       2 y 3. COLUMNAS NUEVAS DE INCIDENCIAS Y TABLAS LIGADAS
       Columnas NOT NULL con valor por defecto: las filas existentes quedan
       con 0, que es lo correcto (nunca reabiertas, nunca confirmadas).
       ---------------------------------------------------------------------- */
    ALTER TABLE dbo.incidencias ADD
        plantilla_id           SMALLINT NULL CONSTRAINT FK_incidencias_plantilla REFERENCES dbo.plantillas (id),
        -- Veces que el solicitante dijo «No, sigue pasando»
        reaperturas            SMALLINT NOT NULL CONSTRAINT DF_incidencias_reaperturas DEFAULT 0,
        -- Cerrada porque el solicitante confirmó la solución
        confirmada_por_usuario BIT      NOT NULL CONSTRAINT DF_incidencias_confirmada DEFAULT 0,
        -- Cerrada por el sistema tras 5 días resuelta sin respuesta
        cierre_automatico      BIT      NOT NULL CONSTRAINT DF_incidencias_cierre_automatico DEFAULT 0;

    -- Respuestas a las preguntas de la plantilla. Se copia el texto de la
    -- pregunta: si la plantilla cambia, la incidencia conserva lo que se preguntó.
    CREATE TABLE dbo.incidencia_respuestas (
        id            INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_incidencia_respuestas PRIMARY KEY,
        incidencia_id INT           NOT NULL CONSTRAINT FK_incidencia_respuestas_incidencia REFERENCES dbo.incidencias (id),
        orden         TINYINT       NOT NULL,
        pregunta      NVARCHAR(120) NOT NULL,
        respuesta     NVARCHAR(500) NOT NULL,
        CONSTRAINT UQ_incidencia_respuestas_orden UNIQUE (incidencia_id, orden)
    );

    -- Comprobaciones de la plantilla que el técnico ha marcado como hechas
    CREATE TABLE dbo.incidencia_pasos_hechos (
        id            INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_incidencia_pasos_hechos PRIMARY KEY,
        incidencia_id INT           NOT NULL CONSTRAINT FK_pasos_hechos_incidencia REFERENCES dbo.incidencias (id),
        paso          NVARCHAR(300) NOT NULL,
        marcado_por   INT           NOT NULL CONSTRAINT FK_pasos_hechos_usuario REFERENCES dbo.usuarios (id),
        fecha         DATETIME2(3)  NOT NULL CONSTRAINT DF_pasos_hechos_fecha DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_incidencia_pasos_hechos UNIQUE (incidencia_id, paso)
    );

    -- Ficha de traspaso obligatoria en cada escalado. Si el nivel superior
    -- lo devuelve, se rellenan las columnas devolucion_*.
    CREATE TABLE dbo.traspasos (
        id                   INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_traspasos PRIMARY KEY,
        incidencia_id        INT            NOT NULL CONSTRAINT FK_traspasos_incidencia REFERENCES dbo.incidencias (id),
        fecha                DATETIME2(3)   NOT NULL CONSTRAINT DF_traspasos_fecha DEFAULT SYSUTCDATETIME(),
        autor_id             INT            NOT NULL CONSTRAINT FK_traspasos_autor REFERENCES dbo.usuarios (id),
        nivel_origen_id      TINYINT        NOT NULL CONSTRAINT FK_traspasos_nivel_origen REFERENCES dbo.niveles_soporte (id),
        nivel_destino_id     TINYINT        NOT NULL CONSTRAINT FK_traspasos_nivel_destino REFERENCES dbo.niveles_soporte (id),
        probado              NVARCHAR(1500) NOT NULL,
        motivo               NVARCHAR(800)  NOT NULL,
        impacto              NVARCHAR(60)   NOT NULL,
        adjuntos             NVARCHAR(800)  NULL,
        devolucion_fecha     DATETIME2(3)   NULL,
        devolucion_autor_id  INT            NULL CONSTRAINT FK_traspasos_devolucion_autor REFERENCES dbo.usuarios (id),
        devolucion_motivo    NVARCHAR(800)  NULL,
        CONSTRAINT CK_traspasos_niveles CHECK (nivel_destino_id > nivel_origen_id),
        CONSTRAINT CK_traspasos_textos CHECK (LEN(probado) >= 15 AND LEN(motivo) >= 10),
        -- Los mismos valores que IMPACTOS_TRASPASO en datos.js
        CONSTRAINT CK_traspasos_impacto CHECK (impacto IN (
            N'Solo al solicitante', N'A varias personas', N'A toda una sede',
            N'A toda la empresa o a un cliente entero')),
        CONSTRAINT CK_traspasos_devolucion CHECK (
            (devolucion_fecha IS NULL AND devolucion_autor_id IS NULL AND devolucion_motivo IS NULL)
            OR (devolucion_fecha IS NOT NULL AND devolucion_autor_id IS NOT NULL AND devolucion_motivo IS NOT NULL)
        )
    );
    CREATE INDEX IX_traspasos_incidencia ON dbo.traspasos (incidencia_id, fecha);

    -- El solicitante confirma (Resuelta → Cerrada) o reabre (Resuelta → En proceso
    -- si su técnico sigue activo, o → Pendiente de asignación)
    INSERT INTO dbo.transiciones_estado (rol_id, estado_origen_id, estado_destino_id) VALUES
        (4, 7, 8), (4, 7, 4), (4, 7, 2),   -- empleado
        (5, 7, 8), (5, 7, 4), (5, 7, 2);   -- cliente

    /* ----------------------------------------------------------------------
       4. INCIDENCIAS GRAVES
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.incidencias_graves (
        id                    INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_incidencias_graves PRIMARY KEY,
        codigo AS CAST(N'GRV-' + CASE WHEN id < 1000
                                      THEN RIGHT(N'00' + CAST(id AS NVARCHAR(10)), 3)
                                      ELSE CAST(id AS NVARCHAR(10)) END AS NVARCHAR(16)) PERSISTED,
        titulo                NVARCHAR(120)  NOT NULL,
        area_id               TINYINT        NOT NULL CONSTRAINT FK_graves_area REFERENCES dbo.areas (id),
        -- Texto para el portal, sin jerga
        descripcion           NVARCHAR(1000) NOT NULL,
        estado                NVARCHAR(10)   NOT NULL CONSTRAINT DF_graves_estado DEFAULT N'activa',
        -- Cada cuánto se compromete soporte a publicar una actualización
        cadencia_minutos      SMALLINT       NOT NULL,
        proxima_actualizacion DATETIME2(3)   NULL,
        fecha_inicio          DATETIME2(3)   NOT NULL CONSTRAINT DF_graves_fecha_inicio DEFAULT SYSUTCDATETIME(),
        fecha_resolucion      DATETIME2(3)   NULL,
        resolucion            NVARCHAR(1000) NULL,
        creada_por            INT            NOT NULL CONSTRAINT FK_graves_creada_por REFERENCES dbo.usuarios (id),
        -- Incidencia desde la que se declaró, si la hay
        incidencia_origen_id  INT            NULL CONSTRAINT FK_graves_incidencia_origen REFERENCES dbo.incidencias (id),
        CONSTRAINT CK_graves_estado CHECK (estado IN (N'activa', N'resuelta')),
        CONSTRAINT CK_graves_cadencia CHECK (cadencia_minutos BETWEEN 15 AND 480),
        CONSTRAINT CK_graves_resolucion CHECK (
            (estado = N'activa' AND fecha_resolucion IS NULL)
            OR (estado = N'resuelta' AND fecha_resolucion IS NOT NULL AND resolucion IS NOT NULL)
        )
    );
    CREATE UNIQUE INDEX UX_graves_codigo ON dbo.incidencias_graves (codigo);
    CREATE INDEX IX_graves_activas ON dbo.incidencias_graves (fecha_inicio) WHERE estado = N'activa';

    -- Sin filas = afecta a todas las sedes
    CREATE TABLE dbo.grave_sedes (
        grave_id INT      NOT NULL CONSTRAINT FK_grave_sedes_grave REFERENCES dbo.incidencias_graves (id),
        sede_id  SMALLINT NOT NULL CONSTRAINT FK_grave_sedes_sede REFERENCES dbo.sedes (id),
        CONSTRAINT PK_grave_sedes PRIMARY KEY (grave_id, sede_id)
    );

    CREATE TABLE dbo.grave_actualizaciones (
        id       INT            NOT NULL IDENTITY(1, 1) CONSTRAINT PK_grave_actualizaciones PRIMARY KEY,
        grave_id INT            NOT NULL CONSTRAINT FK_grave_actualizaciones_grave REFERENCES dbo.incidencias_graves (id),
        fecha    DATETIME2(3)   NOT NULL CONSTRAINT DF_grave_actualizaciones_fecha DEFAULT SYSUTCDATETIME(),
        autor_id INT            NOT NULL CONSTRAINT FK_grave_actualizaciones_autor REFERENCES dbo.usuarios (id),
        texto    NVARCHAR(1000) NOT NULL
    );
    CREATE INDEX IX_grave_actualizaciones ON dbo.grave_actualizaciones (grave_id, fecha);

    -- «A mí también me afecta»
    CREATE TABLE dbo.grave_afectados (
        grave_id   INT          NOT NULL CONSTRAINT FK_grave_afectados_grave REFERENCES dbo.incidencias_graves (id),
        usuario_id INT          NOT NULL CONSTRAINT FK_grave_afectados_usuario REFERENCES dbo.usuarios (id),
        fecha      DATETIME2(3) NOT NULL CONSTRAINT DF_grave_afectados_fecha DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_grave_afectados PRIMARY KEY (grave_id, usuario_id)
    );

    -- Incidencias vinculadas: al resolver la grave se resuelven todas.
    -- Una incidencia solo puede estar vinculada a una grave.
    CREATE TABLE dbo.grave_incidencias (
        grave_id      INT          NOT NULL CONSTRAINT FK_grave_incidencias_grave REFERENCES dbo.incidencias_graves (id),
        incidencia_id INT          NOT NULL CONSTRAINT FK_grave_incidencias_incidencia REFERENCES dbo.incidencias (id),
        vinculada_por INT          NOT NULL CONSTRAINT FK_grave_incidencias_usuario REFERENCES dbo.usuarios (id),
        fecha         DATETIME2(3) NOT NULL CONSTRAINT DF_grave_incidencias_fecha DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_grave_incidencias PRIMARY KEY (grave_id, incidencia_id),
        CONSTRAINT UQ_grave_incidencias_incidencia UNIQUE (incidencia_id)
    );

    /* ----------------------------------------------------------------------
       6. ALTAS Y BAJAS DE EMPLEADOS
       ---------------------------------------------------------------------- */
    CREATE TABLE dbo.procesos_personal (
        id              INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_procesos_personal PRIMARY KEY,
        -- ALT-001, BAJ-001: numeración propia de cada tipo, la asigna el servidor
        codigo          NVARCHAR(12)  NOT NULL CONSTRAINT UQ_procesos_personal_codigo UNIQUE,
        tipo            NVARCHAR(5)   NOT NULL,
        persona_nombre  NVARCHAR(100) NOT NULL,
        -- Baja: la cuenta que se da de baja. Alta: NULL hasta que se crea la cuenta
        usuario_id      INT           NULL CONSTRAINT FK_procesos_usuario REFERENCES dbo.usuarios (id),
        sede_id         SMALLINT      NOT NULL CONSTRAINT FK_procesos_sede REFERENCES dbo.sedes (id),
        puesto          NVARCHAR(100) NULL,
        -- Alta: día de incorporación. Baja: último día de trabajo
        fecha_efectiva  DATE          NOT NULL,
        -- Baja urgente: todas las tareas vencen el mismo día
        urgente         BIT           NOT NULL CONSTRAINT DF_procesos_urgente DEFAULT 0,
        notas           NVARCHAR(800) NULL,
        estado          NVARCHAR(12)  NOT NULL CONSTRAINT DF_procesos_estado DEFAULT N'abierto',
        solicitado_por  INT           NOT NULL CONSTRAINT FK_procesos_solicitado_por REFERENCES dbo.usuarios (id),
        fecha_solicitud DATETIME2(3)  NOT NULL CONSTRAINT DF_procesos_fecha_solicitud DEFAULT SYSUTCDATETIME(),
        fecha_cierre    DATETIME2(3)  NULL,
        CONSTRAINT CK_procesos_tipo CHECK (tipo IN (N'alta', N'baja')),
        CONSTRAINT CK_procesos_estado CHECK (estado IN (N'abierto', N'completado')),
        CONSTRAINT CK_procesos_baja_usuario CHECK (tipo = N'alta' OR usuario_id IS NOT NULL),
        CONSTRAINT CK_procesos_urgente CHECK (urgente = 0 OR tipo = N'baja'),
        CONSTRAINT CK_procesos_cierre CHECK (
            (estado = N'abierto' AND fecha_cierre IS NULL)
            OR (estado = N'completado' AND fecha_cierre IS NOT NULL)
        )
    );
    -- Una sola baja abierta por persona
    CREATE UNIQUE INDEX UX_procesos_baja_abierta ON dbo.procesos_personal (usuario_id)
        WHERE tipo = N'baja' AND estado = N'abierto';
    CREATE INDEX IX_procesos_estado ON dbo.procesos_personal (estado, fecha_efectiva);

    -- accion: lo que hace el sistema al marcar la tarea.
    --   recoger_equipo   → el equipo pasa a «En almacén» sin usuario
    --   desactivar_cuenta → usuarios.activo = 0 (solo administración)
    CREATE TABLE dbo.tareas_proceso (
        id             INT           NOT NULL IDENTITY(1, 1) CONSTRAINT PK_tareas_proceso PRIMARY KEY,
        proceso_id     INT           NOT NULL CONSTRAINT FK_tareas_proceso REFERENCES dbo.procesos_personal (id),
        orden          TINYINT       NOT NULL,
        texto          NVARCHAR(200) NOT NULL,
        responsable_id INT           NULL CONSTRAINT FK_tareas_responsable REFERENCES dbo.usuarios (id),
        fecha_limite   DATE          NOT NULL,
        accion         NVARCHAR(20)  NULL,
        equipo_id      INT           NULL CONSTRAINT FK_tareas_equipo REFERENCES dbo.equipos (id),
        hecha          BIT           NOT NULL CONSTRAINT DF_tareas_hecha DEFAULT 0,
        hecha_por      INT           NULL CONSTRAINT FK_tareas_hecha_por REFERENCES dbo.usuarios (id),
        fecha_hecha    DATETIME2(3)  NULL,
        CONSTRAINT UQ_tareas_proceso_orden UNIQUE (proceso_id, orden),
        CONSTRAINT CK_tareas_accion CHECK (accion IS NULL OR accion IN (N'recoger_equipo', N'desactivar_cuenta')),
        CONSTRAINT CK_tareas_equipo CHECK (accion IS NULL OR accion <> N'recoger_equipo' OR equipo_id IS NOT NULL),
        CONSTRAINT CK_tareas_hecha CHECK (
            (hecha = 0 AND hecha_por IS NULL AND fecha_hecha IS NULL)
            OR (hecha = 1 AND hecha_por IS NOT NULL AND fecha_hecha IS NOT NULL)
        )
    );
    CREATE INDEX IX_tareas_responsable ON dbo.tareas_proceso (responsable_id, hecha, fecha_limite);

    INSERT INTO dbo.versiones_esquema (version, descripcion) VALUES
        (4, N'Operativa diaria: plantillas, traspasos, graves, conocimiento y altas/bajas (04_operativa.sql)');

    COMMIT TRANSACTION;
    PRINT N'Esquema versión 4 aplicado correctamente.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO

-- Índice sobre una columna añadida en el bloque anterior: va en otro lote
-- porque SQL Server compila cada lote entero antes de ejecutarlo.
IF EXISTS (SELECT 1 FROM dbo.versiones_esquema WHERE version = 4)
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_incidencias_plantilla')
    CREATE INDEX IX_incidencias_plantilla ON dbo.incidencias (plantilla_id) WHERE plantilla_id IS NOT NULL;
GO
