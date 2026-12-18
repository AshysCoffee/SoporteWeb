/* ==========================================================================
   01_crear_bd.sql
   Crea la base de datos del Soporte Técnico Pompom.
   Se ejecuta una sola vez por servidor. Si la base ya existe, no hace nada.

   Ejecución:
     sqlcmd -S .\SQLEXPRESS -E -C -i database\01_crear_bd.sql
   ========================================================================== */

IF DB_ID(N'PompomSoporte') IS NULL
BEGIN
    -- Modern_Spanish_CI_AS: ordena en español y no distingue mayúsculas
    -- en búsquedas («laura» encuentra «Laura»). Distingue acentos.
    CREATE DATABASE PompomSoporte COLLATE Modern_Spanish_CI_AS;
    PRINT N'Base de datos PompomSoporte creada.';
END
ELSE
    PRINT N'La base de datos PompomSoporte ya existía: no se ha tocado.';
GO

USE PompomSoporte;
GO

-- Sin caché de identidad: tras reiniciar el servidor, los id no saltan
-- de 1.000 en 1.000. Así los códigos POM-XXXX siguen siendo correlativos.
ALTER DATABASE SCOPED CONFIGURATION SET IDENTITY_CACHE = OFF;
GO
