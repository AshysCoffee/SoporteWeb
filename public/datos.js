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

// ---------- Escalado con ficha de traspaso ----------
// Quien escala deja por escrito qué ha probado, por qué escala y a quién
// afecta, para que el siguiente nivel no repita el diagnóstico.

const IMPACTOS_TRASPASO = [
    "Solo al solicitante",
    "A varias personas",
    "A toda una sede",
    "A toda la empresa o a un cliente entero"
];

// traspaso: { probado, motivo, impacto, adjuntos }
function escalarIncidencia(codigo, actorId, nivelDestino, traspaso) {
    traspaso = traspaso || {};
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
    const probado = String(traspaso.probado || "").trim().slice(0, 1500);
    const motivo = String(traspaso.motivo || "").trim().slice(0, 800);
    const adjuntos = String(traspaso.adjuntos || "").trim().slice(0, 800);
    if (probado.length < 15) {
        return { ok: false, error: "Indica qué has probado ya (mínimo 15 caracteres), para que el siguiente nivel no lo repita." };
    }
    if (motivo.length < 10) {
        return { ok: false, error: "Explica por qué escalas y qué necesitas del siguiente nivel (mínimo 10 caracteres)." };
    }
    if (!IMPACTOS_TRASPASO.includes(traspaso.impacto)) {
        return { ok: false, error: "Indica a quién afecta el problema." };
    }

    const nivelAnterior = incidencia.nivel_soporte;
    const traspasos = (incidencia.traspasos || []).concat([{
        fecha: new Date().toISOString(),
        autor_id: actorId,
        de_nivel: nivelAnterior,
        a_nivel: nivelDestino,
        probado: probado,
        motivo: motivo,
        impacto: traspaso.impacto,
        adjuntos: adjuntos,
        devolucion: null
    }]);
    modificarIncidencia(codigo, {
        estado: "Escalada",
        tecnico_asignado_id: null,
        nivel_soporte: nivelDestino,
        traspasos: traspasos
    });
    registrarHistorial(codigo, actorId, "escalado",
        "Escalada de " + nivelAnterior + " a " + nivelDestino + " por " + nombreUsuarioPorId(actorId) + ". Motivo: " + motivo,
        nivelAnterior, nivelDestino);
    return { ok: true };
}

// Último traspaso recibido que sigue vigente (o null)
function traspasoVigente(incidencia) {
    const lista = incidencia.traspasos || [];
    const ultimo = lista[lista.length - 1];
    return ultimo && !ultimo.devolucion && ultimo.a_nivel === incidencia.nivel_soporte ? ultimo : null;
}

// El técnico que recibe una escalada que no procede la devuelve al nivel
// anterior con un motivo. Vuelve a la cola para que se asigne de nuevo.
function devolverEscalado(codigo, actorId, motivo) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (incidencia.tecnico_asignado_id !== actorId) {
        return { ok: false, error: "Esta incidencia no está asignada a tu usuario." };
    }
    if (!ESTADOS_ACTIVOS.includes(incidencia.estado)) {
        return { ok: false, error: "Solo se pueden devolver incidencias activas." };
    }
    const traspaso = traspasoVigente(incidencia);
    if (!traspaso) return { ok: false, error: "Esta incidencia no te ha llegado por un escalado." };
    const motivoTexto = String(motivo || "").trim().slice(0, 800);
    if (motivoTexto.length < 10) {
        return { ok: false, error: "Explica por qué no procede el escalado (mínimo 10 caracteres)." };
    }
    // El traspaso vigente es siempre el último de la lista
    const traspasos = incidencia.traspasos.slice();
    traspasos[traspasos.length - 1] = Object.assign({}, traspaso, {
        devolucion: { fecha: new Date().toISOString(), autor_id: actorId, motivo: motivoTexto }
    });
    modificarIncidencia(codigo, {
        estado: "Pendiente de asignación",
        tecnico_asignado_id: null,
        nivel_soporte: traspaso.de_nivel,
        traspasos: traspasos
    });
    registrarHistorial(codigo, actorId, "devolucion",
        "Devuelta de " + traspaso.a_nivel + " a " + traspaso.de_nivel + " por " + nombreUsuarioPorId(actorId) +
        ". Motivo: " + motivoTexto, traspaso.a_nivel, traspaso.de_nivel);
    return { ok: true };
}

