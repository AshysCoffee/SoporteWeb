// ==========================================
// BANDEJA DEL TÉCNICO
// Lista de sus incidencias a la izquierda y ficha a la derecha.
// Sin ninguna abierta, la derecha muestra el resumen del día.
// ==========================================

let tecnicoActual = null;
let codigoAbierto = null;
let vistaActual = "Activas";

const q = id => document.getElementById(id);
const lista = q("lista-tecnico");
const mensajeFicha = q("f-mensaje");

const NOMBRES_VISTA = {
    "Activas": "Activas",
    "En proceso": "En proceso",
    "Pendiente del usuario": "Esperando al usuario",
    "riesgo": "SLA en riesgo",
    "reabiertas": "Reabiertas",
    "grupo:finalizadas": "Resueltas y cerradas"
};

function refrescarTecnico() {
    tecnicoActual = obtenerUsuarioSesion();
}

function misIncidencias() {
    return obtenerIncidenciasDatos().filter(i => i.tecnico_asignado_id === tecnicoActual.id);
}

function coincideVista(i, vista) {
    if (vista === "Activas") return ESTADOS_ACTIVOS.includes(i.estado);
    if (vista === "riesgo") return ESTADOS_ACTIVOS.includes(i.estado) && slaCoincide(i, "riesgo");
    if (vista === "reabiertas") return ESTADOS_ACTIVOS.includes(i.estado) && i.reaperturas > 0;
    return estadoCoincide(i.estado, vista);
}

// ---------- Lista ----------

function pintarLista() {
    const texto = q("buscar-incidencia").value.trim().toLowerCase();
    const orden = q("orden-lista").value;

    const filtradas = misIncidencias()
        .filter(i => coincideVista(i, vistaActual))
        .filter(i => !texto ||
            i.codigo.toLowerCase().includes(texto) ||
            (i.titulo || "").toLowerCase().includes(texto) ||
            nombreSolicitanteDatos(i).toLowerCase().includes(texto))
        .sort((a, b) => {
            if (orden === "antiguas") return new Date(a.fecha_creacion) - new Date(b.fecha_creacion);
            if (orden === "recientes") return new Date(b.fecha_creacion) - new Date(a.fecha_creacion);
            // Por plazo: primero lo que vence antes; luego prioridad y antigüedad
            return (limiteResolucionMs(a) - limiteResolucionMs(b)) ||
                (PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad]) ||
                (new Date(a.fecha_creacion) - new Date(b.fecha_creacion));
        });

    q("titulo-lista").textContent = NOMBRES_VISTA[vistaActual] || "Incidencias";
    q("total-lista").textContent = filtradas.length + (filtradas.length === 1 ? " incidencia" : " incidencias");
    lista.innerHTML = filtradas.length
        ? filtradas.map(i => itemIncidenciaHTML(i, { seleccionada: i.codigo === codigoAbierto, mostrarSolicitante: true })).join("")
        : '<p class="texto-vacio">No hay incidencias en esta vista.</p>';
}

function refrescarTodo() {
    refrescarTecnico();
    pintarLista();
    if (codigoAbierto) pintarFicha(); else pintarResumenDia();
    if (Pompom.actualizarContadores) Pompom.actualizarContadores();
}

// Vistas de la columna lateral (shell.js)
Pompom.aplicarVista = function (vista) {
    if (!NOMBRES_VISTA[vista]) return false;
    vistaActual = vista;
    q("buscar-incidencia").value = "";
    pintarLista();
    return true;
};

// ---------- Resumen del día ----------

