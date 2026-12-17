// ==========================================
// DATOS COMPARTIDOS DE SOPORTE (ALMACENAMIENTO PROVISIONAL)
// Catálogos, incidencias, comentarios, historial, asignación,
// escalado y cambios de estado. Lo usan admin, técnico y responsable.
// Requiere usuarios.js cargado antes.
// ==========================================

const CLAVE_INCIDENCIAS = "pompom_incidencias";
const CLAVE_COMENTARIOS = "pompom_comentarios";
const CLAVE_HISTORIAL = "pompom_historial";

// ---------- Catálogos ----------

const ESTADOS = [
    "Nueva",
    "Pendiente de asignación",
    "Asignada",
    "En proceso",
    "Pendiente del usuario",
    "Escalada",
    "Resuelta",
    "Cerrada"
];

// Estados en los que la incidencia cuenta como carga del técnico
const ESTADOS_ACTIVOS = ["Asignada", "En proceso", "Pendiente del usuario"];
// Estados en los que espera que el responsable la asigne
const ESTADOS_SIN_ASIGNAR = ["Nueva", "Pendiente de asignación", "Escalada"];
const ESTADOS_FINALES = ["Resuelta", "Cerrada"];

// Grupos de estados que usan las tarjetas de resumen y los filtros
const GRUPOS_ESTADO = {
    "grupo:sin-asignar": ESTADOS_SIN_ASIGNAR,
    "grupo:en-curso": ESTADOS_ACTIVOS,
    "grupo:finalizadas": ESTADOS_FINALES
};

// filtro: "Todas", un estado concreto o un grupo ("grupo:...")
function estadoCoincide(estado, filtro) {
    if (!filtro || filtro === "Todas") return true;
    if (GRUPOS_ESTADO[filtro]) return GRUPOS_ESTADO[filtro].includes(estado);
    return estado === filtro;
}

const CLASES_ESTADO = {
    "Nueva": "estado-nueva",
    "Pendiente de asignación": "estado-sin-asignar",
    "Asignada": "estado-asignada",
    "En proceso": "estado-proceso",
    "Pendiente del usuario": "estado-espera-usuario",
    "Escalada": "estado-escalada",
    "Resuelta": "estado-resuelta",
    "Cerrada": "estado-cerrada"
};

// Transiciones que puede hacer el técnico sobre sus propias incidencias.
// Escalar, asignar y cerrar tienen sus propias acciones.
const TRANSICIONES_TECNICO = {
    "Asignada": ["En proceso"],
    "En proceso": ["Pendiente del usuario", "Resuelta"],
    "Pendiente del usuario": ["En proceso", "Resuelta"]
};

const NIVELES = ["N1", "N2", "N3"];
const NOMBRES_AREAS_DATOS = {
    hardware: "Hardware y equipamiento",
    software: "Software y aplicaciones",
    redes: "Redes y conectividad",
    cuentas: "Cuentas y permisos",
    proveedores: "Avisos de proveedores"
};
const PRIORIDADES = ["Alta", "Media", "Baja"];
const PESO_PRIORIDAD = { "Alta": 0, "Media": 1, "Baja": 2 };

// ---------- Almacenamiento ----------

function leerLista(clave) {
    try {
        const datos = localStorage.getItem(clave);
        const lista = datos ? JSON.parse(datos) : [];
        return Array.isArray(lista) ? lista : [];
    } catch (error) {
        console.error("Datos corruptos en " + clave + ":", error);
        return [];
    }
}

function obtenerIncidenciasDatos() { return leerLista(CLAVE_INCIDENCIAS); }
function guardarIncidenciasDatos(lista) { localStorage.setItem(CLAVE_INCIDENCIAS, JSON.stringify(lista)); }
function obtenerComentarios() { return leerLista(CLAVE_COMENTARIOS); }
function guardarComentarios(lista) { localStorage.setItem(CLAVE_COMENTARIOS, JSON.stringify(lista)); }
function obtenerHistorial() { return leerLista(CLAVE_HISTORIAL); }
function guardarHistorial(lista) { localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista)); }