// ---------- Pasos de diagnóstico ----------
// Se guardan los textos de los pasos hechos (no su posición), así no se
// pierden si alguien edita la plantilla después.

function marcarPasoDiagnostico(codigo, actorId, paso, hecho) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    if (incidencia.tecnico_asignado_id !== actorId) {
        return { ok: false, error: "Esta incidencia no está asignada a tu usuario." };
    }
    if (!ESTADOS_ACTIVOS.includes(incidencia.estado)) {
        return { ok: false, error: "La incidencia no está activa." };
    }
    const texto = String(paso || "").trim();
    const hechos = (incidencia.pasos_hechos || []).filter(p => p !== texto);
    if (hecho) hechos.push(texto);
    modificarIncidencia(codigo, { pasos_hechos: hechos });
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

// ---------- Confirmar la solución o reabrir ----------
// Cuando el técnico marca una incidencia como resuelta, el solicitante
// confirma que funciona (se cierra) o dice que sigue pasando (se reabre la
// misma incidencia). Si no responde en DIAS_CIERRE_AUTOMATICO, se cierra sola.

const DIAS_CIERRE_AUTOMATICO = 5;

function fechaCierreAutomatico(incidencia) {
    if (incidencia.estado !== "Resuelta" || !incidencia.fecha_resolucion) return null;
    return new Date(new Date(incidencia.fecha_resolucion).getTime() + DIAS_CIERRE_AUTOMATICO * 86400000);
}

// puntuacion es opcional (1-5); sin ella la incidencia se cierra igualmente
function confirmarSolucion(codigo, usuarioId, puntuacion, comentario) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia || incidencia.usuario_id !== usuarioId) {
        return { ok: false, error: "No se ha encontrado la incidencia." };
    }
    if (incidencia.estado !== "Resuelta") {
        return { ok: false, error: "Solo se puede confirmar una incidencia resuelta." };
    }
    const cambios = { estado: "Cerrada", confirmada_por_usuario: true };
    const nota = parseInt(puntuacion, 10);
    if (puntuacion !== "" && puntuacion !== null && puntuacion !== undefined) {
        if (!(nota >= 1 && nota <= 5)) return { ok: false, error: "La puntuación va del 1 al 5." };
        cambios.valoracion = {
            puntuacion: nota,
            comentario: String(comentario || "").trim().slice(0, 500),
            fecha: new Date().toISOString()
        };
    }
    modificarIncidencia(codigo, cambios);
    registrarHistorial(codigo, usuarioId, "confirmacion",
        "El solicitante confirma que el problema está solucionado" +
        (cambios.valoracion ? " y valora la atención con " + nota + "/5." : "."), null, null);
    registrarHistorial(codigo, usuarioId, "estado",
        "Estado: Resuelta → Cerrada (confirmada por el solicitante).", "Resuelta", "Cerrada");
    return { ok: true };
}