function pintarResumenDia() {
    const t = tecnicoActual;
    const mias = misIncidencias();
    const activas = mias.filter(i => ESTADOS_ACTIVOS.includes(i.estado));
    const riesgo = activas.filter(i => slaCoincide(i, "riesgo"));
    const espera = activas.filter(i => i.estado === "Pendiente del usuario");
    const reabiertas = activas.filter(i => i.reaperturas > 0);

    q("saludo-tecnico").textContent = "Tu día, " + (t.nombre_completo.split(" ")[0] || "");
    q("fecha-hoy").textContent = new Date().toLocaleDateString("es-ES",
        { weekday: "long", day: "numeric", month: "long" }) + " · " + (t.nivel_soporte || "N1") +
        " · carga " + activas.length + " de " + (t.max_tickets || 0);

    q("cifras-dia").innerHTML = [
        ["Activas", activas.length, "", false],
        ["SLA en riesgo", riesgo.length, "vencidas o por vencer", riesgo.length > 0],
        ["Esperando al usuario", espera.length, "", false],
        ["Reabiertas", reabiertas.length, "el usuario dijo que seguía", reabiertas.length > 0]
    ].map(c => '<div class="cifra' + (c[3] ? " alerta" : "") + '"><div class="v">' + c[1] + '</div>' +
        '<div class="l">' + escaparHTML(c[0]) + "</div>" + (c[2] ? '<div class="d">' + escaparHTML(c[2]) + "</div>" : "") +
        "</div>").join("");

    const vencen = activas.slice().sort((a, b) => limiteResolucionMs(a) - limiteResolucionMs(b)).slice(0, 5);
    q("lista-vencen").innerHTML = vencen.length ? vencen.map(i =>
        '<li><a href="?incidencia=' + encodeURIComponent(i.codigo) + '" data-codigo="' + escaparHTML(i.codigo) + '">' +
        '<span class="codigo-ticket">' + escaparHTML(i.codigo) + "</span> " + escaparHTML(i.titulo) +
        '<span class="meta">' + badgeSLA(slaResolucion(i)) + " · " + escaparHTML(i.estado) + "</span></a></li>"
    ).join("") : '<li class="texto-suave">No tienes incidencias activas.</li>';

    const tareas = tareasPendientesDe(t.id);
    q("lista-tareas").innerHTML = tareas.length ? tareas.map(r =>
        '<li><a href="personal.html?proceso=' + r.proceso.id + '">' + escaparHTML(r.tarea.texto) +
        '<span class="meta">' + escaparHTML(r.proceso.codigo + " · " + r.proceso.persona_nombre) + " · antes del " +
        escaparHTML(formatearFecha(r.tarea.fecha_limite + "T12:00:00")) +
        (tareaVencida(r.tarea) ? ' · <span class="sla-vencido">vencida</span>' : "") + "</span></a></li>"
    ).join("") : '<li class="texto-suave">No tienes tareas pendientes.</li>';

    q("perfil").innerHTML = htmlPropiedades([
        ["Puesto", t.puesto || "Técnico de soporte"],
        ["Nivel", t.nivel_soporte || "N1"],
        ["Sede", t.sede || "—"],
        ["Horario", t.horario || "—"],
        ["Especialidades", (t.especialidades || []).map(nombreAreaDatos).join(", ") || "—"]
    ]);
    q("perfil-disponible").value = t.disponible ? "si" : "no";
}

q("lista-vencen").addEventListener("click", function (e) {
    const enlace = e.target.closest("[data-codigo]");
    if (!enlace) return;
    e.preventDefault();
    abrirFicha(enlace.dataset.codigo);
});

q("perfil-disponible").addEventListener("change", function () {
    const usuarios = obtenerUsuarios();
    const yo = usuarios.find(u => u.id === tecnicoActual.id);
    if (!yo) return;
    yo.disponible = this.value === "si";
    yo.fecha_actualizacion = new Date().toISOString();
    guardarUsuarios(usuarios);
    refrescarTecnico();
    mostrarAvisoForm(q("mensaje-disponibilidad"),
        yo.disponible ? "Volverás a recibir asignaciones." : "No recibirás nuevas asignaciones. Tus incidencias actuales no cambian.", "ok");
});

// ---------- Ficha ----------

