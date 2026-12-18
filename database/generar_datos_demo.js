// ==========================================
// Genera database/03_datos_demo.sql a partir de public/pompom-mockdata.json
//
//   node database/generar_datos_demo.js
//
// Convierte los datos de prueba del frontend al modelo relacional:
//   - contraseñas → password_hash con scrypt (módulo crypto de Node)
//   - códigos de equipo, áreas, estados... → claves foráneas
//   - valoración anidada → tres columnas
//   - nombres en el historial → id de técnico
// Si algún dato no encaja, se detiene y dice cuál.
// ==========================================

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RAIZ = path.join(__dirname, "..");
const ORIGEN = path.join(RAIZ, "public", "pompom-mockdata.json");
const DESTINO = path.join(__dirname, "03_datos_demo.sql");

const datos = JSON.parse(fs.readFileSync(ORIGEN, "utf8"));

// ---------- Catálogos (mismos id que 02_tablas.sql) ----------
const ROLES = { admin: 1, responsable: 2, tecnico: 3, empleado: 4, cliente: 5 };
const ESTADOS = {
    "Nueva": 1, "Pendiente de asignación": 2, "Asignada": 3, "En proceso": 4,
    "Pendiente del usuario": 5, "Escalada": 6, "Resuelta": 7, "Cerrada": 8
};
const AREAS = { hardware: 1, software: 2, redes: 3, cuentas: 4, proveedores: 5 };
const PRIORIDADES = { "Alta": 1, "Media": 2, "Baja": 3 };
const NIVELES = { N1: 1, N2: 2, N3: 3 };
const TIPOS_EQUIPO = {
    "Sobremesa": 1, "Portátil": 2, "Monitor": 3, "Impresora": 4,
    "Servidor": 5, "Red": 6, "Periférico": 7, "Móvil": 8
};
const ESTADOS_EQUIPO = { "En uso": 1, "En almacén": 2, "En reparación": 3, "Retirado": 4 };
const PROPIEDADES = { "Empresa": 1, "Personal": 2, "Cliente": 3 };
// Igual que SLA_POR_DEFECTO en datos.js y que las filas iniciales de dbo.sla
const SLA = { "Alta": [2, 24], "Media": [8, 72], "Baja": [24, 120] };

// ---------- Utilidades ----------
function fallo(mensaje) {
    console.error("ERROR: " + mensaje);
    process.exit(1);
}

function buscar(catalogo, valor, que) {
    if (!(valor in catalogo)) fallo(que + " desconocido: «" + valor + "»");
    return catalogo[valor];
}

// Texto SQL Unicode; vacío o ausente → NULL
function txt(valor) {
    if (valor === null || valor === undefined) return "NULL";
    const s = String(valor).trim();
    return s === "" ? "NULL" : "N'" + s.replace(/'/g, "''") + "'";
}

function num(valor) {
    return valor === null || valor === undefined || valor === "" ? "NULL" : String(Number(valor));
}

function bit(valor) {
    return valor ? "1" : "0";
}

// ISO 8601 en UTC → literal DATETIME2 sin la Z
function fecha(iso) {
    if (!iso) return "NULL";
    const d = new Date(iso);
    if (isNaN(d)) fallo("fecha no válida: " + iso);
    return "'" + d.toISOString().replace("Z", "") + "'";
}

function soloDia(valor) {
    if (!valor) return "NULL";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) fallo("fecha de adquisición no válida: " + valor);
    return "'" + valor + "'";
}

function sumarHoras(iso, horas) {
    return new Date(new Date(iso).getTime() + horas * 3600000).toISOString();
}

// Formato: scrypt$N$r$p$sal$hash (base64). El backend verifica con crypto.scrypt
function hashPassword(password) {
    const N = 16384, r = 8, p = 1;
    const sal = crypto.randomBytes(16);
    const hash = crypto.scryptSync(password, sal, 64, { N: N, r: r, p: p });
    return ["scrypt", N, r, p, sal.toString("base64"), hash.toString("base64")].join("$");
}