// «No, sigue pasando»: la misma incidencia vuelve a su técnico, o a la cola
// si el técnico ya no está disponible. Queda contada como reapertura.
function reabrirIncidencia(codigo, usuarioId, motivo) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia || incidencia.usuario_id !== usuarioId) {
        return { ok: false, error: "No se ha encontrado la incidencia." };
    }
    if (incidencia.estado !== "Resuelta") {
        return { ok: false, error: "Solo se puede reabrir una incidencia resuelta." };
    }
    const texto = String(motivo || "").trim();
    if (texto.length < 10) {
        return { ok: false, error: "Cuéntanos qué sigue fallando (mínimo 10 caracteres)." };
    }
    const tecnico = obtenerUsuarios().find(u => u.id === incidencia.tecnico_asignado_id);
    const vuelveAlTecnico = !!(tecnico && tecnico.activo);
    const nuevoEstado = vuelveAlTecnico ? "En proceso" : "Pendiente de asignación";
    modificarIncidencia(codigo, {
        estado: nuevoEstado,
        tecnico_asignado_id: vuelveAlTecnico ? tecnico.id : null,
        fecha_resolucion: null,
        reaperturas: (incidencia.reaperturas || 0) + 1
    });
    añadirComentario(codigo, usuarioId, "publico", "Sigue pasando: " + texto);
    registrarHistorial(codigo, usuarioId, "reapertura",
        "El solicitante indica que el problema sigue. Reabierta " +
        (vuelveAlTecnico ? "y devuelta a " + tecnico.nombre_completo : "y enviada a la cola de asignación") + ".",
        "Resuelta", nuevoEstado);
    registrarHistorial(codigo, usuarioId, "estado",
        "Estado: Resuelta → " + nuevoEstado + " (reabierta por el solicitante).", "Resuelta", nuevoEstado);
    return { ok: true, estado: nuevoEstado };
}

// Cierra las resueltas que llevan más de DIAS_CIERRE_AUTOMATICO sin respuesta.
// Lo hará el servidor con una tarea programada; aquí se lanza al abrir cualquier página.
function cerrarResueltasSinRespuesta() {
    const ahora = Date.now();
    let cerradas = 0;
    obtenerIncidenciasDatos().forEach(i => {
        const limite = fechaCierreAutomatico(i);
        if (!limite || limite.getTime() > ahora || i.tipo === "aviso_proveedor") return;
        modificarIncidencia(i.codigo, { estado: "Cerrada", cierre_automatico: true });
        registrarHistorial(i.codigo, null, "estado",
            "Estado: Resuelta → Cerrada (cierre automático: sin respuesta del solicitante en " +
            DIAS_CIERRE_AUTOMATICO + " días).", "Resuelta", "Cerrada");
        cerradas++;
    });
    return cerradas;
}

// El solicitante valora una incidencia resuelta, lo que la cierra.
// (Se mantiene por compatibilidad; el portal usa confirmarSolucion.)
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

// ---------- Inventario de equipos ----------

const CLAVE_EQUIPOS = "pompom_equipos";
const TIPOS_EQUIPO = ["Sobremesa", "Portátil", "Monitor", "Impresora", "Servidor", "Red", "Periférico", "Móvil"];
// Los equipos no se borran: se pasan a «Retirado» para conservar su historial
const ESTADOS_EQUIPO = ["En uso", "En almacén", "En reparación", "Retirado"];
// De quién es el equipo: así también se inventarían móviles personales y equipos de clientes
const PROPIEDADES_EQUIPO = ["Empresa", "Personal", "Cliente"];
// Roles que gestionan el inventario y, de ellos, los que pueden retirar
// un equipo o modificar uno ya retirado
const ROLES_EDITAR_EQUIPO = ["admin", "responsable", "tecnico"];
const ROLES_RETIRAR_EQUIPO = ["admin", "responsable"];

function obtenerEquipos() { return leerLista(CLAVE_EQUIPOS); }
function guardarEquipos(lista) { localStorage.setItem(CLAVE_EQUIPOS, JSON.stringify(lista)); }

// ---------- Sedes (catálogo) ----------
// Cada sede: { id, nombre, activa }. Las sedes no se borran: se desactivan.
// Una sede desactivada no se ofrece para nuevas asignaciones, pero quien ya
// la tiene la conserva. Usuarios y equipos guardan el nombre de la sede
// (en SQL Server, sede_id), por eso renombrar actualiza también a ambos.
const CLAVE_SEDES = "pompom_sedes";
const MAX_NOMBRE_SEDE = 60;

