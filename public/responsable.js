// ==========================================
// PANEL DE LA RESPONSABLE DE SOPORTE
// ==========================================

let responsable = null;
let codigoGestion = null;

const q = id => document.getElementById(id);
const modalGestion = q("modal-gestion");
const mensajeGestion = q("mg-mensaje");

const UMBRAL_ANTIGUA_HORAS = 48;

function antiguedadTexto(iso) {
    const h = horasDesde(iso);
    if (h < 1) return "menos de 1 h";
    if (h < 48) return Math.floor(h) + " h";
    return Math.floor(h / 24) + " días";
}

function esAbierta(i) { return !ESTADOS_FINALES.includes(i.estado); }
function esAntigua(i) { return esAbierta(i) && horasDesde(i.fecha_creacion) > UMBRAL_ANTIGUA_HORAS; }

function ordenCola(a, b) {
    // Escaladas primero, luego prioridad, luego la más antigua
    const ea = a.estado === "Escalada" ? 0 : 1;
    const eb = b.estado === "Escalada" ? 0 : 1;
    return (ea - eb) ||
        (PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad]) ||
        (new Date(a.fecha_creacion) - new Date(b.fecha_creacion));
}

// ---------- Resumen ----------

function pintarKPIs() {
    const todas = obtenerIncidenciasDatos();
    q("kpi-sin-asignar").textContent = todas.filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado)).length;
    q("kpi-escaladas").textContent = todas.filter(i => i.estado === "Escalada").length;
    q("kpi-en-curso").textContent = todas.filter(i => ESTADOS_ACTIVOS.includes(i.estado)).length;
    q("kpi-alta").textContent = todas.filter(i => esAbierta(i) && i.prioridad === "Alta").length;
    q("kpi-sla").textContent = todas.filter(i => esAbierta(i) && slaCoincide(i, "riesgo")).length;
    q("kpi-tecnicos").textContent = obtenerTecnicos(true).filter(t => t.disponible).length +
        " / " + obtenerTecnicos(true).length;
}

// ---------- Cola ----------

function pintarCola() {
    const cola = obtenerIncidenciasDatos()
        .filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado))
        .sort(ordenCola);

    q("tabla-cola").innerHTML = cola.map(i =>
        '<tr class="' + (esAntigua(i) ? "fila-antigua" : "") + '">' +
        "<td><span class=\"codigo-ticket\">" + escaparHTML(i.codigo) + "</span></td>" +
        "<td>" + escaparHTML(i.titulo) + "</td>" +
        "<td>" + escaparHTML(nombreAreaDatos(i.area)) + "</td>" +
        "<td>" + badgePrioridad(i.prioridad) + "</td>" +
        "<td>" + escaparHTML(i.nivel_soporte) + "</td>" +
        "<td>" + badgeEstado(i.estado) + "</td>" +
        "<td>" + badgeSLA(slaResolucion(i)) + "</td>" +
        "<td>" + escaparHTML(antiguedadTexto(i.fecha_creacion)) + "</td>" +
        '<td><button type="button" class="btn-ver-detalle" data-codigo="' + escaparHTML(i.codigo) + '">Asignar</button></td>' +
        "</tr>"
    ).join("");
    q("vacio-cola").style.display = cola.length ? "none" : "block";
}

// ---------- Supervisión ----------

function pintarFiltroTecnicos() {
    const sel = q("sup-tecnico");
    const actual = sel.value;
    sel.innerHTML = '<option value="Todos">Todos los técnicos</option>' +
        '<option value="Ninguno">Sin técnico</option>' +
        obtenerTecnicos(false).map(t =>
            '<option value="' + t.id + '">' + escaparHTML(t.nombre_completo) + "</option>").join("");
    sel.value = [...sel.options].some(o => o.value === actual) ? actual : "Todos";
}

function pintarSupervision() {
    const texto = q("sup-buscar").value.trim().toLowerCase();
    const estado = q("sup-estado").value;
    const tecnico = q("sup-tecnico").value;
    const prioridad = q("sup-prioridad").value;
    const sla = q("sup-sla").value;

    const lista = obtenerIncidenciasDatos()
        .filter(i => estado === "Abiertas" ? esAbierta(i) : estadoCoincide(i.estado, estado))
        .filter(i => prioridad === "Todas" || i.prioridad === prioridad)
        .filter(i => slaCoincide(i, sla))
        .filter(i => tecnico === "Todos" ||
            (tecnico === "Ninguno" ? i.tecnico_asignado_id === null : String(i.tecnico_asignado_id) === tecnico))
        .filter(i => !texto ||
            i.codigo.toLowerCase().includes(texto) ||
            (i.titulo || "").toLowerCase().includes(texto) ||
            nombreSolicitanteDatos(i).toLowerCase().includes(texto) ||
            nombreUsuarioPorId(i.tecnico_asignado_id).toLowerCase().includes(texto))
        .sort((a, b) => b.codigo.localeCompare(a.codigo));

    q("tabla-supervision").innerHTML = lista.map(i =>
        '<tr class="' + (esAntigua(i) ? "fila-antigua" : "") + '">' +
        "<td><span class=\"codigo-ticket\">" + escaparHTML(i.codigo) + "</span></td>" +
        "<td>" + escaparHTML(i.titulo) + "</td>" +
        "<td>" + badgePrioridad(i.prioridad) + "</td>" +
        "<td>" + badgeEstado(i.estado) + "</td>" +
        "<td>" + badgeSLA(slaResolucion(i)) + "</td>" +
        "<td>" + (i.tecnico_asignado_id !== null
            ? escaparHTML(nombreUsuarioPorId(i.tecnico_asignado_id))
            : '<span class="sin-asignar-texto">Sin asignar</span>') + "</td>" +
        "<td>" + escaparHTML(esAbierta(i) ? antiguedadTexto(i.fecha_creacion) : "—") + "</td>" +
        '<td><button type="button" class="btn-ver-detalle" data-codigo="' + escaparHTML(i.codigo) + '">Gestionar</button></td>' +
        "</tr>"
    ).join("");
    supervisionVisible = lista;
    q("vacio-supervision").style.display = lista.length ? "none" : "block";
    marcarTarjetaResponsable();
}

// ---------- Tarjetas de resumen ----------
// Cada tarjeta lleva a la pestaña y al filtro que muestran exactamente sus incidencias.

let pestanaActual = "panel-cola";
let seleccionarPestana = null;

const FILTROS_TARJETA = {
    escaladas: { estado: "Escalada", prioridad: "Todas", sla: "Todos" },
    "en-curso": { estado: "grupo:en-curso", prioridad: "Todas", sla: "Todos" },
    alta: { estado: "Abiertas", prioridad: "Alta", sla: "Todos" },
    riesgo: { estado: "Abiertas", prioridad: "Todas", sla: "riesgo" }
};

// Deduce qué tarjeta corresponde a la vista actual (o ninguna)
function marcarTarjetaResponsable() {
    let activa = null;
    if (pestanaActual === "panel-cola") activa = "cola";
    else if (pestanaActual === "panel-equipo") activa = "equipo";
    else if (!q("sup-buscar").value.trim() && q("sup-tecnico").value === "Todos") {
        activa = Object.keys(FILTROS_TARJETA).find(clave =>
            FILTROS_TARJETA[clave].estado === q("sup-estado").value &&
            FILTROS_TARJETA[clave].prioridad === q("sup-prioridad").value &&
            FILTROS_TARJETA[clave].sla === q("sup-sla").value) || null;
    }
    marcarTarjetaActiva(q("resumen-tarjetas"), activa);
}

function pulsarTarjeta(filtro) {
    let panel = "panel-supervision";
    if (filtro === "cola") panel = "panel-cola";
    else if (filtro === "equipo") panel = "panel-equipo";
    else {
        q("sup-buscar").value = "";
        q("sup-tecnico").value = "Todos";
        q("sup-estado").value = FILTROS_TARJETA[filtro].estado;
        q("sup-prioridad").value = FILTROS_TARJETA[filtro].prioridad;
        q("sup-sla").value = FILTROS_TARJETA[filtro].sla;
        pintarSupervision();
    }
    seleccionarPestana(panel);
    desplazarHasta(q("pestanas"));
}

// Incidencias que muestra «Supervisión» con los filtros actuales (para exportar)
let supervisionVisible = [];

// ---------- Equipo ----------

function pintarEquipo() {
    q("tabla-equipo").innerHTML = obtenerTecnicos(false).map(t => {
        const carga = cargaDeTecnico(t.id);
        return "<tr>" +
            "<td>" + escaparHTML(t.nombre_completo) +
            '<div class="texto-suave">' + escaparHTML(t.sede || "") + "</div></td>" +
            "<td>" + escaparHTML(t.nivel_soporte || "—") + "</td>" +
            "<td>" + chips((t.especialidades || []).map(nombreAreaDatos)) + "</td>" +
            "<td>" + escaparHTML(t.horario || "—") + "</td>" +
            "<td>" + (!t.activo ? '<span class="chip chip-gris">Cuenta inactiva</span>'
                : t.disponible ? '<span class="badge-estado estado-resuelta">Disponible</span>'
                    : '<span class="badge-estado estado-sin-asignar">No disponible</span>') + "</td>" +
            "<td>" + barraCargaHTML(carga, t.max_tickets || 0) + "</td>" +
            "</tr>";
    }).join("");
}

function refrescarTodo() {
    pintarKPIs();
    pintarCola();
    pintarFiltroTecnicos();
    pintarSupervision();
    pintarEquipo();
}

// ---------- Modal de gestión ----------

function abrirGestion(codigo) {
    codigoGestion = codigo;
    mostrarAvisoForm(mensajeGestion, "");
    pintarGestion(true);
    if (!modalGestion.open) modalGestion.showModal();
}

function pintarGestion(reiniciarCampos) {
    const i = buscarIncidencia(codigoGestion);
    if (!i) return;

    q("mg-codigo").textContent = "Código: " + i.codigo;
    q("mg-general").innerHTML = htmlGrid([
        ["Título", i.titulo],
        ["Tipo", i.tipo === "aviso_proveedor" ? "Aviso de proveedor" : "Incidencia"],
        ["Área", nombreAreaDatos(i.area)],
        ["Prioridad", i.prioridad],
        ["Estado", i.estado],
        ["Nivel requerido", i.nivel_soporte],
        ["Técnico asignado", nombreUsuarioPorId(i.tecnico_asignado_id)],
        ["Creada", formatearFechaHora(i.fecha_creacion)]
    ].concat(paresSLA(i)));
    q("mg-descripcion").textContent = i.descripcion || "—";
    q("mg-solicitante").innerHTML = htmlGrid(filaSolicitante(i));

    const abierta = esAbierta(i);
    q("mg-seccion-asignar").hidden = !abierta;
    q("mg-seccion-prioridad").hidden = !abierta;
    q("mg-seccion-cerrar").hidden = i.estado !== "Resuelta";
    q("mg-resolucion").textContent = i.estado === "Resuelta"
        ? "Respuesta al solicitante: " + (i.respuesta_soporte || "—") : "";

    if (abierta) {
        const reasignando = i.tecnico_asignado_id !== null;
        q("mg-titulo-asignar").textContent = reasignando ? "Reasignar" : "Asignar";
        q("mg-asignar").textContent = reasignando ? "Reasignar" : "Asignar";
        q("mg-aplazar").hidden = !["Nueva", "Escalada"].includes(i.estado);

        const evaluaciones = evaluarTecnicos(i);
        const sugerido = sugerirTecnico(i);
        const caja = q("mg-sugerencia");
        if (sugerido) {
            caja.className = "sugerencia";
            caja.textContent = "Recomendado: " + sugerido.tecnico.nombre_completo + " (" +
                sugerido.tecnico.nivel_soporte + ", carga " + sugerido.carga + "/" + sugerido.max + ").";
        } else {
            caja.className = "sugerencia sin-opcion";
            caja.textContent = "Ningún técnico cumple ahora los requisitos (nivel " + i.nivel_soporte +
                ", especialidad, disponibilidad y carga). Puedes dejarla pendiente de asignación.";
        }

        q("mg-tecnico").innerHTML = evaluaciones.map(e =>
            '<option value="' + e.tecnico.id + '"' + (e.noApto && e.tecnico.id !== i.tecnico_asignado_id ? " disabled" : "") + ">" +
            escaparHTML(e.tecnico.nombre_completo) + " · " + e.tecnico.nivel_soporte +
            " · " + e.carga + "/" + e.max +
            (e.noApto ? " — no apto: " + escaparHTML(e.noApto) : "") + "</option>"
        ).join("");

        if (reiniciarCampos) {
            if (sugerido) {
                q("mg-tecnico").value = String(sugerido.tecnico.id);
                q("mg-motivo").value = motivoSugerencia(sugerido, i);
            } else {
                q("mg-motivo").value = "";
            }
            q("mg-prioridad").value = i.prioridad;
        }
        q("mg-asignar").disabled = !evaluaciones.some(e => !e.noApto);
    }

    renderComentarios(q("mg-comentarios"), i.codigo, true);
    renderHistorial(q("mg-historial"), i.codigo);
}

q("mg-asignar").addEventListener("click", function () {
    const id = parseInt(q("mg-tecnico").value, 10);
    const r = asignarIncidencia(codigoGestion, id, responsable.id, q("mg-motivo").value);
    if (!r.ok) return mostrarAvisoForm(mensajeGestion, r.error, "error");
    mostrarAvisoForm(mensajeGestion, "Asignada a " + nombreUsuarioPorId(id) + ".", "ok");
    pintarGestion(true);
    refrescarTodo();
});

q("mg-aplazar").addEventListener("click", function () {
    const r = aplazarAsignacion(codigoGestion, responsable.id, q("mg-motivo").value);
    if (!r.ok) return mostrarAvisoForm(mensajeGestion, r.error, "error");
    mostrarAvisoForm(mensajeGestion, "La incidencia queda pendiente de asignación.", "ok");
    pintarGestion(true);
    refrescarTodo();
});

q("mg-guardar-prioridad").addEventListener("click", function () {
    const r = cambiarPrioridad(codigoGestion, q("mg-prioridad").value, responsable.id);
    if (!r.ok) return mostrarAvisoForm(mensajeGestion, r.error, "error");
    mostrarAvisoForm(mensajeGestion, "Prioridad actualizada.", "ok");
    pintarGestion(false);
    refrescarTodo();
});

q("mg-cerrar-incidencia").addEventListener("click", function () {
    const r = cerrarIncidencia(codigoGestion, responsable.id);
    if (!r.ok) return mostrarAvisoForm(mensajeGestion, r.error, "error");
    mostrarAvisoForm(mensajeGestion, "Incidencia cerrada.", "ok");
    pintarGestion(false);
    refrescarTodo();
});

q("mg-form-comentario").addEventListener("submit", function (e) {
    e.preventDefault();
    const texto = q("mg-comentario-texto").value;
    if (!texto.trim()) return mostrarAvisoForm(mensajeGestion, "Escribe un comentario.", "error");
    const c = añadirComentario(codigoGestion, responsable.id, q("mg-comentario-tipo").value, texto);
    if (!c) return mostrarAvisoForm(mensajeGestion, "No se pudo guardar el comentario.", "error");
    registrarHistorial(codigoGestion, responsable.id, "comentario",
        "Comentario " + (c.tipo === "interno" ? "interno" : "público") + " añadido.", null, null);
    q("mg-comentario-texto").value = "";
    mostrarAvisoForm(mensajeGestion, "Comentario añadido.", "ok");
    pintarGestion(false);
});

// ---------- Eventos ----------

["tabla-cola", "tabla-supervision"].forEach(id => {
    q(id).addEventListener("click", function (e) {
        const boton = e.target.closest("[data-codigo]");
        if (boton) abrirGestion(boton.dataset.codigo);
    });
});

q("sup-buscar").addEventListener("input", pintarSupervision);
q("sup-estado").addEventListener("change", pintarSupervision);
q("sup-tecnico").addEventListener("change", pintarSupervision);
q("sup-prioridad").addEventListener("change", pintarSupervision);
q("sup-sla").addEventListener("change", pintarSupervision);
q("exportar-supervision").addEventListener("click", function () {
    descargarCSV("supervision", CABECERAS_CSV_INCIDENCIAS, supervisionVisible.map(filaCSVIncidencia));
});

modalGestion.addEventListener("close", refrescarTodo);
activarCierreModal(modalGestion, q("mg-cerrar"), q("mg-cerrar-pie"));
activarCierreSesionEquipo();
seleccionarPestana = activarPestanas(q("pestanas"), function (id) {
    pestanaActual = id;
    marcarTarjetaResponsable();
});
activarTarjetasFiltro(q("resumen-tarjetas"), pulsarTarjeta);

// El buscador y las notificaciones de la barra superior abren aquí la ficha (shell.js)
Pompom.abrirIncidencia = abrirGestion;
activarRespuestasPredefinidas(q("mg-plantilla"), q("mg-comentario-texto"), q("mg-comentario-tipo"),
    () => buscarIncidencia(codigoGestion));

inicializarDatosDemo().then(() => {
    responsable = obtenerUsuarioSesion();
    if (!responsable) return;
    q("saludo-responsable").textContent = "Hola, " + (responsable.nombre_completo.split(" ")[0] || "") + ".";
    refrescarTodo();
});