function numeroDeCodigo(codigo) {
    const m = /^POM-(\d{4,})$/.exec(codigo);
    if (!m) fallo("código de incidencia no válido: " + codigo);
    return parseInt(m[1], 10);
}

// Inserta varias filas por sentencia (SQL Server admite hasta 1.000)
function insertar(tabla, columnas, filas) {
    if (!filas.length) return "";
    const bloques = [];
    for (let i = 0; i < filas.length; i += 200) {
        bloques.push(
            "    INSERT INTO dbo." + tabla + " (" + columnas.join(", ") + ") VALUES\n" +
            filas.slice(i, i + 200).map(f => "        (" + f.join(", ") + ")").join(",\n") + ";"
        );
    }
    return bloques.join("\n") + "\n";
}

function conIdentidad(tabla, sql) {
    if (!sql) return "";
    return "    SET IDENTITY_INSERT dbo." + tabla + " ON;\n" + sql +
        "    SET IDENTITY_INSERT dbo." + tabla + " OFF;\n";
}

// ---------- Sedes ----------
// Las del catálogo del JSON (con su estado) y, por si acaso, las que usen
// usuarios o equipos sin estar en él
const sedesCatalogo = (datos.sedes || []).map(s => typeof s === "string" ? { nombre: s, activa: true } : s);
const nombresSede = [...new Set(
    sedesCatalogo.map(s => s.nombre).concat(datos.usuarios.map(u => u.sede), datos.equipos.map(e => e.sede))
        .map(s => String(s || "").trim()).filter(Boolean)
)];
const sedeActiva = nombre => (sedesCatalogo.find(s => s.nombre === nombre) || { activa: true }).activa !== false;
const SEDES = {};
nombresSede.forEach((nombre, i) => { SEDES[nombre] = i + 1; });
const sedeId = s => (String(s || "").trim() ? String(SEDES[String(s).trim()]) : "NULL");

// ---------- Usuarios y perfiles de técnico ----------
const usuariosPorId = new Map(datos.usuarios.map(u => [u.id, u]));
const idPorNombre = new Map(datos.usuarios.map(u => [u.nombre_completo, u.id]));

const filasUsuarios = datos.usuarios.map(u => {
    if (!u.password_provisional) fallo("el usuario " + u.id + " no tiene contraseña de prueba");
    if (!String(u.sede || "").trim()) fallo("el usuario " + u.id + " no tiene sede");
    return [
        u.id, txt(u.nombre_completo), txt(u.email_empresa), txt(u.telefono_empresa),
        txt(u.empresa), sedeId(u.sede), txt(u.seccion), txt(u.puesto),
        buscar(ROLES, u.rol, "rol"), bit(u.activo !== false),
        txt(hashPassword(u.password_provisional)), bit(u.debe_cambiar_password),
        fecha(u.fecha_creacion), fecha(u.fecha_actualizacion || u.fecha_creacion), fecha(u.ultimo_acceso)
    ];
});

const tecnicos = datos.usuarios.filter(u => u.rol === "tecnico");
const filasPerfiles = tecnicos.map(u => [
    u.id, buscar(NIVELES, u.nivel_soporte || "N1", "nivel"),
    num(u.max_tickets || 5), txt(u.horario), bit(u.disponible !== false)
]);
const filasEspecialidades = [];
const filasCertificaciones = [];
tecnicos.forEach(u => {
    (u.especialidades || []).forEach(a => filasEspecialidades.push([u.id, buscar(AREAS, a, "área")]));
    [...new Set((u.certificaciones || []).map(c => String(c).trim()).filter(Boolean))]
        .forEach(c => filasCertificaciones.push([u.id, txt(c)]));
});