// Admite el formato anterior (lista de nombres) y, si no hay catálogo,
// lo deduce de las sedes que usan las cuentas
function obtenerCatalogoSedes() {
    let lista = leerLista(CLAVE_SEDES);
    if (!lista.length) lista = [...new Set(obtenerUsuarios().map(u => u.sede).filter(Boolean))];
    return lista.map((sede, i) => typeof sede === "string"
        ? { id: i + 1, nombre: sede, activa: true }
        : { id: sede.id, nombre: sede.nombre, activa: sede.activa !== false });
}

function guardarCatalogoSedes(lista) {
    localStorage.setItem(CLAVE_SEDES, JSON.stringify(lista));
}

// Nombres de las sedes activas (o de todas)
function obtenerSedes(incluirInactivas) {
    return obtenerCatalogoSedes()
        .filter(s => incluirInactivas || s.activa)
        .map(s => s.nombre);
}

// Solo las activas sirven para nuevas asignaciones
function sedeValida(sede) {
    return obtenerSedes(false).includes(sede);
}

// Cuántas cuentas y equipos usan una sede
function usoDeSede(nombre) {
    return {
        usuarios: obtenerUsuarios().filter(u => u.sede === nombre).length,
        equipos: obtenerEquipos().filter(e => e.sede === nombre).length
    };
}

// Rellena un <select> de sedes: las activas y, si se pide, también las
// desactivadas (para filtrar). Si el valor guardado no está en la lista se
// añade igualmente para no perderlo al editar.
function rellenarSelectorSedes(select, textoVacio, valorActual, incluirInactivas) {
    select.replaceChildren();
    if (textoVacio !== null) select.appendChild(new Option(textoVacio, ""));
    const catalogo = obtenerCatalogoSedes();
    const visibles = catalogo.filter(s => s.activa || incluirInactivas);
    if (valorActual && !visibles.some(s => s.nombre === valorActual)) {
        const enCatalogo = catalogo.find(s => s.nombre === valorActual);
        visibles.push(enCatalogo || { nombre: valorActual, activa: false });
    }
    visibles.forEach(s => {
        select.appendChild(new Option(s.nombre + (s.activa ? "" : " (desactivada)"), s.nombre));
    });
    select.value = valorActual || "";
}

function comprobarAdminSedes(actor) {
    return actor && actor.rol === "admin"
        ? null
        : { ok: false, error: "Solo administración puede gestionar las sedes." };
}

function validarNombreSede(nombre, idPropio) {
    const limpio = String(nombre || "").trim().replace(/\s+/g, " ");
    if (!limpio) return { ok: false, error: "Escribe el nombre de la sede." };
    if (limpio.length > MAX_NOMBRE_SEDE) {
        return { ok: false, error: "El nombre admite " + MAX_NOMBRE_SEDE + " caracteres como máximo." };
    }
    const repetida = obtenerCatalogoSedes().some(s =>
        s.id !== idPropio && s.nombre.toLocaleLowerCase("es") === limpio.toLocaleLowerCase("es"));
    if (repetida) return { ok: false, error: "Ya existe una sede llamada «" + limpio + "»." };
    return { ok: true, nombre: limpio };
}

// Devuelven { ok, sede } o { ok: false, error }
function crearSede(nombre, actor) {
    const sinPermiso = comprobarAdminSedes(actor);
    if (sinPermiso) return sinPermiso;
    const v = validarNombreSede(nombre, null);
    if (!v.ok) return v;
    const lista = obtenerCatalogoSedes();
    const sede = { id: siguienteId(lista), nombre: v.nombre, activa: true };
    lista.push(sede);
    guardarCatalogoSedes(lista);
    return { ok: true, sede: sede };
}