function siguienteId(lista) {
    return lista.length ? Math.max(...lista.map(x => x.id || 0)) + 1 : 1;
}

function buscarIncidencia(codigo) {
    return obtenerIncidenciasDatos().find(i => i.codigo === codigo) || null;
}

function nombreUsuarioPorId(id) {
    if (id === null || id === undefined) return "—";
    const u = obtenerUsuarios().find(x => x.id === id);
    return u ? u.nombre_completo : "Usuario " + id;
}

function nombreAreaDatos(clave) {
    return NOMBRES_AREAS_DATOS[clave] || clave || "—";
}

function formatearFechaHora(iso) {
    if (!iso) return "—";
    const f = new Date(iso);
    if (isNaN(f)) return "—";
    return f.toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" });
}

function formatearFecha(iso) {
    if (!iso) return "—";
    const f = new Date(iso);
    if (isNaN(f)) return "—";
    return f.toLocaleDateString("es-ES");
}

// Texto seguro para insertar en HTML
function escaparHTML(texto) {
    return String(texto === null || texto === undefined ? "" : texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// ---------- Técnicos y carga ----------

function obtenerTecnicos(soloActivos) {
    return obtenerUsuarios().filter(u =>
        u.rol === "tecnico" && (!soloActivos || u.activo)
    );
}

function incidenciasActivasDeTecnico(tecnicoId) {
    return obtenerIncidenciasDatos().filter(i =>
        i.tecnico_asignado_id === tecnicoId && ESTADOS_ACTIVOS.includes(i.estado)
    );
}

function cargaDeTecnico(tecnicoId) {
    return incidenciasActivasDeTecnico(tecnicoId).length;
}

function nivelNumero(nivel) {
    const n = NIVELES.indexOf(nivel);
    return n < 0 ? 1 : n + 1;
}

// Un técnico puede recibir una incidencia si está activo, disponible,
// tiene nivel suficiente, la especialidad del área y no supera su límite.
function motivoNoApto(tecnico, incidencia) {
    if (!tecnico.activo) return "cuenta inactiva";
    if (!tecnico.disponible) return "no disponible";
    if (nivelNumero(tecnico.nivel_soporte) < nivelNumero(incidencia.nivel_soporte)) {
        return "nivel insuficiente (" + tecnico.nivel_soporte + " < " + incidencia.nivel_soporte + ")";
    }
    if (incidencia.area !== "proveedores" && !(tecnico.especialidades || []).includes(incidencia.area)) {
        return "sin especialidad en " + nombreAreaDatos(incidencia.area).toLowerCase();
    }
    if (cargaDeTecnico(tecnico.id) >= (tecnico.max_tickets || 0)) return "carga completa";
    return null;
}

// Devuelve los técnicos ordenados de más a menos recomendable,
// con el motivo por el que no son aptos si es el caso.
function evaluarTecnicos(incidencia) {
    return obtenerTecnicos(true).map(t => {
        const carga = cargaDeTecnico(t.id);
        const max = t.max_tickets || 0;
        return {
            tecnico: t,
            carga: carga,
            max: max,
            ratio: max ? carga / max : 1,
            noApto: motivoNoApto(t, incidencia)
        };
    }).sort((a, b) => {
        if (!!a.noApto !== !!b.noApto) return a.noApto ? 1 : -1;
        // Prefiere el nivel más cercano al necesario y la menor carga relativa
        const da = nivelNumero(a.tecnico.nivel_soporte) - nivelNumero(incidencia.nivel_soporte);
        const db = nivelNumero(b.tecnico.nivel_soporte) - nivelNumero(incidencia.nivel_soporte);
        if (da !== db) return da - db;
        if (a.ratio !== b.ratio) return a.ratio - b.ratio;
        return a.tecnico.nombre_completo.localeCompare(b.tecnico.nombre_completo, "es");
    });
}

function sugerirTecnico(incidencia) {
    const mejor = evaluarTecnicos(incidencia).find(e => !e.noApto);
    return mejor || null;
}

function motivoSugerencia(evaluacion, incidencia) {
    return "Sugerido: especialidad en " + nombreAreaDatos(incidencia.area).toLowerCase() +
        " · nivel " + evaluacion.tecnico.nivel_soporte +
        " · carga " + evaluacion.carga + "/" + evaluacion.max;
}

// ---------- Historial y comentarios ----------

function registrarHistorial(codigo, actorId, tipo, detalle, de, a) {
    const lista = obtenerHistorial();
    lista.push({
        id: siguienteId(lista),
        codigo: codigo,
        fecha: new Date().toISOString(),
        actor_id: actorId,
        tipo: tipo,
        detalle: detalle,
        de: de === undefined ? null : de,
        a: a === undefined ? null : a
    });
    guardarHistorial(lista);
}

function historialDe(codigo) {
    return obtenerHistorial()
        .filter(h => h.codigo === codigo)
        .sort((a, b) => new Date(a.fecha) - new Date(b.fecha) || a.id - b.id);
}

// tipo: "publico" (lo ve el solicitante) o "interno" (solo el equipo de soporte)
function añadirComentario(codigo, autorId, tipo, texto) {
    const limpio = String(texto || "").trim();
    if (!limpio) return null;
    const lista = obtenerComentarios();
    const comentario = {
        id: siguienteId(lista),
        codigo: codigo,
        autor_id: autorId,
        tipo: tipo === "interno" ? "interno" : "publico",
        texto: limpio.slice(0, 1000),
        fecha: new Date().toISOString()
    };
    lista.push(comentario);
    guardarComentarios(lista);
    return comentario;
}

// El solicitante solo recibe los comentarios públicos
function comentariosDe(codigo, incluirInternos) {
    return obtenerComentarios()
        .filter(c => c.codigo === codigo && (incluirInternos || c.tipo === "publico"))
        .sort((a, b) => new Date(a.fecha) - new Date(b.fecha) || a.id - b.id);
}

// ---------- Operaciones sobre incidencias ----------
// Todas devuelven { ok: true } o { ok: false, error: "mensaje" }

function modificarIncidencia(codigo, cambios) {
    const lista = obtenerIncidenciasDatos();
    const indice = lista.findIndex(i => i.codigo === codigo);
    if (indice < 0) return null;
    lista[indice] = Object.assign({}, lista[indice], cambios, {
        fecha_actualizacion: new Date().toISOString()
    });
    guardarIncidenciasDatos(lista);
    return lista[indice];
}

function asignarIncidencia(codigo, tecnicoId, actorId, motivo) {
    const incidencia = buscarIncidencia(codigo);
    const tecnico = obtenerUsuarios().find(u => u.id === tecnicoId && u.rol === "tecnico");
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (!tecnico) return { ok: false, error: "El técnico seleccionado no existe." };
    if (ESTADOS_FINALES.includes(incidencia.estado)) {
        return { ok: false, error: "No se puede asignar una incidencia resuelta o cerrada." };
    }
    const noApto = motivoNoApto(tecnico, incidencia);
    if (noApto && tecnicoId !== incidencia.tecnico_asignado_id) {
        return { ok: false, error: tecnico.nombre_completo + " no puede recibirla: " + noApto + "." };
    }
    const previo = incidencia.tecnico_asignado_id;
    const motivoTexto = String(motivo || "").trim() || "Sin motivo indicado.";
    if (previo === tecnicoId && incidencia.estado === "Asignada") {
        return { ok: false, error: "Ya está asignada a " + tecnico.nombre_completo + "." };
    }

    // Cambia el estado de la incidencia a Asignada y mantiene el estado
    // anterior en el historial para poder reconstruir lo ocurrido.
    const estadoAnterior = incidencia.estado;
    modificarIncidencia(codigo, {
        tecnico_asignado_id: tecnicoId,
        estado: "Asignada"
    });

    if (previo && previo !== tecnicoId) {
        registrarHistorial(codigo, actorId, "reasignacion",
            "Reasignada de " + nombreUsuarioPorId(previo) + " a " + tecnico.nombre_completo + ". Motivo: " + motivoTexto,
            nombreUsuarioPorId(previo), tecnico.nombre_completo);
    } else {
        registrarHistorial(codigo, actorId, "asignacion",
            "Asignada a " + tecnico.nombre_completo + ". Motivo: " + motivoTexto,
            null, tecnico.nombre_completo);
    }
    if (estadoAnterior !== "Asignada" && previo && previo !== tecnicoId) {
        registrarHistorial(codigo, actorId, "estado",
            "Estado: " + estadoAnterior + " → Asignada.", estadoAnterior, "Asignada");
    }
    return { ok: true };
}

// Cambios de estado permitidos para el técnico asignado.
function cambiarEstadoTecnico(codigo, nuevoEstado, actorId, datos) {
    datos = datos || {};
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (incidencia.tecnico_asignado_id !== actorId) {
        return { ok: false, error: "Esta incidencia no está asignada a tu usuario." };
    }
    const permitidos = TRANSICIONES_TECNICO[incidencia.estado] || [];
    if (!permitidos.includes(nuevoEstado)) {
        return { ok: false, error: "No se puede pasar de «" + incidencia.estado + "» a «" + nuevoEstado + "»." };
    }
    const cambios = { estado: nuevoEstado };
    if (nuevoEstado === "Resuelta") {
        const diagnostico = String(datos.diagnostico || incidencia.diagnostico || "").trim();
        const respuesta = String(datos.respuesta_soporte || incidencia.respuesta_soporte || "").trim();
        if (!diagnostico || !respuesta) {
            return { ok: false, error: "Para resolver hay que indicar diagnóstico y respuesta para el solicitante." };
        }
        cambios.fecha_resolucion = new Date().toISOString();
    }
    if (nuevoEstado === "Pendiente del usuario" && !comentariosPublicosDelTecnico(codigo, actorId)) {
        return { ok: false, error: "Para pedir información añade antes un comentario público al solicitante." };
    }
    const anterior = incidencia.estado;
    modificarIncidencia(codigo, cambios);
    registrarHistorial(codigo, actorId, "estado",
        "Estado: " + anterior + " → " + nuevoEstado + ".", anterior, nuevoEstado);
    return { ok: true };
}

function comentariosPublicosDelTecnico(codigo, tecnicoId) {
    return obtenerComentarios().some(c =>
        c.codigo === codigo && c.autor_id === tecnicoId && c.tipo === "publico"
    );
}

// El técnico escala a un nivel superior: libera la incidencia y vuelve
// a la cola del responsable con el nivel requerido más alto.
function escalarIncidencia(codigo, actorId, nivelDestino, motivo) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (incidencia.tecnico_asignado_id !== actorId) {
        return { ok: false, error: "Esta incidencia no está asignada a tu usuario." };
    }
    if (!ESTADOS_ACTIVOS.includes(incidencia.estado)) {
        return { ok: false, error: "Solo se pueden escalar incidencias activas." };
    }
    if (!NIVELES.includes(nivelDestino) || nivelNumero(nivelDestino) <= nivelNumero(incidencia.nivel_soporte)) {
        return { ok: false, error: "El nivel de destino debe ser superior al actual (" + incidencia.nivel_soporte + ")." };
    }
    const motivoTexto = String(motivo || "").trim();
    if (motivoTexto.length < 10) {
        return { ok: false, error: "Explica el motivo del escalado (mínimo 10 caracteres)." };
    }
    const nivelAnterior = incidencia.nivel_soporte;
    modificarIncidencia(codigo, {
        estado: "Escalada",
        tecnico_asignado_id: null,
        nivel_soporte: nivelDestino
    });
    registrarHistorial(codigo, actorId, "escalado",
        "Escalada de " + nivelAnterior + " a " + nivelDestino + " por " + nombreUsuarioPorId(actorId) + ". Motivo: " + motivoTexto,
        nivelAnterior, nivelDestino);
    return { ok: true };
}

function cambiarPrioridad(codigo, prioridad, actorId) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (!PRIORIDADES.includes(prioridad)) return { ok: false, error: "Prioridad no válida." };
    if (incidencia.prioridad === prioridad) return { ok: true };
    const anterior = incidencia.prioridad;
    modificarIncidencia(codigo, { prioridad: prioridad });
    registrarHistorial(codigo, actorId, "prioridad",
        "Prioridad: " + anterior + " → " + prioridad + ".", anterior, prioridad);
    return { ok: true };
}