// ---------- Equipos ----------
const equipoPorCodigo = new Map();
const filasEquipos = datos.equipos.map((e, i) => {
    const id = i + 1;
    equipoPorCodigo.set(e.codigo, id);
    if (e.usuario_id && !usuariosPorId.has(e.usuario_id)) {
        fallo("el equipo " + e.codigo + " apunta a un usuario que no existe");
    }
    const propiedad = buscar(PROPIEDADES, e.propiedad || "Empresa", "propiedad de equipo");
    return [
        id, txt(e.codigo), buscar(TIPOS_EQUIPO, e.tipo, "tipo de equipo"), propiedad,
        txt(e.marca), txt(e.modelo), txt(e.numero_serie), txt(e.sistema_operativo),
        txt(e.procesador), num(e.ram_gb), txt(e.almacenamiento),
        e.direccion_ip ? "'" + e.direccion_ip + "'" : "NULL",
        num(e.usuario_id), sedeId(e.sede), buscar(ESTADOS_EQUIPO, e.estado, "estado de equipo"),
        soloDia(e.fecha_adquisicion), txt(e.notas),
        fecha(e.fecha_creacion), fecha(e.fecha_actualizacion || e.fecha_creacion)
    ];
});

// ---------- Incidencias ----------
const incidenciaId = new Map();
const filasIncidencias = datos.incidencias.map(i => {
    const id = numeroDeCodigo(i.codigo);
    if (incidenciaId.has(i.codigo)) fallo("código repetido: " + i.codigo);
    incidenciaId.set(i.codigo, id);

    let equipoId = "NULL";
    if (i.equipo_codigo) {
        if (!equipoPorCodigo.has(i.equipo_codigo)) {
            fallo(i.codigo + " usa el equipo " + i.equipo_codigo + ", que no está en el inventario");
        }
        equipoId = String(equipoPorCodigo.get(i.equipo_codigo));
    }

    let limiteAsignacion = "NULL", limiteResolucion = "NULL";
    if (i.tipo === "incidencia") {
        const plazos = SLA[i.prioridad];
        limiteAsignacion = fecha(sumarHoras(i.fecha_creacion, plazos[0]));
        limiteResolucion = fecha(sumarHoras(i.fecha_creacion, plazos[1]));
    }

    const v = i.valoracion;
    return [
        id, txt(i.tipo), num(i.usuario_id), buscar(AREAS, i.area, "área"),
        buscar(PRIORIDADES, i.prioridad, "prioridad"), buscar(ESTADOS, i.estado, "estado"),
        buscar(NIVELES, i.nivel_soporte || "N1", "nivel"), num(i.tecnico_asignado_id), equipoId,
        txt(i.titulo), txt(i.descripcion), txt(i.diagnostico), txt(i.respuesta_soporte),
        txt(i.notas_internas), txt(i.proveedor_nombre), txt(i.proveedor_contacto),
        limiteAsignacion, limiteResolucion,
        v ? num(v.puntuacion) : "NULL", v ? txt(v.comentario) : "NULL", v ? fecha(v.fecha) : "NULL",
        fecha(i.fecha_creacion), fecha(i.fecha_actualizacion || i.fecha_creacion), fecha(i.fecha_resolucion)
    ];
});

function idIncidencia(codigo, que) {
    if (!incidenciaId.has(codigo)) fallo(que + " apunta a la incidencia " + codigo + ", que no existe");
    return incidenciaId.get(codigo);
}

// ---------- Comentarios ----------
const filasComentarios = datos.comentarios.map(c => [
    c.id, idIncidencia(c.codigo, "el comentario " + c.id), c.autor_id,
    txt(c.tipo), txt(c.texto), fecha(c.fecha)
]);

// ---------- Historial ----------
// En asignaciones y reasignaciones «de» y «a» son nombres: se guarda además
// el id del técnico. En un escalado el técnico que escala queda liberado.
function idTecnicoPorNombre(nombre, h) {
    if (nombre === null || nombre === undefined) return "NULL";
    if (!idPorNombre.has(nombre)) fallo("el historial " + h.id + " nombra a «" + nombre + "», que no es ningún usuario");
    return String(idPorNombre.get(nombre));
}

const filasHistorial = datos.historial.map(h => {
    let anterior = "NULL", nuevo = "NULL";
    if (h.tipo === "asignacion" || h.tipo === "reasignacion") {
        anterior = idTecnicoPorNombre(h.de, h);
        nuevo = idTecnicoPorNombre(h.a, h);
    } else if (h.tipo === "escalado") {
        anterior = num(h.actor_id);
    }
    return [
        h.id, idIncidencia(h.codigo, "el historial " + h.id), fecha(h.fecha), num(h.actor_id),
        txt(h.tipo), txt(h.detalle), txt(h.de), txt(h.a), anterior, nuevo
    ];
});