function abrirFicha(codigo) {
    const i = buscarIncidencia(codigo);
    if (!i || i.tecnico_asignado_id !== tecnicoActual.id) return;
    codigoAbierto = codigo;
    mostrarAvisoForm(mensajeFicha, "");
    cerrarFormularios();
    q("resumen-dia").hidden = true;
    q("ficha").hidden = false;
    document.body.classList.add("viendo-ficha");
    pintarFicha(true);
    pintarLista();
    q("detalle").scrollTop = 0;
    q("f-titulo").focus({ preventScroll: true });
}

function cerrarFicha() {
    codigoAbierto = null;
    q("ficha").hidden = true;
    q("resumen-dia").hidden = false;
    document.body.classList.remove("viendo-ficha");
    pintarResumenDia();
    pintarLista();
}

function cerrarFormularios() {
    q("f-escalar").hidden = true;
    q("f-devolver").hidden = true;
    q("f-abrir-escalar").setAttribute("aria-expanded", "false");
    q("f-abrir-devolver").setAttribute("aria-expanded", "false");
}

function pintarFicha(reiniciarTextos) {
    const i = buscarIncidencia(codigoAbierto);
    if (!i || i.tecnico_asignado_id !== tecnicoActual.id) {
        // Ya no es suya (por ejemplo, tras escalar o devolver)
        cerrarFicha();
        return;
    }
    const activa = ESTADOS_ACTIVOS.includes(i.estado);

    q("f-codigo").textContent = i.codigo + " · abierta el " + formatearFechaHora(i.fecha_creacion);
    q("f-titulo").textContent = i.titulo;

    // Acciones
    const siguientes = (TRANSICIONES_TECNICO[i.estado] || []).filter(e => e !== "Resuelta");
    q("f-nuevo-estado").innerHTML = siguientes.map(e =>
        '<option value="' + escaparHTML(e) + '">' + escaparHTML(e) + "</option>").join("");
    q("f-zona-estado").hidden = !siguientes.length;
    q("f-resolver").hidden = !(TRANSICIONES_TECNICO[i.estado] || []).includes("Resuelta");
    const superiores = NIVELES.filter(n => nivelNumero(n) > nivelNumero(i.nivel_soporte));
    q("f-abrir-escalar").hidden = !(activa && superiores.length);
    q("f-abrir-devolver").hidden = !(activa && traspasoVigente(i));
    q("f-crear-articulo").href = "conocimiento.html?desde=" + encodeURIComponent(i.codigo);
    q("f-crear-articulo").hidden = !(ESTADOS_FINALES.includes(i.estado) || (i.diagnostico && i.respuesta_soporte));

    q("esc-nivel").innerHTML = superiores.map(n => '<option value="' + n + '">' + n + "</option>").join("");
    q("esc-impacto").innerHTML = '<option value="">Elige una opción</option>' +
        IMPACTOS_TRASPASO.map(t => '<option>' + escaparHTML(t) + "</option>").join("");

    // Avisos: incidencia grave, reabierta, espera al usuario
    const avisos = [];
    const grave = graveDeIncidencia(i.codigo);
    if (grave && grave.estado === "activa") {
        avisos.push('<div class="nota nota-peligro"><strong>Forma parte de la incidencia grave ' + escaparHTML(grave.codigo) +
            "</strong>" + escaparHTML(grave.titulo) + ". Se resolverá a la vez que ella; no hace falta trabajarla por separado.</div>");
    }
    if (i.reaperturas > 0 && activa) {
        avisos.push('<div class="nota nota-aviso"><strong>Reabierta ' + (i.reaperturas > 1 ? i.reaperturas + " veces" : "") +
            "</strong>El solicitante indicó que el problema seguía. Su mensaje está en la conversación.</div>");
    }
    q("f-avisos").innerHTML = avisos.join("");
    q("f-traspaso").innerHTML = htmlTraspasos(i);

    q("f-descripcion").textContent = i.descripcion || "—";
    q("f-respuestas").innerHTML = htmlPropiedades((i.respuestas || []).map(r => [r.pregunta, r.respuesta]));
    q("f-respuestas").hidden = !(i.respuestas || []).length;

    // Pasos de diagnóstico de la plantilla
    const plantilla = i.plantilla_id ? buscarPlantilla(i.plantilla_id) : null;
    const pasos = plantilla ? plantilla.pasos_diagnostico : [];
    const hechos = i.pasos_hechos || [];
    q("f-seccion-pasos").hidden = !pasos.length;
    q("f-pasos").innerHTML = pasos.map((p, n) =>
        '<label><input type="checkbox" data-paso="' + n + '"' + (hechos.includes(p) ? " checked" : "") +
        (activa ? "" : " disabled") + "><span>" + escaparHTML(p) + "</span></label>").join("");

    // Artículos relacionados
    const articulos = articulosRelacionados(i, 3);
    q("f-seccion-articulos").hidden = !articulos.length;
    q("f-articulos").innerHTML = articulos.map(a =>
        '<li><a href="conocimiento.html?articulo=' + a.id + '" target="_blank" rel="noopener">' + escaparHTML(a.titulo) +
        '<span class="meta">' + escaparHTML(nombreAreaDatos(a.area)) +
        (a.solucion_temporal ? " · tiene solución temporal" : "") +
        (articuloPorRevisar(a) ? " · pendiente de revisar" : "") + "</span></a></li>").join("");

    // Conversación
    renderComentarios(q("f-comentarios"), i.codigo, true);
    q("form-comentario").hidden = !activa;

    if (reiniciarTextos) {
        q("f-diagnostico").value = i.diagnostico || "";
        q("f-respuesta").value = i.respuesta_soporte || "";
        q("f-notas").value = i.notas_internas || "";
    }
    ["f-diagnostico", "f-respuesta", "f-notas"].forEach(id => { q(id).disabled = !activa; });
    q("f-acciones-textos").hidden = !activa;

    renderHistorial(q("f-historial"), i.codigo);

    // Columna de datos
    const sla = slaResolucion(i);
    q("f-detalles").innerHTML = htmlPropiedades([
        ["Estado", { html: badgeEstado(i.estado) }],
        ["Prioridad", { html: badgePrioridad(i.prioridad) }],
        ["SLA", { html: badgeSLA(sla) }],
        ["Nivel", i.nivel_soporte],
        ["Área", nombreAreaDatos(i.area)],
        ["Plantilla", plantilla ? plantilla.titulo : "—"],
        ["Actualizada", fechaCorta(i.fecha_actualizacion || i.fecha_creacion)]
    ]);
    q("f-solicitante").innerHTML = htmlPropiedades(filaSolicitante(i).filter(p => p[0] !== "Equipo"));
    q("f-seccion-equipo").hidden = !activa;
    pintarSelectorEquipo(i);
}