// El responsable pasa una incidencia a «Pendiente de asignación»
// cuando está bloqueada a la espera de información o decisión.
function aplazarAsignacion(codigo, actorId, motivo) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (!["Nueva", "Escalada"].includes(incidencia.estado)) {
        return { ok: false, error: "Solo se puede aplazar una incidencia nueva o escalada." };
    }
    const motivoTexto = String(motivo || "").trim();
    if (!motivoTexto) return { ok: false, error: "Indica por qué se aplaza la asignación." };
    const anterior = incidencia.estado;
    modificarIncidencia(codigo, { estado: "Pendiente de asignación" });
    registrarHistorial(codigo, actorId, "estado",
        "Estado: " + anterior + " → Pendiente de asignación. " + motivoTexto, anterior, "Pendiente de asignación");
    return { ok: true };
}

// Cierra una incidencia resuelta (la responsable puede hacerlo sin valoración,
// el solicitante cerrará con valoración desde su portal más adelante).
function cerrarIncidencia(codigo, actorId) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (incidencia.estado !== "Resuelta") {
        return { ok: false, error: "Solo se puede cerrar una incidencia resuelta." };
    }
    modificarIncidencia(codigo, { estado: "Cerrada" });
    registrarHistorial(codigo, actorId, "estado",
        "Estado: Resuelta → Cerrada. Cerrada por " + nombreUsuarioPorId(actorId) + ".", "Resuelta", "Cerrada");
    return { ok: true };
}

// Guarda diagnóstico, respuesta pública y notas internas sin cambiar de estado
function guardarTextosTecnico(codigo, actorId, textos) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (incidencia.tecnico_asignado_id !== actorId) {
        return { ok: false, error: "Esta incidencia no está asignada a tu usuario." };
    }
    const nuevos = {
        diagnostico: String(textos.diagnostico || "").trim().slice(0, 1500),
        respuesta_soporte: String(textos.respuesta_soporte || "").trim().slice(0, 1500),
        notas_internas: String(textos.notas_internas || "").trim().slice(0, 1500)
    };
    const hayCambios = Object.keys(nuevos).some(k => (incidencia[k] || "") !== nuevos[k]);
    if (!hayCambios) return { ok: true, sinCambios: true };
    modificarIncidencia(codigo, nuevos);
    registrarHistorial(codigo, actorId, "edicion", "Actualizados diagnóstico, respuesta o notas.", null, null);
    return { ok: true };
}

// El administrador puede mover la incidencia a cualquier estado, pero con
// las mismas reglas de coherencia que el resto del equipo, y queda en el historial.
function cambiarEstadoAdmin(codigo, nuevoEstado, actorId) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (!ESTADOS.includes(nuevoEstado)) return { ok: false, error: "Estado no válido." };
    if (incidencia.estado === nuevoEstado) return { ok: true, sinCambios: true };

    // Los estados de trabajo necesitan un técnico; la asignación la hace la responsable
    if (ESTADOS_ACTIVOS.includes(nuevoEstado) && !incidencia.tecnico_asignado_id) {
        return {
            ok: false,
            error: "Para pasar a «" + nuevoEstado + "» la incidencia necesita un técnico asignado. Asígnalo desde el panel de la responsable."
        };
    }
    if (nuevoEstado === "Resuelta" && incidencia.tipo !== "aviso_proveedor" &&
        !String(incidencia.respuesta_soporte || "").trim()) {
        return { ok: false, error: "Para resolver, escribe y guarda antes la respuesta para el solicitante." };
    }

    const anterior = incidencia.estado;
    const cambios = { estado: nuevoEstado };
    const tecnicoPrevio = incidencia.tecnico_asignado_id;

    // Volver a la cola de asignación libera al técnico
    if (ESTADOS_SIN_ASIGNAR.includes(nuevoEstado) && tecnicoPrevio) {
        cambios.tecnico_asignado_id = null;
    }
    if (ESTADOS_FINALES.includes(nuevoEstado)) {
        if (!incidencia.fecha_resolucion) cambios.fecha_resolucion = new Date().toISOString();
    } else {
        // Reabrir anula la fecha de resolución
        cambios.fecha_resolucion = null;
    }

    modificarIncidencia(codigo, cambios);
    registrarHistorial(codigo, actorId, "estado",
        "Estado: " + anterior + " → " + nuevoEstado + " (administración).", anterior, nuevoEstado);
    if (cambios.tecnico_asignado_id === null) {
        registrarHistorial(codigo, actorId, "reasignacion",
            "Se libera a " + nombreUsuarioPorId(tecnicoPrevio) + " al volver a la cola de asignación.",
            nombreUsuarioPorId(tecnicoPrevio), null);
    }
    return { ok: true };
}