function renombrarSede(id, nombre, actor) {
    const sinPermiso = comprobarAdminSedes(actor);
    if (sinPermiso) return sinPermiso;
    const lista = obtenerCatalogoSedes();
    const sede = lista.find(s => s.id === id);
    if (!sede) return { ok: false, error: "La sede ya no existe." };
    const v = validarNombreSede(nombre, id);
    if (!v.ok) return v;
    if (v.nombre === sede.nombre) return { ok: true, sede: sede, sinCambios: true };

    const anterior = sede.nombre;
    sede.nombre = v.nombre;
    guardarCatalogoSedes(lista);

    // Cuentas y equipos guardan el nombre: se actualizan con él
    const ahora = new Date().toISOString();
    guardarUsuarios(obtenerUsuarios().map(u => u.sede === anterior
        ? Object.assign({}, u, { sede: v.nombre, fecha_actualizacion: ahora }) : u));
    guardarEquipos(obtenerEquipos().map(e => e.sede === anterior
        ? Object.assign({}, e, { sede: v.nombre, fecha_actualizacion: ahora }) : e));
    return { ok: true, sede: sede };
}

function cambiarEstadoSede(id, activa, actor) {
    const sinPermiso = comprobarAdminSedes(actor);
    if (sinPermiso) return sinPermiso;
    const lista = obtenerCatalogoSedes();
    const sede = lista.find(s => s.id === id);
    if (!sede) return { ok: false, error: "La sede ya no existe." };
    if (!activa && lista.filter(s => s.activa).length === 1 && sede.activa) {
        return { ok: false, error: "Tiene que quedar al menos una sede activa." };
    }
    sede.activa = !!activa;
    guardarCatalogoSedes(lista);
    return { ok: true, sede: sede };
}

function normalizarCodigoEquipo(codigo) {
    return String(codigo || "").trim().toUpperCase();
}

function buscarEquipo(codigo) {
    const buscado = normalizarCodigoEquipo(codigo);
    if (!buscado) return null;
    return obtenerEquipos().find(e => e.codigo === buscado) || null;
}

// Incidencias que mencionan el equipo, de la más reciente a la más antigua
function incidenciasDeEquipo(codigo) {
    const buscado = normalizarCodigoEquipo(codigo);
    return obtenerIncidenciasDatos()
        .filter(i => normalizarCodigoEquipo(i.equipo_codigo) === buscado)
        .sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));
}

// Equipos asignados a un usuario que siguen en servicio
function equiposDeUsuario(usuarioId) {
    return obtenerEquipos().filter(e => e.usuario_id === usuarioId && e.estado !== "Retirado");
}

// «PC-014 · Sobremesa HP ProDesk 400 G9 · Windows 10 Pro · 10.10.2.14»
function descripcionEquipo(codigo) {
    if (!codigo) return "No especificado";
    const e = buscarEquipo(codigo);
    if (!e) return codigo + " (no está en el inventario)";
    return [e.codigo, [e.tipo, e.marca, e.modelo].filter(Boolean).join(" "),
        e.sistema_operativo, e.direccion_ip, e.estado !== "En uso" ? e.estado : ""]
        .filter(Boolean).join(" · ");
}

function ipValida(ip) {
    const partes = ip.split(".");
    return partes.length === 4 && partes.every(p => /^\d{1,3}$/.test(p) && Number(p) <= 255);
}

// Crea (codigoOriginal = null) o modifica un equipo. actor: usuario que hace
// el cambio (los técnicos no pueden retirar equipos ni tocar uno retirado).
// Devuelve { ok, equipo } o { ok: false, error }
function guardarEquipo(datos, codigoOriginal, actor) {
    const codigo = normalizarCodigoEquipo(datos.codigo);
    if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(codigo)) {
        return { ok: false, error: "El código solo puede tener letras, números y guiones (2 a 20 caracteres)." };
    }
    if (!TIPOS_EQUIPO.includes(datos.tipo)) return { ok: false, error: "Elige un tipo de equipo." };
    if (!ESTADOS_EQUIPO.includes(datos.estado)) return { ok: false, error: "Elige un estado." };
    const propiedad = datos.propiedad || "Empresa";
    if (!PROPIEDADES_EQUIPO.includes(propiedad)) return { ok: false, error: "Elige de quién es el equipo." };
    const sede = String(datos.sede || "").trim();
    if (sede && !sedeValida(sede) && !(codigoOriginal && (buscarEquipo(codigoOriginal) || {}).sede === sede)) {
        return { ok: false, error: "Elige una sede de la lista." };
    }
    const anterior = codigoOriginal ? buscarEquipo(codigoOriginal) : null;
    if (!actor || !ROLES_EDITAR_EQUIPO.includes(actor.rol)) {
        return { ok: false, error: "No tienes permiso para modificar el inventario." };
    }
    if (!ROLES_RETIRAR_EQUIPO.includes(actor.rol)) {
        if (anterior && anterior.estado === "Retirado") {
            return { ok: false, error: "Este equipo está retirado: solo administración o la responsable pueden modificarlo." };
        }
        if (datos.estado === "Retirado") {
            return { ok: false, error: "Solo administración o la responsable pueden retirar un equipo." };
        }
    }
    if (!String(datos.marca || "").trim() || !String(datos.modelo || "").trim()) {
        return { ok: false, error: "Indica la marca y el modelo." };
    }
    const ip = String(datos.direccion_ip || "").trim();
    if (ip && !ipValida(ip)) return { ok: false, error: "La dirección IP no es válida (ej. 10.10.1.25)." };
    const ram = datos.ram_gb === "" || datos.ram_gb === null || datos.ram_gb === undefined ? null : Number(datos.ram_gb);
    if (ram !== null && !(Number.isInteger(ram) && ram > 0 && ram <= 4096)) {
        return { ok: false, error: "La RAM debe ser un número entero de GB." };
    }
    const usuarioId = datos.usuario_id === null || datos.usuario_id === "" ? null : Number(datos.usuario_id);
    if (usuarioId !== null && !obtenerUsuarios().some(u => u.id === usuarioId)) {
        return { ok: false, error: "El usuario asignado no existe." };
    }
    if (datos.estado === "Retirado" && usuarioId !== null) {
        return { ok: false, error: "Un equipo retirado no puede estar asignado a nadie." };
    }

    const lista = obtenerEquipos();
    const original = codigoOriginal ? normalizarCodigoEquipo(codigoOriginal) : null;
    if (lista.some(e => e.codigo === codigo && e.codigo !== original)) {
        return { ok: false, error: "Ya existe un equipo con el código " + codigo + "." };
    }
    // El código enlaza con las incidencias, así que no se cambia al editar
    if (original && codigo !== original) {
        return { ok: false, error: "El código de un equipo existente no se puede cambiar." };
    }

    const ahora = new Date().toISOString();
    const texto = (v, max) => String(v || "").trim().slice(0, max);
    const equipo = {
        codigo: codigo,
        tipo: datos.tipo,
        propiedad: propiedad,
        marca: texto(datos.marca, 60),
        modelo: texto(datos.modelo, 80),
        numero_serie: texto(datos.numero_serie, 60),
        sistema_operativo: texto(datos.sistema_operativo, 60),
        procesador: texto(datos.procesador, 80),
        ram_gb: ram,
        almacenamiento: texto(datos.almacenamiento, 60),
        direccion_ip: ip,
        usuario_id: usuarioId,
        sede: sede.slice(0, 60),
        estado: datos.estado,
        fecha_adquisicion: texto(datos.fecha_adquisicion, 10),
        notas: texto(datos.notas, 500),
        fecha_actualizacion: ahora
    };

    const indice = lista.findIndex(e => e.codigo === original);
    if (original && indice < 0) return { ok: false, error: "El equipo ya no existe." };
    if (original) {
        lista[indice] = Object.assign({}, lista[indice], equipo);
    } else {
        equipo.fecha_creacion = ahora;
        lista.push(equipo);
    }
    guardarEquipos(lista);
    return { ok: true, equipo: original ? lista[indice] : equipo };
}

// Comprueba el equipo indicado en una incidencia: vacío o un equipo del
// inventario que no esté retirado. Si se pasa usuarioId, además tiene que
// estar asignado a esa persona (lo que puede elegir un solicitante).
// Devuelve { ok, codigo } (codigo = "" si no hay equipo) o { ok: false, error }
function validarEquipoIncidencia(codigo, usuarioId) {
    const buscado = normalizarCodigoEquipo(codigo);
    if (!buscado) return { ok: true, codigo: "" };
    const equipo = buscarEquipo(buscado);
    if (!equipo) {
        return { ok: false, error: "El equipo " + buscado + " no está en el inventario." };
    }
    if (equipo.estado === "Retirado") {
        return { ok: false, error: "El equipo " + buscado + " está retirado." };
    }
    if (usuarioId !== undefined && equipo.usuario_id !== usuarioId) {
        return { ok: false, error: "Ese equipo no está asignado a tu cuenta." };
    }
    return { ok: true, codigo: buscado };
}

// El técnico asignado (o la responsable o administración) enlaza la
// incidencia con un equipo del inventario, por ejemplo tras darlo de alta.
function cambiarEquipoIncidencia(codigo, equipoCodigo, actorId) {
    const incidencia = buscarIncidencia(codigo);
    if (!incidencia) return { ok: false, error: "La incidencia no existe." };
    const actor = obtenerUsuarios().find(u => u.id === actorId);
    const esSuya = incidencia.tecnico_asignado_id === actorId;
    if (!actor || !(esSuya || ROLES_RETIRAR_EQUIPO.includes(actor.rol))) {
        return { ok: false, error: "Solo el técnico asignado puede cambiar el equipo de esta incidencia." };
    }
    if (ESTADOS_FINALES.includes(incidencia.estado)) {
        return { ok: false, error: "La incidencia ya está resuelta o cerrada." };
    }
    const v = validarEquipoIncidencia(equipoCodigo);
    if (!v.ok) return v;
    const anterior = incidencia.equipo_codigo || "";
    if (anterior === v.codigo) return { ok: true, sinCambios: true };
    modificarIncidencia(codigo, { equipo_codigo: v.codigo });
    registrarHistorial(codigo, actorId, "equipo",
        v.codigo ? "Equipo afectado: " + descripcionEquipo(v.codigo) + "." : "Se quita el equipo afectado.",
        anterior || null, v.codigo || null);
    return { ok: true };
}

// ---------- SLA (acuerdos de nivel de servicio) ----------
// Plazos en horas naturales desde la creación de la incidencia.
// Provisional: el calendario laboral, los festivos y la pausa mientras se
// espera al usuario se aplicarán en el backend.

const CLAVE_SLA = "pompom_sla";
const SLA_POR_DEFECTO = {
    "Alta": { asignacion: 2, resolucion: 24 },
    "Media": { asignacion: 8, resolucion: 72 },
    "Baja": { asignacion: 24, resolucion: 120 }
};
// Por debajo de esta fracción del plazo restante se considera «por vencer»
const SLA_UMBRAL_AVISO = 0.25;

function obtenerSLA() {
    try {
        const guardado = JSON.parse(localStorage.getItem(CLAVE_SLA) || "null");
        if (guardado && PRIORIDADES.every(p => guardado[p] &&
            guardado[p].asignacion > 0 && guardado[p].resolucion > 0)) {
            return guardado;
        }
    } catch (error) {
        console.error("Configuración de SLA corrupta:", error);
    }
    return JSON.parse(JSON.stringify(SLA_POR_DEFECTO));
}

// Devuelve { ok } o { ok: false, error }
function guardarSLA(config) {
    for (const p of PRIORIDADES) {
        const fila = config[p] || {};
        const asig = Number(fila.asignacion);
        const reso = Number(fila.resolucion);
        if (!Number.isInteger(asig) || !Number.isInteger(reso) || asig < 1 || reso < 1 || reso > 720) {
            return { ok: false, error: "Prioridad " + p + ": usa horas enteras entre 1 y 720." };
        }
        if (asig >= reso) {
            return { ok: false, error: "Prioridad " + p + ": la asignación debe ser más corta que la resolución." };
        }
    }
    localStorage.setItem(CLAVE_SLA, JSON.stringify(config));
    return { ok: true };
}