// ---------- Escribir el script ----------
const sql = `/* ==========================================================================
   03_datos_demo.sql  ·  Versión 3: datos de demostración
   GENERADO por database/generar_datos_demo.js a partir de
   public/pompom-mockdata.json. No editar a mano: cambia el JSON y vuelve
   a generar con  node database/generar_datos_demo.js

   Solo para desarrollo y pruebas. NO se ejecuta en producción.
   Las contraseñas de prueba se guardan cifradas (scrypt).

   Ejecución:
     sqlcmd -S .\\SQLEXPRESS -E -C -b -i database\\03_datos_demo.sql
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

${conIdentidad("sedes", insertar("sedes", ["id", "nombre", "activa"], nombresSede.map((n, i) => [i + 1, txt(n), bit(sedeActiva(n))])))}
${conIdentidad("usuarios", insertar("usuarios", [
    "id", "nombre_completo", "email_empresa", "telefono_empresa", "empresa", "sede_id", "seccion",
    "puesto", "rol_id", "activo", "password_hash", "debe_cambiar_password",
    "fecha_creacion", "fecha_actualizacion", "ultimo_acceso"
], filasUsuarios))}
${insertar("perfiles_tecnico", ["usuario_id", "nivel_soporte_id", "max_tickets", "horario", "disponible"], filasPerfiles)}
${insertar("tecnico_especialidades", ["usuario_id", "area_id"], filasEspecialidades)}
${insertar("tecnico_certificaciones", ["usuario_id", "nombre"], filasCertificaciones)}
${conIdentidad("equipos", insertar("equipos", [
    "id", "codigo", "tipo_equipo_id", "propiedad_id", "marca", "modelo", "numero_serie",
    "sistema_operativo", "procesador", "ram_gb", "almacenamiento", "direccion_ip", "usuario_id",
    "sede_id", "estado_equipo_id", "fecha_adquisicion", "notas", "fecha_creacion", "fecha_actualizacion"
], filasEquipos))}
${conIdentidad("incidencias", insertar("incidencias", [
    "id", "tipo", "usuario_id", "area_id", "prioridad_id", "estado_id", "nivel_soporte_id",
    "tecnico_asignado_id", "equipo_id", "titulo", "descripcion", "diagnostico", "respuesta_soporte",
    "notas_internas", "proveedor_nombre", "proveedor_contacto",
    "fecha_limite_asignacion", "fecha_limite_resolucion",
    "valoracion_puntuacion", "valoracion_comentario", "valoracion_fecha",
    "fecha_creacion", "fecha_actualizacion", "fecha_resolucion"
], filasIncidencias))}
${conIdentidad("comentarios", insertar("comentarios", [
    "id", "incidencia_id", "autor_id", "tipo", "texto", "fecha"
], filasComentarios))}
${conIdentidad("historial_incidencias", insertar("historial_incidencias", [
    "id", "incidencia_id", "fecha", "actor_id", "tipo", "detalle",
    "valor_anterior", "valor_nuevo", "tecnico_anterior_id", "tecnico_nuevo_id"
], filasHistorial))}
    INSERT INTO dbo.versiones_esquema (version, descripcion)
        VALUES (3, N'Datos de demostración (03_datos_demo.sql)');

    COMMIT TRANSACTION;
    PRINT N'Datos de demostración cargados: ${datos.usuarios.length} usuarios, ${datos.equipos.length} equipos, ${datos.incidencias.length} incidencias.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO
`;

fs.writeFileSync(DESTINO, "\ufeff" + sql.replace(/\n{3,}/g, "\n\n"), "utf8");
console.log("Generado " + path.relative(RAIZ, DESTINO) + ": " +
    datos.usuarios.length + " usuarios, " + nombresSede.length + " sedes, " +
    datos.equipos.length + " equipos, " + datos.incidencias.length + " incidencias, " +
    datos.comentarios.length + " comentarios, " + datos.historial.length + " entradas de historial.");