// Equipos del solicitante primero y después el resto del inventario en servicio
function pintarSelectorEquipo(i) {
    const selector = q("f-equipo");
    const propios = i.usuario_id ? equiposDeUsuario(i.usuario_id) : [];
    const resto = obtenerEquipos()
        .filter(e => e.estado !== "Retirado" && !propios.some(p => p.codigo === e.codigo))
        .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
    const texto = e => e.codigo + " · " + e.tipo + " " + e.marca + " " + e.modelo +
        (e.usuario_id ? " · " + nombreUsuarioPorId(e.usuario_id) : "");

    selector.replaceChildren(new Option("Ninguno", ""));
    [["Equipos del solicitante", propios], ["Resto del inventario", resto]].forEach(([titulo, equipos]) => {
        if (!equipos.length) return;
        const grupo = document.createElement("optgroup");
        grupo.label = titulo;
        equipos.forEach(e => grupo.appendChild(new Option(texto(e), e.codigo)));
        selector.appendChild(grupo);
    });

    const actual = normalizarCodigoEquipo(i.equipo_codigo);
    if (actual && !selector.querySelector('option[value="' + CSS.escape(actual) + '"]')) {
        selector.appendChild(new Option(actual + " (retirado o fuera del inventario)", actual));
    }
    selector.value = actual;
    q("f-ficha-equipo").hidden = !actual;
    q("f-ficha-equipo").href = "inventario.html?equipo=" + encodeURIComponent(actual);
}