function tieneSLA(incidencia) {
    return incidencia.tipo !== "aviso_proveedor" && !!SLA_POR_DEFECTO[incidencia.prioridad];
}

function sumarHoras(iso, horas) {
    return new Date(new Date(iso).getTime() + horas * 3600000);
}

// Primera asignación registrada en el historial (o null)
function fechaPrimeraAsignacion(codigo) {
    const evento = historialDe(codigo).find(h => h.tipo === "asignacion");
    return evento ? evento.fecha : null;
}

// Calcula un plazo. «fin» es la fecha en que se cumplió (o null si sigue pendiente).
// clave: en-plazo | por-vencer | vencido | cumplido | incumplido
function evaluarPlazo(inicioIso, horas, finIso, ahora) {
    const limite = sumarHoras(inicioIso, horas);
    if (finIso) {
        return { clave: new Date(finIso) <= limite ? "cumplido" : "incumplido", limite: limite };
    }
    const restanteMs = limite.getTime() - ahora;
    let clave = "en-plazo";
    if (restanteMs < 0) clave = "vencido";
    else if (restanteMs <= horas * 3600000 * SLA_UMBRAL_AVISO) clave = "por-vencer";
    return { clave: clave, limite: limite, restanteMs: restanteMs };
}

// SLA de resolución de una incidencia ({ clave: "sin-sla" } en avisos de proveedor)
function slaResolucion(incidencia, ahora) {
    if (!tieneSLA(incidencia)) return { clave: "sin-sla" };
    const plazo = obtenerSLA()[incidencia.prioridad].resolucion;
    const fin = ESTADOS_FINALES.includes(incidencia.estado) ? incidencia.fecha_resolucion : null;
    // Una incidencia cerrada sin fecha de resolución no se puede evaluar
    if (ESTADOS_FINALES.includes(incidencia.estado) && !fin) return { clave: "sin-sla" };
    return evaluarPlazo(incidencia.fecha_creacion, plazo, fin, ahora || Date.now());
}

// SLA de asignación: tiempo hasta que la incidencia tuvo técnico por primera vez
function slaAsignacion(incidencia, ahora) {
    if (!tieneSLA(incidencia)) return { clave: "sin-sla" };
    const plazo = obtenerSLA()[incidencia.prioridad].asignacion;
    const fin = fechaPrimeraAsignacion(incidencia.codigo);
    if (!fin && ESTADOS_FINALES.includes(incidencia.estado)) return { clave: "sin-sla" };
    return evaluarPlazo(incidencia.fecha_creacion, plazo, fin, ahora || Date.now());
}

// Filtro de SLA de las tablas: "Todos", "riesgo" (vencido o por vencer), o una clave
function slaCoincide(incidencia, filtro) {
    if (!filtro || filtro === "Todos") return true;
    const clave = slaResolucion(incidencia).clave;
    if (filtro === "riesgo") return clave === "vencido" || clave === "por-vencer";
    return clave === filtro;
}

// Para ordenar por urgencia: fecha límite de resolución (las que no tienen, al final)
function limiteResolucionMs(incidencia) {
    const sla = slaResolucion(incidencia);
    return sla.limite && !ESTADOS_FINALES.includes(incidencia.estado)
        ? sla.limite.getTime()
        : Number.MAX_SAFE_INTEGER;
}

// Texto corto de tiempo: «3 h», «2 días», «25 min»
function duracionTexto(ms) {
    const min = Math.round(Math.abs(ms) / 60000);
    if (min < 60) return min + " min";
    const h = Math.round(min / 60);
    if (h < 48) return h + " h";
    return Math.round(h / 24) + " días";
}

// Horas desde la creación (para marcar incidencias antiguas)
function horasDesde(iso) {
    const f = new Date(iso);
    return isNaN(f) ? 0 : (Date.now() - f.getTime()) / 3600000;
}