// El solicitante responde desde su portal. Si el técnico esperaba su
// respuesta, la incidencia vuelve automáticamente a «En proceso».
function comentarioSolicitante(codigo, usuarioId, texto) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia || incidencia.usuario_id !== usuarioId) {
        return { ok: false, error: "No se ha encontrado la incidencia." };
    }
    if (ESTADOS_FINALES.includes(incidencia.estado)) {
        return { ok: false, error: "La incidencia ya está resuelta o cerrada." };
    }
    const c = añadirComentario(codigo, usuarioId, "publico", texto);
    if (!c) return { ok: false, error: "Escribe un comentario." };
    registrarHistorial(codigo, usuarioId, "comentario", "Comentario del solicitante añadido.", null, null);

    if (incidencia.estado === "Pendiente del usuario") {
        modificarIncidencia(codigo, { estado: "En proceso" });
        registrarHistorial(codigo, usuarioId, "estado",
            "Estado: Pendiente del usuario → En proceso (el solicitante ha respondido).",
            "Pendiente del usuario", "En proceso");
    }
    return { ok: true };
}

// El solicitante valora una incidencia resuelta, lo que la cierra.
function valorarIncidencia(codigo, usuarioId, puntuacion, comentario) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia || incidencia.usuario_id !== usuarioId) {
        return { ok: false, error: "No se ha encontrado la incidencia." };
    }
    if (incidencia.estado !== "Resuelta") {
        return { ok: false, error: "Solo se pueden valorar incidencias resueltas." };
    }
    if (incidencia.valoracion) return { ok: false, error: "Esta incidencia ya está valorada." };
    const nota = parseInt(puntuacion, 10);
    if (!(nota >= 1 && nota <= 5)) return { ok: false, error: "Elige una puntuación del 1 al 5." };

    modificarIncidencia(codigo, {
        estado: "Cerrada",
        valoracion: {
            puntuacion: nota,
            comentario: String(comentario || "").trim().slice(0, 500),
            fecha: new Date().toISOString()
        }
    });
    registrarHistorial(codigo, usuarioId, "valoracion",
        "Valorada por el solicitante con " + nota + "/5.", null, String(nota));
    registrarHistorial(codigo, usuarioId, "estado",
        "Estado: Resuelta → Cerrada (tras la valoración del solicitante).", "Resuelta", "Cerrada");
    return { ok: true };
}

// Horas desde la creación (para marcar incidencias antiguas)
function horasDesde(iso) {
    const f = new Date(iso);
    return isNaN(f) ? 0 : (Date.now() - f.getTime()) / 3600000;
}