function textosActuales() {
    return {
        diagnostico: q("f-diagnostico").value,
        respuesta_soporte: q("f-respuesta").value,
        notas_internas: q("f-notas").value
    };
}

function tras(r, textoOk) {
    if (!r.ok) {
        mostrarAvisoForm(mensajeFicha, r.error, "error");
        return false;
    }
    mostrarAvisoForm(mensajeFicha, textoOk, "ok");
    refrescarTodo();
    return true;
}

// ---------- Acciones ----------

q("f-aplicar-estado").addEventListener("click", function () {
    const nuevo = q("f-nuevo-estado").value;
    if (!nuevo) return;
    const guardado = guardarTextosTecnico(codigoAbierto, tecnicoActual.id, textosActuales());
    if (!guardado.ok) return mostrarAvisoForm(mensajeFicha, guardado.error, "error");
    tras(cambiarEstadoTecnico(codigoAbierto, nuevo, tecnicoActual.id, textosActuales()),
        "Estado cambiado a «" + nuevo + "».");
});

q("f-resolver").addEventListener("click", function () {
    const textos = textosActuales();
    if (!textos.diagnostico.trim() || !textos.respuesta_soporte.trim()) {
        mostrarAvisoForm(mensajeFicha, "Para resolver, escribe el diagnóstico y la respuesta para el solicitante (más abajo).", "error");
        q("f-diagnostico").focus();
        return;
    }
    const guardado = guardarTextosTecnico(codigoAbierto, tecnicoActual.id, textos);
    if (!guardado.ok) return mostrarAvisoForm(mensajeFicha, guardado.error, "error");
    tras(cambiarEstadoTecnico(codigoAbierto, "Resuelta", tecnicoActual.id, textos),
        "Resuelta. El solicitante tiene " + DIAS_CIERRE_AUTOMATICO + " días para confirmarlo; si no responde, se cerrará sola.");
});

q("form-textos").addEventListener("submit", function (e) {
    e.preventDefault();
    const r = guardarTextosTecnico(codigoAbierto, tecnicoActual.id, textosActuales());
    tras(r, r.sinCambios ? "No había cambios que guardar." : "Guardado.");
});

q("f-guardar-equipo").addEventListener("click", function () {
    const r = cambiarEquipoIncidencia(codigoAbierto, q("f-equipo").value, tecnicoActual.id);
    tras(r, r.sinCambios ? "El equipo no ha cambiado." : "Equipo guardado.");
});

// Pasos de diagnóstico: se guardan al marcarlos
q("f-pasos").addEventListener("change", function (e) {
    const casilla = e.target.closest("input[data-paso]");
    if (!casilla) return;
    const i = buscarIncidencia(codigoAbierto);
    const plantilla = i && buscarPlantilla(i.plantilla_id);
    if (!plantilla) return;
    const r = marcarPasoDiagnostico(codigoAbierto, tecnicoActual.id, plantilla.pasos_diagnostico[Number(casilla.dataset.paso)], casilla.checked);
    if (!r.ok) mostrarAvisoForm(mensajeFicha, r.error, "error");
});

// Escalar: abre la ficha de traspaso con los pasos ya hechos
q("f-abrir-escalar").addEventListener("click", function () {
    const abrir = q("f-escalar").hidden;
    cerrarFormularios();
    if (!abrir) return;
    const i = buscarIncidencia(codigoAbierto);
    const hechos = (i.pasos_hechos || []);
    q("esc-probado").value = hechos.length ? hechos.map(p => "- " + p).join("\n") + "\n" : "";
    q("esc-motivo").value = "";
    q("esc-adjuntos").value = "";
    q("esc-impacto").value = "";
    q("f-escalar").hidden = false;
    this.setAttribute("aria-expanded", "true");
    q("esc-probado").focus();
});
q("esc-cancelar").addEventListener("click", cerrarFormularios);

q("f-escalar").addEventListener("submit", function (e) {
    e.preventDefault();
    const codigo = codigoAbierto;
    const nivel = q("esc-nivel").value;
    const r = escalarIncidencia(codigo, tecnicoActual.id, nivel, {
        probado: q("esc-probado").value,
        motivo: q("esc-motivo").value,
        impacto: q("esc-impacto").value,
        adjuntos: q("esc-adjuntos").value
    });
    if (!r.ok) return mostrarAvisoForm(mensajeFicha, r.error, "error");
    cerrarFicha();
    refrescarTodo();
    q("total-lista").textContent = codigo + " escalada a " + nivel + ". Vuelve a la responsable para asignarla.";
});

q("f-abrir-devolver").addEventListener("click", function () {
    const abrir = q("f-devolver").hidden;
    cerrarFormularios();
    if (!abrir) return;
    q("dev-motivo").value = "";
    q("f-devolver").hidden = false;
    this.setAttribute("aria-expanded", "true");
    q("dev-motivo").focus();
});
q("dev-cancelar").addEventListener("click", cerrarFormularios);

q("f-devolver").addEventListener("submit", function (e) {
    e.preventDefault();
    const codigo = codigoAbierto;
    const r = devolverEscalado(codigo, tecnicoActual.id, q("dev-motivo").value);
    if (!r.ok) return mostrarAvisoForm(mensajeFicha, r.error, "error");
    cerrarFicha();
    refrescarTodo();
    q("total-lista").textContent = codigo + " devuelta al nivel anterior.";
});

q("form-comentario").addEventListener("submit", function (e) {
    e.preventDefault();
    const texto = q("f-comentario-texto").value;
    if (!texto.trim()) return mostrarAvisoForm(mensajeFicha, "Escribe un comentario.", "error");
    const c = añadirComentario(codigoAbierto, tecnicoActual.id, q("f-comentario-tipo").value, texto);
    if (!c) return mostrarAvisoForm(mensajeFicha, "No se pudo guardar el comentario.", "error");
    registrarHistorial(codigoAbierto, tecnicoActual.id, "comentario",
        "Comentario " + (c.tipo === "interno" ? "interno" : "público") + " añadido.", null, null);
    q("f-comentario-texto").value = "";
    tras({ ok: true }, c.tipo === "interno" ? "Nota interna añadida." : "Mensaje enviado al solicitante.");
});

// ---------- Eventos de la lista ----------

lista.addEventListener("click", function (e) {
    const item = e.target.closest("[data-codigo]");
    if (item) abrirFicha(item.dataset.codigo);
});
q("buscar-incidencia").addEventListener("input", pintarLista);
q("orden-lista").addEventListener("change", pintarLista);
q("f-volver").addEventListener("click", cerrarFicha);

// Al volver de otra pestaña (alta de un equipo, un artículo...) se repinta
window.addEventListener("focus", function () {
    if (!tecnicoActual) return;
    refrescarTecnico();
    pintarLista();
    if (codigoAbierto) pintarFicha(false);
});

document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && codigoAbierto && !e.target.closest("input, textarea, select")) cerrarFicha();
});

// El buscador y las notificaciones de la barra superior abren aquí la ficha (shell.js)
Pompom.abrirIncidencia = function (codigo) {
    const i = buscarIncidencia(codigo);
    if (i && !coincideVista(i, vistaActual)) {
        vistaActual = ESTADOS_FINALES.includes(i.estado) ? "grupo:finalizadas" : "Activas";
        Pompom.marcarVista(vistaActual);
    }
    abrirFicha(codigo);
};
activarRespuestasPredefinidas(q("f-plantilla"), q("f-comentario-texto"), q("f-comentario-tipo"),
    () => buscarIncidencia(codigoAbierto));
activarCierreSesionEquipo();

inicializarDatosDemo().then(() => {
    refrescarTecnico();
    if (!tecnicoActual) return;
    Pompom.marcarVista(vistaActual);
    pintarLista();
    pintarResumenDia();
});
