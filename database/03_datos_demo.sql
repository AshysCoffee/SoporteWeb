/* ==========================================================================
   03_datos_demo.sql  ·  Versión 3: datos de demostración
   GENERADO por database/generar_datos_demo.js a partir de
   public/pompom-mockdata.json. No editar a mano: cambia el JSON y vuelve
   a generar con  node database/generar_datos_demo.js

   Solo para desarrollo y pruebas. NO se ejecuta en producción.
   Las contraseñas de prueba se guardan cifradas (scrypt).

   Ejecución:
     sqlcmd -S .\SQLEXPRESS -E -C -b -i database\03_datos_demo.sql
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

-- Comprobaciones por separado: SQL Server compila la condición entera
-- aunque la tabla aún no exista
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

IF EXISTS (SELECT 1 FROM dbo.versiones_esquema WHERE version = 3)
BEGIN
    PRINT N'Los datos de demostración ya estaban cargados: no se hace nada.';
    RETURN;
END

IF EXISTS (SELECT 1 FROM dbo.usuarios) OR EXISTS (SELECT 1 FROM dbo.incidencias)
BEGIN
    RAISERROR(N'La base ya tiene usuarios o incidencias: los datos de demostración solo se cargan en una base vacía.', 16, 1);
    RETURN;
END

BEGIN TRY
    BEGIN TRANSACTION;

    SET IDENTITY_INSERT dbo.sedes ON;
    INSERT INTO dbo.sedes (id, nombre, activa) VALUES
        (1, N'Madrid Central', 1),
        (2, N'Barcelona', 1),
        (3, N'Valencia', 1),
        (4, N'Sevilla', 1),
        (5, N'Bilbao', 1),
        (6, N'Málaga', 1);
    SET IDENTITY_INSERT dbo.sedes OFF;

    SET IDENTITY_INSERT dbo.usuarios ON;
    INSERT INTO dbo.usuarios (id, nombre_completo, email_empresa, telefono_empresa, empresa, sede_id, seccion, puesto, rol_id, activo, password_hash, debe_cambiar_password, fecha_creacion, fecha_actualizacion, ultimo_acceso) VALUES
        (1, N'Administrador', N'admin@pompom.test', N'+34 600 100 001', N'Pompom', 1, N'Sistemas y Soporte', NULL, 1, 1, N'scrypt$16384$8$1$ZsXDkEZ75PFEOb6Kx9HVAQ==$fLZzWDC0i3xyjjktYoZIR2OgVfrAkZ+MJA2pbfAEEcNkV7eLZoJNXWylAaSqIPstPQ/Fup1Tbz0QFKf8TEmy/g==', 0, '2026-12-01T09:00:00.000', '2026-12-01T09:00:00.000', '2026-12-16T08:30:00.000'),
        (2, N'Laura Gómez', N'laura.gomez@pompom.test', N'+34 600 100 002', N'Pompom', 1, N'Contabilidad', NULL, 4, 1, N'scrypt$16384$8$1$xQy3yESIp1S+LKDsr+sHEw==$dYVZtt2oWq03yJr6tsB3yfLqZMTP9PezZR01TZ6GhtMYYshlrLIXkfypb6ZxffhLhyIG3/7l9dGcHbaLZ44xRQ==', 0, '2026-12-02T10:15:00.000', '2026-12-02T10:15:00.000', '2026-12-16T09:10:00.000'),
        (3, N'Carlos Ruiz', N'carlos.ruiz@cliente-sol.test', N'+34 600 200 003', N'Soluciones Sol S.L.', 2, N'Operaciones', NULL, 5, 1, N'scrypt$16384$8$1$r1hyc8xOj7MryJBtmN+i8w==$Qxyq3Zqi0IeBxLHPPZUYd12zsTpO7+vL7DRUQVgzE/p+ugdvkeuiSPIjFIaLv9uEHJJ8+wYOL2IE4gE+ZMBlNg==', 0, '2026-12-03T11:00:00.000', '2026-12-03T11:00:00.000', '2026-12-15T16:45:00.000'),
        (4, N'Elena Navarro', N'elena.navarro@pompom.test', N'+34 600 100 004', N'Pompom', 3, N'Recursos Humanos', NULL, 4, 1, N'scrypt$16384$8$1$ufp152SCOJsgj72uPaxeeA==$K2zTKCV61B2EINoivdoPF4Ed0d10bvnmazLpzWTWDet5PTdCPusSCsBiyQL2PQi4+ie26H8hol4x+N3seTGIWg==', 1, '2026-12-10T12:00:00.000', '2026-12-10T12:00:00.000', NULL),
        (5, N'Marcos Vidal', N'marcos.vidal@pompom.test', N'+34 600 100 005', N'Pompom', 4, N'Logística', NULL, 4, 0, N'scrypt$16384$8$1$WlLEe4uArI6XpuAgIxKTNg==$z8JZmB7sWXFF2u+szYyRUKpKbvld6vlVEjueDGJ+AR10xmjB3oxdIa9Rgv2SupjukNeL6FfpcgKSLp01wJLzoQ==', 0, '2026-11-15T09:00:00.000', '2026-12-05T17:20:00.000', '2026-12-01T14:10:00.000'),
        (6, N'Sofía Herrera', N'sofia.herrera@pompom.test', N'+34 600 100 006', N'Pompom', 5, N'Marketing', NULL, 4, 1, N'scrypt$16384$8$1$cP+z+kByI+nIr6/xCyNcaw==$Y/Nc+aoykjQGnTUppVqPVh4h7D/O8YgNb6JJM5B21YRwSwwVQBOtdwQCiV8VwrE0Klu2JaH7aZPZVIRpZIGo2A==', 0, '2026-12-12T08:30:00.000', '2026-12-12T08:30:00.000', '2026-12-16T10:00:00.000'),
        (7, N'Javier Ortega', N'javier.ortega@cliente-luna.test', N'+34 600 300 007', N'Comercial Luna S.A.', 6, N'Facturación', NULL, 5, 1, N'scrypt$16384$8$1$XnLbRBA/zL0m8PTgxJhbxQ==$g5mYoq+Tksrobj+ZIe84y3Aq/HvN15lWYWTjl+xoJZRzpgjufuxSX/Gh85cnq3eIDNWI6sztcNyttcOtZeCRKw==', 0, '2026-12-04T13:20:00.000', '2026-12-04T13:20:00.000', '2026-12-16T11:30:00.000'),
        (8, N'Marta Delgado', N'marta.delgado@pompom.test', N'+34 600 100 008', N'Pompom', 1, N'Sistemas y Soporte', N'Responsable de soporte', 2, 1, N'scrypt$16384$8$1$lV/nz6jRLUgO7kqHWZ7/vw==$qLDGJkgQ7twfG2Vx5Gf7QWyLS/V3y1Lbbp39k/lUZmaPts8YIr7NsKe4vBRxbQ5rs3B5E1Tw+uqH8K5+nmEdsQ==', 0, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000', '2026-12-16T08:45:00.000'),
        (9, N'Diego Salinas', N'diego.salinas@pompom.test', N'+34 600 100 009', N'Pompom', 1, N'Sistemas y Soporte', N'Técnico de soporte N1', 3, 1, N'scrypt$16384$8$1$AnNEbE/FdMGdat0IgvCCiw==$FN6x+auXnUDZvXTrF/edIA4dKKPiuChFwwQ1Bjdqpn8TXFXPEMERWdsEhHn6T/NhjswN58ioiccJh1uBj2NcRQ==', 0, '2026-11-22T09:00:00.000', '2026-11-22T09:00:00.000', '2026-12-16T08:30:00.000'),
        (10, N'Paula Ferrer', N'paula.ferrer@pompom.test', N'+34 600 100 010', N'Pompom', 3, N'Sistemas y Soporte', N'Técnica de soporte N1', 3, 1, N'scrypt$16384$8$1$fa+CrKgi7Crf/vr1y/ek8w==$cP8wS6I9aDYGBxk427/J6bKAm9F0eizJcUJsg8SKk3kcpbAKWn7rjP9P//jicOas8cxk0Mi1haRuF5tY4xQv5w==', 0, '2026-11-22T09:10:00.000', '2026-11-22T09:10:00.000', '2026-12-16T09:00:00.000'),
        (11, N'Andrés Molina', N'andres.molina@pompom.test', N'+34 600 100 011', N'Pompom', 1, N'Sistemas y Soporte', N'Técnico de soporte N2', 3, 1, N'scrypt$16384$8$1$QlxKo/n6L6Bn6qntz/YkAw==$SBNF9dIstQfsaFqFz/C9NQPhym1xbHn2Vp9XQ6Wb1Bfc2wgf48FW8geBEqPOELPkwPoAXerS01py0oHHBjuksQ==', 0, '2026-11-23T09:00:00.000', '2026-11-23T09:00:00.000', '2026-12-15T16:20:00.000'),
        (12, N'Irene Castaño', N'irene.castano@pompom.test', N'+34 600 100 012', N'Pompom', 1, N'Sistemas y Soporte', N'Especialista de soporte N3', 3, 1, N'scrypt$16384$8$1$tgVhAXsqYgynxPzS+1DlvA==$IGzkGMlPCdaUDTmAbUz2kSnJL1Xgc1xW5JPnMsKb4gdPpyllry8afi4w3r7ggJV514siqQdkd7ZpfR2WDLz9tQ==', 0, '2026-11-23T09:30:00.000', '2026-11-23T09:30:00.000', '2026-12-16T09:15:00.000');
    SET IDENTITY_INSERT dbo.usuarios OFF;

    INSERT INTO dbo.perfiles_tecnico (usuario_id, nivel_soporte_id, max_tickets, horario, disponible) VALUES
        (9, 1, 5, N'L-V 08:00-16:00', 1),
        (10, 1, 5, N'L-V 09:00-17:00', 1),
        (11, 2, 4, N'L-V 08:00-16:00', 0),
        (12, 3, 3, N'L-J 09:00-18:00', 1);

    INSERT INTO dbo.tecnico_especialidades (usuario_id, area_id) VALUES
        (9, 1),
        (9, 3),
        (10, 2),
        (10, 4),
        (11, 3),
        (11, 2),
        (12, 1),
        (12, 3),
        (12, 2),
        (12, 4);

    INSERT INTO dbo.tecnico_certificaciones (usuario_id, nombre) VALUES
        (9, N'CompTIA A+'),
        (9, N'CompTIA Network+'),
        (10, N'Microsoft 365 Fundamentals'),
        (11, N'Cisco CCNA'),
        (12, N'ITIL 4 Foundation'),
        (12, N'Azure Administrator Associate');

    SET IDENTITY_INSERT dbo.equipos ON;
    INSERT INTO dbo.equipos (id, codigo, tipo_equipo_id, propiedad_id, marca, modelo, numero_serie, sistema_operativo, procesador, ram_gb, almacenamiento, direccion_ip, usuario_id, sede_id, estado_equipo_id, fecha_adquisicion, notas, fecha_creacion, fecha_actualizacion) VALUES
        (1, N'ADM-001', 2, 1, N'Lenovo', N'ThinkPad T14 Gen 4', N'PF4ADM01', N'Windows 11 Pro', N'Intel Core i7-1355U', 32, N'512 GB SSD', '10.10.1.10', 1, 1, 1, '2025-01-20', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (2, N'PC-003', 1, 1, N'Dell', N'OptiPlex 7010', N'DL7010X03', N'Windows 11 Pro', N'Intel Core i5-13500', 16, N'512 GB SSD', '10.10.1.13', 8, 1, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (3, N'PC-005', 1, 1, N'Dell', N'OptiPlex 7010', N'DL7010X05', N'Windows 11 Pro', N'Intel Core i5-13500', 16, N'512 GB SSD', '10.10.1.15', 9, 1, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (4, N'PC-006', 2, 1, N'HP', N'EliteBook 840 G10', N'HP840G1006', N'Windows 11 Pro', N'Intel Core i7-1355U', 16, N'512 GB SSD', '10.20.1.16', 10, 3, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (5, N'PC-007', 1, 1, N'Dell', N'OptiPlex 7010', N'DL7010X07', N'Windows 11 Pro', N'Intel Core i5-13500', 32, N'512 GB SSD', '10.10.1.17', 11, 1, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (6, N'PC-008', 2, 1, N'Lenovo', N'ThinkPad X1 Carbon Gen 11', N'PF4X1C08', N'Windows 11 Pro', N'Intel Core i7-1355U', 32, N'1 TB SSD', '10.10.1.18', 12, 1, 1, '2025-06-02', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (7, N'PC-014', 1, 1, N'HP', N'ProDesk 400 G9', N'HP400G9014', N'Windows 10 Pro', N'Intel Core i5-13500', 16, N'512 GB SSD', '10.10.2.14', 2, 1, 1, '2022-09-12', N'Pendiente de migrar a Windows 11.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (8, N'PC-028', 2, 1, N'Dell', N'Latitude 5440', N'DL5440X28', N'Windows 11 Pro', N'Intel Core i7-1355U', 16, N'512 GB SSD', '10.20.2.28', 4, 3, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (9, N'PC-031', 1, 1, N'HP', N'ProDesk 400 G9', N'HP400G9031', N'Windows 11 Pro', N'Intel Core i5-13500', 16, N'512 GB SSD', '10.40.1.31', 5, 4, 1, '2024-03-15', N'Usuario con la cuenta desactivada: revisar si se recoge el equipo.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (10, N'PC-042', 2, 1, N'Apple', N'MacBook Air M2', N'C02MBA042', N'macOS 14 Sonoma', N'Apple M2', 16, N'512 GB SSD', '10.50.1.42', 6, 5, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (11, N'EXT-102', 2, 3, N'Lenovo', N'ThinkPad E14', N'EXTSOL102', N'Windows 11 Pro', N'Intel Core i7-1355U', 16, N'512 GB SSD', NULL, 3, 2, 1, '2024-03-15', N'Equipo propiedad del cliente Soluciones Sol S.L. Registro informativo.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (12, N'EXT-205', 1, 3, N'Acer', N'Veriton X', N'EXTLUN205', N'Windows 11 Pro', N'Intel Core i5-13500', 16, N'512 GB SSD', NULL, 7, 6, 1, '2024-03-15', N'Equipo propiedad del cliente Luna Distribución. Registro informativo.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (13, N'SRV-BD-01', 5, 1, N'Dell', N'PowerEdge R650', N'DLR650BD1', N'Windows Server 2022', N'2x Intel Xeon Silver 4314', 128, N'4x 1,92 TB SSD RAID 10', '10.10.0.21', NULL, 1, 1, '2023-02-01', N'Servidor de base de datos del ERP.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (14, N'RTR-MAD-02', 6, 1, N'Cisco', N'ISR 1100', N'CSISR1102', NULL, NULL, NULL, NULL, '10.10.0.1', NULL, 1, 1, '2023-02-01', N'Router de salida de la sede de Madrid.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (15, N'IMP-CONT-01', 4, 1, N'Brother', N'MFC-L6910DN', N'BRL6910C1', NULL, NULL, NULL, NULL, '10.10.2.50', NULL, 1, 1, '2024-03-15', N'Multifunción del departamento de Contabilidad.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (16, N'MON-021', 3, 1, N'Dell', N'P2423D', N'DLP2423021', NULL, NULL, NULL, NULL, NULL, 2, 1, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (17, N'PC-050', 2, 1, N'Dell', N'Latitude 5440', N'DL5440X50', N'Windows 11 Pro', N'Intel Core i7-1355U', 16, N'512 GB SSD', NULL, NULL, 1, 2, '2025-10-01', N'Equipo de reserva para sustituciones.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (18, N'PC-051', 2, 1, N'Dell', N'Latitude 5440', N'DL5440X51', N'Windows 11 Pro', N'Intel Core i7-1355U', 16, N'512 GB SSD', NULL, NULL, 3, 3, '2024-03-15', N'Pantalla rota, enviado al servicio técnico del fabricante.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (19, N'PC-012', 1, 1, N'HP', N'ProDesk 400 G6', N'HP400G6012', N'Windows 10 Pro', N'Intel Core i5-9500', 8, N'512 GB SSD', NULL, NULL, 1, 4, '2019-05-10', N'Retirado por antigüedad.', '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000'),
        (20, N'MOV-007', 8, 1, N'Samsung', N'Galaxy A55', N'SMA55007', N'Android 14', NULL, NULL, NULL, NULL, 8, 1, 1, '2024-03-15', NULL, '2026-11-20T09:00:00.000', '2026-11-20T09:00:00.000');
    SET IDENTITY_INSERT dbo.equipos OFF;

    SET IDENTITY_INSERT dbo.incidencias ON;
    INSERT INTO dbo.incidencias (id, tipo, usuario_id, area_id, prioridad_id, estado_id, nivel_soporte_id, tecnico_asignado_id, equipo_id, titulo, descripcion, diagnostico, respuesta_soporte, notas_internas, proveedor_nombre, proveedor_contacto, fecha_limite_asignacion, fecha_limite_resolucion, valoracion_puntuacion, valoracion_comentario, valoracion_fecha, fecha_creacion, fecha_actualizacion, fecha_resolucion) VALUES
        (1, N'incidencia', 2, 1, 1, 8, 1, 9, 7, N'El monitor secundario parpadea y se apaga', N'Desde esta mañana el segundo monitor pierde la señal cada pocos minutos al mover el cable HDMI.', N'Cable HDMI defectuoso; el puerto de la base funciona correctamente.', N'Hemos sustituido el cable HDMI defectuoso y comprobado el puerto de la base.', N'Cable HDMI de 1.8m reemplazado del stock de sala técnica.', NULL, NULL, '2026-12-02T11:20:00.000', '2026-12-03T09:20:00.000', 5, N'Solución rápida y muy amable.', '2026-12-03T08:10:00.000', '2026-12-02T09:20:00.000', '2026-12-03T08:10:00.000', '2026-12-02T11:05:00.000'),
        (2, N'incidencia', 3, 2, 2, 4, 2, 11, 11, N'Error al exportar facturas en PDF desde el módulo de gestión', N'Al pulsar en descargar factura del mes de noviembre aparece un mensaje de tiempo de espera agotado.', N'Tiempo de espera agotado al generar PDF con más de 50 facturas; el servicio de informes agota la memoria.', N'Estamos revisando el servicio de generación de informes en tu entorno.', N'Reproducido con lotes de más de 50 facturas; pendiente de aplicar parche.', NULL, NULL, '2026-12-05T18:40:00.000', '2026-12-08T10:40:00.000', NULL, NULL, NULL, '2026-12-05T10:40:00.000', '2026-12-06T12:15:00.000', NULL),
        (3, N'incidencia', 2, 3, 3, 1, 1, NULL, 7, N'Lentitud puntual al acceder a la carpeta compartida de cierres', N'Por las tardes tarda unos 15 segundos en abrir las subcarpetas de ejercicios anteriores.', NULL, NULL, NULL, NULL, NULL, '2026-12-08T16:50:00.000', '2026-12-12T16:50:00.000', NULL, NULL, NULL, '2026-12-07T16:50:00.000', '2026-12-07T16:50:00.000', NULL),
        (4, N'aviso_proveedor', NULL, 5, 1, 2, 1, NULL, 13, N'Ventana de mantenimiento programado en servidores de correo', N'El proveedor realizará tareas de actualización de seguridad el viernes de 22:00 a 23:30 con posibles microcortes.', NULL, NULL, N'Avisar a departamentos antes del viernes a mediodía.', N'CloudNorte Hosting', N'soporte@cloudnorte.test', NULL, NULL, NULL, NULL, NULL, '2026-12-08T09:30:00.000', '2026-12-08T10:00:00.000', NULL),
        (5, N'aviso_proveedor', NULL, 5, 2, 8, 1, 11, 14, N'Actualización de firmware en línea principal de fibra', N'Intervención nocturna completada en el nodo central de Madrid sin pérdida de servicio tras las pruebas.', NULL, N'Mantenimiento finalizado correctamente por el proveedor.', N'Comprobada latencia y conectividad VPN a las 08:00.', N'FibraEmpresa Telecom', N'incidencias@fibraempresa.test', NULL, NULL, NULL, NULL, NULL, '2026-12-09T07:15:00.000', '2026-12-09T09:00:00.000', '2026-12-09T08:10:00.000'),
        (6, N'incidencia', 7, 4, 1, 2, 1, NULL, 12, N'Bloqueo de acceso tras cambio de correo corporativo', N'Al intentar entrar en el portal de clientes con el nuevo dominio aparece error de permisos.', NULL, NULL, N'Verificar alta en grupo de clientes activos.', NULL, NULL, '2026-12-10T13:25:00.000', '2026-12-11T11:25:00.000', NULL, NULL, NULL, '2026-12-10T11:25:00.000', '2026-12-10T12:00:00.000', NULL),
        (7, N'incidencia', 4, 4, 2, 7, 1, 10, 8, N'Solicitud de permisos de lectura en carpeta de nóminas', N'Necesito acceso a la carpeta compartida de RRHH en la sede de Valencia.', N'Faltaba el alta en el grupo de lectura de la carpeta de RRHH.', N'Permisos asignados correctamente. Cierra sesión y vuelve a entrar para aplicarlos.', N'Añadida al grupo RRHH_Valencia_Lectura.', NULL, NULL, '2026-12-11T17:05:00.000', '2026-12-14T09:05:00.000', NULL, NULL, NULL, '2026-12-11T09:05:00.000', '2026-12-11T10:30:00.000', '2026-12-11T10:30:00.000'),
        (8, N'incidencia', 2, 1, 3, 4, 1, 9, 15, N'La impresora multifunción atasca el papel en la bandeja 2', N'Cada vez que se imprimen más de 10 páginas seguidas se queda una hoja doblada en el rodillo.', N'Rodillo de arrastre desgastado; hace falta el kit de repuesto.', N'Hemos limpiado los rodillos y pedido el kit de arrastre de repuesto.', N'Pieza solicitada al proveedor; llegada estimada en 48h.', NULL, NULL, '2026-12-13T14:10:00.000', '2026-12-17T14:10:00.000', NULL, NULL, NULL, '2026-12-12T14:10:00.000', '2026-12-13T09:40:00.000', NULL),
        (9, N'incidencia', 7, 2, 2, 8, 1, 10, 12, N'El filtro por trimestre no muestra los albaranes de octubre', N'Al seleccionar el cuarto trimestre en el listado de albaranes solo aparecen noviembre y diciembre.', N'El rango del filtro excluía el día 1 de octubre por zona horaria.', N'Incidencia corregida en el filtro de fechas del módulo comercial.', N'El rango excluía el día 1 de octubre por zona horaria.', NULL, NULL, '2026-12-14T00:00:00.000', '2026-12-16T16:00:00.000', 4, N'Resuelto, aunque tardó un día.', '2026-12-14T15:30:00.000', '2026-12-13T16:00:00.000', '2026-12-14T15:30:00.000', '2026-12-14T11:20:00.000'),
        (10, N'incidencia', 4, 3, 1, 6, 2, NULL, 8, N'Desconexiones constantes de la VPN al trabajar en remoto', N'La conexión VPN se cae cada 10 minutos y obliga a volver a autenticar.', N'La VPN se cae cada 10 minutos; sospecha de expiración de sesión en el concentrador.', N'Estamos revisando el perfil de certificado y el tiempo de expiración de sesión.', N'Revisar logs del concentrador VPN de Valencia.', NULL, NULL, '2026-12-15T10:45:00.000', '2026-12-16T08:45:00.000', NULL, NULL, NULL, '2026-12-15T08:45:00.000', '2026-12-15T13:15:00.000', NULL),
        (11, N'incidencia', 3, 4, 3, 1, 1, NULL, 11, N'Actualizar teléfono de contacto asociado a la cuenta', N'Hemos cambiado la extensión directa de soporte en Barcelona y necesitamos actualizarla en la ficha.', NULL, NULL, NULL, NULL, NULL, '2026-12-17T10:15:00.000', '2026-12-21T10:15:00.000', NULL, NULL, NULL, '2026-12-16T10:15:00.000', '2026-12-16T10:15:00.000', NULL),
        (12, N'incidencia', 2, 2, 1, 1, 1, NULL, 7, N'Cierre inesperado de la hoja de cálculo al importar asiento contable', N'Al cargar el fichero mensual de amortizaciones la aplicación se cierra sin guardar cambios.', NULL, NULL, NULL, NULL, NULL, '2026-12-16T14:40:00.000', '2026-12-17T12:40:00.000', NULL, NULL, NULL, '2026-12-16T12:40:00.000', '2026-12-16T12:40:00.000', NULL),
        (13, N'incidencia', 6, 2, 2, 5, 1, 10, 10, N'No puedo instalar el complemento del correo corporativo', N'El instalador se detiene al 60 % y muestra un error de permisos.', N'Posible conflicto de versión con el complemento; falta confirmar la versión de Office.', NULL, NULL, NULL, NULL, '2026-12-15T18:05:00.000', '2026-12-18T10:05:00.000', NULL, NULL, NULL, '2026-12-15T10:05:00.000', '2026-12-15T12:00:00.000', NULL),
        (14, N'incidencia', 6, 1, 2, 3, 1, 9, 10, N'Varias teclas del teclado no responden', N'Las teclas de la fila superior dejan de funcionar de forma intermitente.', NULL, NULL, NULL, NULL, NULL, '2026-12-16T17:00:00.000', '2026-12-19T09:00:00.000', NULL, NULL, NULL, '2026-12-16T09:00:00.000', '2026-12-16T09:20:00.000', NULL),
        (15, N'incidencia', 4, 1, 3, 3, 1, 9, 8, N'Solicitud de un segundo monitor para el puesto', N'Trabajo con varias hojas de cálculo a la vez y necesito un segundo monitor.', NULL, NULL, NULL, NULL, NULL, '2026-12-17T11:30:00.000', '2026-12-21T11:30:00.000', NULL, NULL, NULL, '2026-12-16T11:30:00.000', '2026-12-16T11:50:00.000', NULL),
        (16, N'incidencia', 2, 4, 2, 4, 1, 10, 7, N'Cuenta bloqueada tras varios intentos de acceso', N'No puedo entrar en mi cuenta corporativa después de equivocarme con la contraseña.', N'Bloqueo automático por intentos fallidos.', NULL, NULL, NULL, NULL, '2026-12-16T16:20:00.000', '2026-12-19T08:20:00.000', NULL, NULL, NULL, '2026-12-16T08:20:00.000', '2026-12-16T08:50:00.000', NULL),
        (17, N'incidencia', 3, 2, 1, 4, 3, 12, 11, N'Fallo intermitente de sincronización con el ERP', N'Los pedidos tardan en aparecer en el ERP o no llegan; ocurre varias veces al día.', N'Cola de mensajes del middleware saturada en horas punta.', N'Estamos revisando la integración con el ERP y la cola de mensajes.', N'Pendiente de ampliar el tamaño de la cola en el servidor de aplicaciones.', NULL, NULL, '2026-12-14T11:10:00.000', '2026-12-15T09:10:00.000', NULL, NULL, NULL, '2026-12-14T09:10:00.000', '2026-12-15T10:00:00.000', NULL);
    SET IDENTITY_INSERT dbo.incidencias OFF;

    SET IDENTITY_INSERT dbo.comentarios ON;
    INSERT INTO dbo.comentarios (id, incidencia_id, autor_id, tipo, texto, fecha) VALUES
        (1, 1, 9, N'publico', N'He cambiado el cable HDMI y el monitor ya no pierde la señal.', '2026-12-02T11:06:00.000'),
        (2, 2, 11, N'publico', N'Hemos reproducido el error con lotes de más de 50 facturas. Aplicaremos un parche esta semana.', '2026-12-06T12:20:00.000'),
        (3, 2, 11, N'interno', N'Pendiente de aplicar el parche en el servicio de informes antes del cierre de mes.', '2026-12-06T12:30:00.000'),
        (4, 2, 3, N'publico', N'Gracias, quedamos a la espera.', '2026-12-06T13:00:00.000'),
        (5, 7, 10, N'publico', N'Permisos asignados. Cierra sesión y vuelve a entrar para aplicarlos.', '2026-12-11T10:31:00.000'),
        (6, 8, 9, N'publico', N'Hemos pedido el kit de arrastre; llegará en unas 48 horas.', '2026-12-13T09:45:00.000'),
        (7, 8, 9, N'interno', N'Pieza solicitada al proveedor habitual (pedido urgente).', '2026-12-13T09:50:00.000'),
        (8, 17, 12, N'publico', N'Hemos localizado una saturación en la integración. Estamos ajustándola y os avisaremos al terminar.', '2026-12-15T10:05:00.000'),
        (9, 13, 10, N'publico', N'Hola Sofía, ¿puedes decirme qué versión de Office tienes instalada? Lo ves en Archivo > Cuenta.', '2026-12-15T12:01:00.000'),
        (10, 10, 9, N'interno', N'Escalo a N2: el problema parece estar en el concentrador y no en el equipo del usuario.', '2026-12-15T13:10:00.000'),
        (11, 16, 10, N'interno', N'Antes de desbloquear hay que verificar la identidad por teléfono.', '2026-12-16T08:55:00.000'),
        (12, 10, 4, N'publico', N'Sigue ocurriendo esta tarde, ¿hay alguna novedad?', '2026-12-16T16:00:00.000');
    SET IDENTITY_INSERT dbo.comentarios OFF;

    SET IDENTITY_INSERT dbo.historial_incidencias ON;
    INSERT INTO dbo.historial_incidencias (id, incidencia_id, fecha, actor_id, tipo, detalle, valor_anterior, valor_nuevo, tecnico_anterior_id, tecnico_nuevo_id) VALUES
        (1, 1, '2026-12-02T09:20:00.000', 2, N'creacion', N'Incidencia creada por Laura Gómez.', NULL, N'Nueva', NULL, NULL),
        (2, 1, '2026-12-02T09:35:00.000', 8, N'asignacion', N'Asignada a Diego Salinas. Motivo: Sugerido: especialidad en hardware y equipamiento · nivel N1 · carga 0/5', NULL, N'Diego Salinas', NULL, 9),
        (3, 1, '2026-12-02T09:50:00.000', 9, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (4, 1, '2026-12-02T11:05:00.000', 9, N'estado', N'Estado: En proceso → Resuelta.', N'En proceso', N'Resuelta', NULL, NULL),
        (5, 1, '2026-12-03T08:10:00.000', 2, N'estado', N'Estado: Resuelta → Cerrada. El usuario confirmó la solución y valoró el servicio.', N'Resuelta', N'Cerrada', NULL, NULL),
        (6, 2, '2026-12-05T10:40:00.000', 3, N'creacion', N'Incidencia creada por Carlos Ruiz.', NULL, N'Nueva', NULL, NULL),
        (7, 2, '2026-12-05T11:10:00.000', 8, N'asignacion', N'Asignada a Paula Ferrer. Motivo: Sugerido: especialidad en software y aplicaciones · nivel N1 · carga 0/5', NULL, N'Paula Ferrer', NULL, 10),
        (8, 2, '2026-12-05T11:30:00.000', 10, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (9, 2, '2026-12-05T15:20:00.000', 10, N'escalado', N'Escalada de N1 a N2 por Paula Ferrer. Motivo: El fallo solo se reproduce con lotes grandes y requiere acceso al servidor de informes.', N'N1', N'N2', 10, NULL),
        (10, 2, '2026-12-06T09:00:00.000', 8, N'asignacion', N'Asignada a Andrés Molina. Motivo: Nivel N2 con especialidad en software y carga baja.', NULL, N'Andrés Molina', NULL, 11),
        (11, 2, '2026-12-06T12:15:00.000', 11, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (12, 3, '2026-12-07T16:50:00.000', 2, N'creacion', N'Incidencia creada por Laura Gómez.', NULL, N'Nueva', NULL, NULL),
        (13, 4, '2026-12-08T09:30:00.000', 1, N'creacion', N'Aviso de proveedor registrado por Administrador.', NULL, N'Nueva', NULL, NULL),
        (14, 4, '2026-12-08T10:00:00.000', 8, N'estado', N'Estado: Nueva → Pendiente de asignación. Pendiente de decidir qué técnico se encarga de avisar a los departamentos.', N'Nueva', N'Pendiente de asignación', NULL, NULL),
        (15, 5, '2026-12-09T07:15:00.000', 1, N'creacion', N'Aviso de proveedor registrado por Administrador.', NULL, N'Nueva', NULL, NULL),
        (16, 5, '2026-12-09T07:20:00.000', 8, N'asignacion', N'Asignada a Andrés Molina. Motivo: Sugerido: especialidad en proveedores · nivel N2 · carga 0/4', NULL, N'Andrés Molina', NULL, 11),
        (17, 5, '2026-12-09T07:40:00.000', 11, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (18, 5, '2026-12-09T08:10:00.000', 11, N'estado', N'Estado: En proceso → Resuelta.', N'En proceso', N'Resuelta', NULL, NULL),
        (19, 5, '2026-12-09T09:00:00.000', 8, N'estado', N'Estado: Resuelta → Cerrada. Cerrado por el responsable (aviso de proveedor, sin solicitante).', N'Resuelta', N'Cerrada', NULL, NULL),
        (20, 6, '2026-12-10T11:25:00.000', 7, N'creacion', N'Incidencia creada por Javier Ortega.', NULL, N'Nueva', NULL, NULL),
        (21, 6, '2026-12-10T12:00:00.000', 8, N'estado', N'Estado: Nueva → Pendiente de asignación. A la espera de confirmar con el cliente el nuevo dominio.', N'Nueva', N'Pendiente de asignación', NULL, NULL),
        (22, 7, '2026-12-11T09:05:00.000', 4, N'creacion', N'Incidencia creada por Elena Navarro.', NULL, N'Nueva', NULL, NULL),
        (23, 7, '2026-12-11T09:15:00.000', 8, N'asignacion', N'Asignada a Paula Ferrer. Motivo: Sugerido: especialidad en cuentas y permisos · nivel N1 · carga 0/5', NULL, N'Paula Ferrer', NULL, 10),
        (24, 7, '2026-12-11T09:30:00.000', 10, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (25, 7, '2026-12-11T10:30:00.000', 10, N'estado', N'Estado: En proceso → Resuelta.', N'En proceso', N'Resuelta', NULL, NULL),
        (26, 8, '2026-12-12T14:10:00.000', 2, N'creacion', N'Incidencia creada por Laura Gómez.', NULL, N'Nueva', NULL, NULL),
        (27, 8, '2026-12-12T14:30:00.000', 8, N'asignacion', N'Asignada a Diego Salinas. Motivo: Sugerido: especialidad en hardware y equipamiento · nivel N1 · carga 0/5', NULL, N'Diego Salinas', NULL, 9),
        (28, 8, '2026-12-13T09:40:00.000', 9, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (29, 9, '2026-12-13T16:00:00.000', 7, N'creacion', N'Incidencia creada por Javier Ortega.', NULL, N'Nueva', NULL, NULL),
        (30, 9, '2026-12-13T16:20:00.000', 8, N'asignacion', N'Asignada a Paula Ferrer. Motivo: Sugerido: especialidad en software y aplicaciones · nivel N1 · carga 1/5', NULL, N'Paula Ferrer', NULL, 10),
        (31, 9, '2026-12-14T09:00:00.000', 10, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (32, 17, '2026-12-14T09:10:00.000', 3, N'creacion', N'Incidencia creada por Carlos Ruiz.', NULL, N'Nueva', NULL, NULL),
        (33, 17, '2026-12-14T09:25:00.000', 8, N'asignacion', N'Asignada a Paula Ferrer. Motivo: Sugerido: especialidad en software y aplicaciones · nivel N1 · carga 0/5', NULL, N'Paula Ferrer', NULL, 10),
        (34, 17, '2026-12-14T11:00:00.000', 10, N'escalado', N'Escalada de N1 a N2 por Paula Ferrer. Motivo: El fallo afecta a la integración con el ERP, fuera de mi alcance.', N'N1', N'N2', 10, NULL),
        (35, 9, '2026-12-14T11:20:00.000', 10, N'estado', N'Estado: En proceso → Resuelta.', N'En proceso', N'Resuelta', NULL, NULL),
        (36, 17, '2026-12-14T11:30:00.000', 8, N'asignacion', N'Asignada a Andrés Molina. Motivo: Nivel N2 con especialidad en software.', NULL, N'Andrés Molina', NULL, 11),
        (37, 9, '2026-12-14T15:30:00.000', 7, N'estado', N'Estado: Resuelta → Cerrada. El usuario confirmó la solución y valoró el servicio.', N'Resuelta', N'Cerrada', NULL, NULL),
        (38, 10, '2026-12-15T08:45:00.000', 4, N'creacion', N'Incidencia creada por Elena Navarro.', NULL, N'Nueva', NULL, NULL),
        (39, 10, '2026-12-15T09:00:00.000', 8, N'asignacion', N'Asignada a Diego Salinas. Motivo: Sugerido: especialidad en redes y conectividad · nivel N1 · carga 0/5', NULL, N'Diego Salinas', NULL, 9),
        (40, 17, '2026-12-15T09:00:00.000', 11, N'escalado', N'Escalada de N2 a N3 por Andrés Molina. Motivo: El problema está en el middleware de integración y requiere acceso al servidor de aplicaciones.', N'N2', N'N3', 11, NULL),
        (41, 10, '2026-12-15T09:20:00.000', 9, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (42, 17, '2026-12-15T09:30:00.000', 8, N'asignacion', N'Asignada a Irene Castaño. Motivo: Único nivel N3 disponible con especialidad en software.', NULL, N'Irene Castaño', NULL, 12),
        (43, 17, '2026-12-15T10:00:00.000', 12, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (44, 13, '2026-12-15T10:05:00.000', 6, N'creacion', N'Incidencia creada por Sofía Herrera.', NULL, N'Nueva', NULL, NULL),
        (45, 13, '2026-12-15T10:20:00.000', 8, N'asignacion', N'Asignada a Paula Ferrer. Motivo: Sugerido: especialidad en software y aplicaciones · nivel N1 · carga 1/5', NULL, N'Paula Ferrer', NULL, 10),
        (46, 13, '2026-12-15T10:40:00.000', 10, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (47, 13, '2026-12-15T12:00:00.000', 10, N'estado', N'Estado: En proceso → Pendiente del usuario. A la espera de la versión de Office instalada.', N'En proceso', N'Pendiente del usuario', NULL, NULL),
        (48, 10, '2026-12-15T13:15:00.000', 9, N'escalado', N'Escalada de N1 a N2 por Diego Salinas. Motivo: Las caídas parecen venir del concentrador de Valencia, no del equipo del usuario.', N'N1', N'N2', 9, NULL),
        (49, 16, '2026-12-16T08:20:00.000', 2, N'creacion', N'Incidencia creada por Laura Gómez.', NULL, N'Nueva', NULL, NULL),
        (50, 16, '2026-12-16T08:35:00.000', 8, N'asignacion', N'Asignada a Paula Ferrer. Motivo: Sugerido: especialidad en cuentas y permisos · nivel N1 · carga 1/5', NULL, N'Paula Ferrer', NULL, 10),
        (51, 16, '2026-12-16T08:50:00.000', 10, N'estado', N'Estado: Asignada → En proceso.', N'Asignada', N'En proceso', NULL, NULL),
        (52, 14, '2026-12-16T09:00:00.000', 6, N'creacion', N'Incidencia creada por Sofía Herrera.', NULL, N'Nueva', NULL, NULL),
        (53, 14, '2026-12-16T09:20:00.000', 8, N'asignacion', N'Asignada a Diego Salinas. Motivo: Sugerido: especialidad en hardware y equipamiento · nivel N1 · carga 1/5', NULL, N'Diego Salinas', NULL, 9),
        (54, 11, '2026-12-16T10:15:00.000', 3, N'creacion', N'Incidencia creada por Carlos Ruiz.', NULL, N'Nueva', NULL, NULL),
        (55, 15, '2026-12-16T11:30:00.000', 4, N'creacion', N'Incidencia creada por Elena Navarro.', NULL, N'Nueva', NULL, NULL),
        (56, 15, '2026-12-16T11:50:00.000', 8, N'asignacion', N'Asignada a Diego Salinas. Motivo: Sugerido: especialidad en hardware y equipamiento · nivel N1 · carga 2/5', NULL, N'Diego Salinas', NULL, 9),
        (57, 12, '2026-12-16T12:40:00.000', 2, N'creacion', N'Incidencia creada por Laura Gómez.', NULL, N'Nueva', NULL, NULL);
    SET IDENTITY_INSERT dbo.historial_incidencias OFF;

    INSERT INTO dbo.versiones_esquema (version, descripcion)
        VALUES (3, N'Datos de demostración (03_datos_demo.sql)');

    COMMIT TRANSACTION;
    PRINT N'Datos de demostración cargados: 12 usuarios, 20 equipos, 17 incidencias.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO
