// ==========================================
// PANEL DEL TÉCNICO
// ==========================================

let tecnicoActual = null;
let codigoAbierto = null;

const tablaTecnico = document.getElementById("tabla-tecnico");
const mensajeVacio = document.getElementById("mensaje-vacio");
const buscador = document.getElementById("buscar-incidencia");
const filtroEstado = document.getElementById("filtro-estado");
const filtroPrioridad = document.getElementById("filtro-prioridad");
const modal = document.getElementById("modal-tecnico");
const mensajeModal = document.getElementById("mt-mensaje");

const q = id => document.getElementById(id);

function refrescarTecnico() {
    tecnicoActual = obtenerUsuarioSesion();
}

function misIncidencias() {
    return obtenerIncidenciasDatos().filter(i => i.tecnico_asignado_id === tecnicoActual.id);
}

// ---------- Perfil y resumen ----------

function pintarPerfil() {
    const t = tecnicoActual;
    q("saludo-tecnico").textContent = "Hola, " + (t.nombre_completo.split(" ")[0] || "técnico") + ".";
    q("perfil-puesto").textContent = t.puesto || "Técnico de soporte";
    q("perfil-nivel").textContent = t.nivel_soporte || "N1";
    q("perfil-sede").textContent = t.sede || "—";
    q("perfil-horario").textContent = t.horario || "—";
    q("perfil-especialidades").innerHTML = chips((t.especialidades || []).map(nombreAreaDatos));
    q("perfil-certificaciones").innerHTML = chips(t.certificaciones || [], "chip-gris");
    q("perfil-disponible").value = t.disponible ? "si" : "no";
}

function pintarResumen() {
    const mias = misIncidencias();
    const activas = mias.filter(i => ESTADOS_ACTIVOS.includes(i.estado)).length;
    const max = tecnicoActual.max_tickets || 0;
    q("res-activas").textContent = activas;
    q("res-limite").textContent = "Límite: " + max;
    q("res-proceso").textContent = mias.filter(i => i.estado === "En proceso").length;
    q("res-espera").textContent = mias.filter(i => i.estado === "Pendiente del usuario").length;
    q("res-resueltas").textContent = mias.filter(i => ESTADOS_FINALES.includes(i.estado)).length;
    q("perfil-carga").innerHTML = barraCargaHTML(activas, max);
}

// ---------- Tabla ----------

function pintarTabla() {
    const texto = buscador.value.trim().toLowerCase();
    const estado = filtroEstado.value;
    const prioridad = filtroPrioridad.value;

    const filtradas = misIncidencias()
        .filter(i => {
            if (estado === "Activas") return ESTADOS_ACTIVOS.includes(i.estado);
            return estadoCoincide(i.estado, estado);
        })
        .filter(i => prioridad === "Todas" || i.prioridad === prioridad)
        .filter(i => !texto ||
            i.codigo.toLowerCase().includes(texto) ||
            (i.titulo || "").toLowerCase().includes(texto) ||
            nombreSolicitanteDatos(i).toLowerCase().includes(texto))
        // Primero lo que vence antes; las cerradas y las que no tienen SLA, al final
        .sort((a, b) =>
            (limiteResolucionMs(a) - limiteResolucionMs(b)) ||
            (PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad]) ||
            (new Date(a.fecha_creacion) - new Date(b.fecha_creacion)));

    tablaTecnico.innerHTML = filtradas.map(i =>
        "<tr>" +
        "<td><span class=\"codigo-ticket\">" + escaparHTML(i.codigo) + "</span></td>" +
        "<td>" + escaparHTML(i.titulo) + "</td>" +
        "<td>" + escaparHTML(nombreAreaDatos(i.area)) + "</td>" +
        "<td>" + badgePrioridad(i.prioridad) + "</td>" +
        "<td>" + badgeEstado(i.estado) + "</td>" +
        "<td>" + badgeSLA(slaResolucion(i)) + "</td>" +
        "<td>" + escaparHTML(nombreSolicitanteDatos(i)) + "</td>" +
        '<td><button type="button" class="btn-ver-detalle" data-codigo="' + escaparHTML(i.codigo) + '">Ver detalle</button></td>' +
        "</tr>"
    ).join("");

    mensajeVacio.style.display = filtradas.length ? "none" : "block";
    marcarTarjetaActiva(q("resumen-tarjetas"), estado);
}

function refrescarTodo() {
    refrescarTecnico();
    pintarResumen();
    pintarTabla();
}

// ---------- Modal ----------

function abrirModal(codigo) {
    const i = buscarIncidencia(codigo);
    if (!i || i.tecnico_asignado_id !== tecnicoActual.id) return;
    codigoAbierto = codigo;
    mostrarAvisoForm(mensajeModal, "");
    pintarModal();
    if (!modal.open) modal.showModal();
}

function pintarModal() {
    const i = buscarIncidencia(codigoAbierto);
    if (!i || i.tecnico_asignado_id !== tecnicoActual.id) {
        // Ya no es suya (por ejemplo, tras escalar)
        if (modal.open) modal.close();
        return;
    }
    q("mt-codigo").textContent = "Código: " + i.codigo;
    q("mt-general").innerHTML = htmlGrid([
        ["Título", i.titulo],
        ["Tipo", i.tipo === "aviso_proveedor" ? "Aviso de proveedor" : "Incidencia"],
        ["Área", nombreAreaDatos(i.area)],
        ["Prioridad", i.prioridad],
        ["Estado", i.estado],
        ["Nivel requerido", i.nivel_soporte],
        ["Creada", formatearFechaHora(i.fecha_creacion)],
        ["Última actualización", formatearFechaHora(i.fecha_actualizacion)]
    ].concat(paresSLA(i)));
    q("mt-descripcion").textContent = i.descripcion || "—";
    q("mt-solicitante").innerHTML = htmlGrid(filaSolicitante(i));

    const editable = ESTADOS_ACTIVOS.includes(i.estado);
    q("mt-diagnostico").value = i.diagnostico || "";
    q("mt-respuesta").value = i.respuesta_soporte || "";
    q("mt-notas").value = i.notas_internas || "";
    ["mt-diagnostico", "mt-respuesta", "mt-notas"].forEach(id => { q(id).disabled = !editable; });
    q("mt-acciones-textos").hidden = !editable;

    // Estados posibles
    const siguientes = TRANSICIONES_TECNICO[i.estado] || [];
    q("mt-nuevo-estado").innerHTML = siguientes.map(e =>
        '<option value="' + escaparHTML(e) + '">' + escaparHTML(e) + "</option>").join("");
    q("mt-seccion-estado").hidden = siguientes.length === 0;

    // Niveles de escalado
    const superiores = NIVELES.filter(n => nivelNumero(n) > nivelNumero(i.nivel_soporte));
    q("mt-nivel-destino").innerHTML = superiores.map(n =>
        '<option value="' + n + '">' + n + "</option>").join("");
    q("mt-seccion-escalar").hidden = !(editable && superiores.length);
    q("mt-motivo-escalado").value = "";

    q("mt-seccion-equipo").hidden = !editable;
    pintarSelectorEquipo(i);

    q("form-comentario").hidden = !editable;
    renderComentarios(q("mt-comentarios"), i.codigo, true);
    renderHistorial(q("mt-historial"), i.codigo);
}

// Equipos del solicitante primero y después el resto del inventario en servicio
function pintarSelectorEquipo(i) {
    const selector = q("mt-equipo");
    const propios = i.usuario_id ? equiposDeUsuario(i.usuario_id) : [];
    const resto = obtenerEquipos()
        .filter(e => e.estado !== "Retirado" && !propios.some(p => p.codigo === e.codigo))
        .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
    const texto = e => e.codigo + " · " + e.tipo + " " + e.marca + " " + e.modelo +
        (e.usuario_id ? " · " + nombreUsuarioPorId(e.usuario_id) : "");

    selector.replaceChildren(new Option("Ninguno", ""));
    [["Equipos del solicitante", propios], ["Resto del inventario", resto]].forEach(([titulo, lista]) => {
        if (!lista.length) return;
        const grupo = document.createElement("optgroup");
        grupo.label = titulo;
        lista.forEach(e => grupo.appendChild(new Option(texto(e), e.codigo)));
        selector.appendChild(grupo);
    });

    const actual = normalizarCodigoEquipo(i.equipo_codigo);
    // Si el equipo actual ya no está en servicio se muestra igualmente
    if (actual && !selector.querySelector('option[value="' + CSS.escape(actual) + '"]')) {
        selector.appendChild(new Option(actual + " (retirado o fuera del inventario)", actual));
    }
    selector.value = actual;

    q("mt-ficha-equipo").hidden = !actual;
    q("mt-separador-equipo").hidden = !actual;
    q("mt-ficha-equipo").href = "inventario.html?equipo=" + encodeURIComponent(actual);
}

q("mt-guardar-equipo").addEventListener("click", function () {
    const r = cambiarEquipoIncidencia(codigoAbierto, q("mt-equipo").value, tecnicoActual.id);
    if (!r.ok) return mostrarAvisoForm(mensajeModal, r.error, "error");
    mostrarAvisoForm(mensajeModal, r.sinCambios ? "El equipo no ha cambiado." : "Equipo guardado.", "ok");
    pintarModal();
    refrescarTodo();
});

// Al volver de dar de alta un equipo en otra pestaña, la lista se actualiza
window.addEventListener("focus", function () {
    const i = modal.open && buscarIncidencia(codigoAbierto);
    if (i) pintarSelectorEquipo(i);
});

function textosActuales() {
    return {
        diagnostico: q("mt-diagnostico").value,
        respuesta_soporte: q("mt-respuesta").value,
        notas_internas: q("mt-notas").value
    };
}

q("form-textos").addEventListener("submit", function (e) {
    e.preventDefault();
    const r = guardarTextosTecnico(codigoAbierto, tecnicoActual.id, textosActuales());
    if (!r.ok) return mostrarAvisoForm(mensajeModal, r.error, "error");
    mostrarAvisoForm(mensajeModal, r.sinCambios ? "No había cambios que guardar." : "Textos guardados.", "ok");
    pintarModal();
    refrescarTodo();
});

q("mt-aplicar-estado").addEventListener("click", function () {
    const nuevo = q("mt-nuevo-estado").value;
    if (!nuevo) return;
    const textos = textosActuales();
    // Guarda antes los textos para que la validación de «Resuelta» los vea
    const guardado = guardarTextosTecnico(codigoAbierto, tecnicoActual.id, textos);
    if (!guardado.ok) return mostrarAvisoForm(mensajeModal, guardado.error, "error");
    const r = cambiarEstadoTecnico(codigoAbierto, nuevo, tecnicoActual.id, textos);
    if (!r.ok) return mostrarAvisoForm(mensajeModal, r.error, "error");
    mostrarAvisoForm(mensajeModal, "Estado actualizado a «" + nuevo + "».", "ok");
    pintarModal();
    refrescarTodo();
});

q("mt-escalar").addEventListener("click", function () {
    const codigo = codigoAbierto;
    const r = escalarIncidencia(codigo, tecnicoActual.id, q("mt-nivel-destino").value, q("mt-motivo-escalado").value);
    if (!r.ok) return mostrarAvisoForm(mensajeModal, r.error, "error");
    modal.close();
    refrescarTodo();
    alert("La incidencia " + codigo + " se ha escalado y vuelve a la persona responsable.");
});

q("form-comentario").addEventListener("submit", function (e) {
    e.preventDefault();
    const texto = q("mt-comentario-texto").value;
    if (!texto.trim()) return mostrarAvisoForm(mensajeModal, "Escribe un comentario.", "error");
    const c = añadirComentario(codigoAbierto, tecnicoActual.id, q("mt-comentario-tipo").value, texto);
    if (!c) return mostrarAvisoForm(mensajeModal, "No se pudo guardar el comentario.", "error");
    registrarHistorial(codigoAbierto, tecnicoActual.id, "comentario",
        "Comentario " + (c.tipo === "interno" ? "interno" : "público") + " añadido.", null, null);
    q("mt-comentario-texto").value = "";
    mostrarAvisoForm(mensajeModal, "Comentario añadido.", "ok");
    pintarModal();
});

// ---------- Disponibilidad ----------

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

// ---------- Eventos ----------

tablaTecnico.addEventListener("click", function (e) {
    const boton = e.target.closest("[data-codigo]");
    if (boton) abrirModal(boton.dataset.codigo);
});

[buscador, filtroEstado, filtroPrioridad].forEach(el => {
    el.addEventListener(el === buscador ? "input" : "change", pintarTabla);
});

// Tarjetas de resumen: filtran la tabla por ese estado y limpian el resto de filtros
activarTarjetasFiltro(q("resumen-tarjetas"), function (filtro) {
    filtroEstado.value = filtro;
    buscador.value = "";
    filtroPrioridad.value = "Todas";
    pintarTabla();
    desplazarHasta(tablaTecnico.closest(".admin-listado"));
});

activarCierreModal(modal, q("mt-cerrar"), q("mt-cerrar-pie"));

// El buscador y las notificaciones de la barra superior abren aquí la ficha (shell.js)
Pompom.abrirIncidencia = abrirModal;
activarRespuestasPredefinidas(q("mt-plantilla"), q("mt-comentario-texto"), q("mt-comentario-tipo"),
    () => buscarIncidencia(codigoAbierto));
activarCierreSesionEquipo();

inicializarDatosDemo().then(() => {
    refrescarTecnico();
    if (!tecnicoActual) return;
    pintarPerfil();
    pintarResumen();
    pintarTabla();
});
