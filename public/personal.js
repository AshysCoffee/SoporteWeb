// ==========================================
// ALTAS Y BAJAS DE EMPLEADOS
// Responsable y administración piden altas y bajas; cada tarea tiene
// responsable y fecha. Los técnicos ven todo y marcan sus tareas.
// ==========================================

let usuarioActual = null;
let idAbierto = null;

const q = id => document.getElementById(id);
const mensajeProceso = q("mensaje-proceso");
const mensajeNuevo = q("mensaje-nuevo");
const modalProceso = q("modal-proceso");

function esGestion() {
    return ROLES_GESTION.includes(usuarioActual.rol);
}

function fechaDia(texto) {
    return formatearFecha(texto + "T12:00:00");
}

function hoyTexto() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function hechas(p) {
    return p.tareas.filter(t => t.hecha).length;
}

function vencidas(p) {
    return p.estado === "abierto" ? p.tareas.filter(tareaVencida).length : 0;
}

function tieneTareasMias(p) {
    return p.estado === "abierto" && p.tareas.some(t => !t.hecha && t.responsable_id === usuarioActual.id);
}

// ---------- Lista ----------

function procesosFiltrados() {
    const texto = q("buscar-proceso").value.trim().toLowerCase();
    const estado = q("filtro-estado").value;
    const tipo = q("filtro-tipo").value;
    return obtenerProcesos()
        .filter(p => estado !== "abiertos" || p.estado === "abierto")
        .filter(p => estado !== "completados" || p.estado !== "abierto")
        .filter(p => estado !== "mias" || tieneTareasMias(p))
        .filter(p => !tipo || p.tipo === tipo)
        .filter(p => !texto || [p.codigo, p.persona_nombre, p.sede, p.puesto].join(" ").toLowerCase().includes(texto))
        .sort((x, y) => (y.urgente - x.urgente) || (vencidas(y) - vencidas(x)) ||
            x.fecha_efectiva.localeCompare(y.fecha_efectiva));
}

function itemProcesoHTML(p) {
    const marcas = [];
    if (p.urgente && p.estado === "abierto") marcas.push("urgente");
    const nVencidas = vencidas(p);
    if (nVencidas) marcas.push(nVencidas + (nVencidas === 1 ? " vencida" : " vencidas"));
    return '<button type="button" class="item" data-id="' + p.id + '"' +
        (p.id === idAbierto ? ' aria-current="true"' : "") + ">" +
        '<span class="item-l1"><span class="codigo-ticket">' + escaparHTML(p.codigo) + "</span>" +
        "<span>" + (p.tipo === "alta" ? "Alta" : "Baja") + "</span>" +
        (marcas.length ? '<span class="sla-vencido">' + escaparHTML(marcas.join(" · ")) + "</span>" : "") +
        '<span class="derecha">' + escaparHTML(fechaDia(p.fecha_efectiva)) + "</span></span>" +
        '<span class="item-titulo">' + escaparHTML(p.persona_nombre) + "</span>" +
        '<span class="item-l3"><span>' + escaparHTML([p.sede, p.puesto].filter(Boolean).join(" · ") || "—") + "</span>" +
        "<span>" + (p.estado === "abierto" ? hechas(p) + " de " + p.tareas.length + " tareas" : "Completada") +
        "</span></span></button>";
}

function pintarLista() {
    const lista = procesosFiltrados();
    q("lista-procesos").innerHTML = lista.length
        ? lista.map(itemProcesoHTML).join("")
        : '<p class="texto-suave" style="padding:16px">No hay solicitudes con estos filtros.</p>';
    q("total-lista").textContent = lista.length + (lista.length === 1 ? " solicitud" : " solicitudes");
}

// ---------- Resumen ----------

function cifraHTML(valor, etiqueta, detalle, alerta) {
    return '<div class="cifra' + (alerta ? " alerta" : "") + '"><div class="v">' + escaparHTML(String(valor)) +
        '</div><div class="l">' + escaparHTML(etiqueta) + "</div>" +
        (detalle ? '<div class="d">' + escaparHTML(detalle) + "</div>" : "") + "</div>";
}

function pintarResumen() {
    const abiertos = obtenerProcesos().filter(p => p.estado === "abierto");
    const mias = tareasPendientesDe(usuarioActual.id);
    const totalVencidas = abiertos.reduce((n, p) => n + vencidas(p), 0);
    const limite = new Date();
    limite.setDate(limite.getDate() + 14);
    const proximas = abiertos
        .filter(p => new Date(p.fecha_efectiva + "T12:00:00") <= limite)
        .sort((x, y) => x.fecha_efectiva.localeCompare(y.fecha_efectiva));

    q("cifras").innerHTML =
        cifraHTML(abiertos.filter(p => p.tipo === "alta").length, "Altas en curso") +
        cifraHTML(abiertos.filter(p => p.tipo === "baja").length, "Bajas en curso") +
        cifraHTML(mias.length, "Tareas tuyas pendientes") +
        cifraHTML(totalVencidas, "Tareas vencidas", "De todo el equipo", totalVencidas > 0);

    q("lista-mis-tareas").innerHTML = mias.length ? mias
        .sort((x, y) => x.tarea.fecha_limite.localeCompare(y.tarea.fecha_limite))
        .map(r => '<li><a href="?proceso=' + r.proceso.id + '" data-id="' + r.proceso.id + '">' +
            escaparHTML(r.tarea.texto) + '<span class="meta">' +
            escaparHTML(r.proceso.codigo + " · " + r.proceso.persona_nombre + " · antes del " + fechaDia(r.tarea.fecha_limite)) +
            (tareaVencida(r.tarea) ? ' · <span class="sla-vencido">vencida</span>' : "") + "</span></a></li>").join("")
        : '<li class="texto-suave">No tienes tareas pendientes.</li>';

    q("lista-proximas").innerHTML = proximas.length ? proximas
        .map(p => '<li><a href="?proceso=' + p.id + '" data-id="' + p.id + '">' + escaparHTML(p.persona_nombre) +
            '<span class="meta">' + escaparHTML((p.tipo === "alta" ? "Se incorpora el " : "Último día: ") +
                fechaDia(p.fecha_efectiva) + " · " + hechas(p) + " de " + p.tareas.length + " tareas hechas") +
            "</span></a></li>").join("")
        : '<li class="texto-suave">Nada en las próximas dos semanas.</li>';
}

// ---------- Solicitud ----------

function abrirProceso(id) {
    const p = buscarProceso(id);
    if (!p) return false;
    idAbierto = p.id;
    mostrarAvisoForm(mensajeProceso, "");
    q("resumen").hidden = true;
    q("ficha").hidden = false;
    document.body.classList.add("viendo-ficha");
    pintarProceso();
    pintarLista();
    q("detalle").scrollTop = 0;
    q("p-titulo").focus({ preventScroll: true });
    return true;
}

function cerrarProceso() {
    idAbierto = null;
    q("ficha").hidden = true;
    q("resumen").hidden = false;
    document.body.classList.remove("viendo-ficha");
    pintarResumen();
    pintarLista();
}

// Por qué no se puede marcar una tarea (o "" si se puede)
function bloqueoTarea(p, t) {
    if (p.estado !== "abierto") return "La solicitud está completada.";
    if (!esGestion() && t.responsable_id !== usuarioActual.id) return "Asignada a otra persona.";
    if (!t.hecha && t.accion && t.accion.tipo === "desactivar_cuenta" && usuarioActual.rol !== "admin") {
        return "Solo administración puede desactivar la cuenta.";
    }
    return "";
}

function celdaResponsable(p, t) {
    if (!esGestion() || t.hecha || p.estado !== "abierto") return escaparHTML(nombreUsuarioPorId(t.responsable_id));
    const opciones = personasDelEquipo().map(u => '<option value="' + u.id + '"' +
        (u.id === t.responsable_id ? " selected" : "") + ">" + escaparHTML(u.nombre_completo) + "</option>").join("");
    return '<select data-reasignar="' + t.id + '" aria-label="Responsable de: ' + escaparHTML(t.texto) + '">' +
        (personasDelEquipo().some(u => u.id === t.responsable_id) ? "" : '<option value="">Sin responsable</option>') +
        opciones + "</select>";
}

function filaTareaHTML(p, t) {
    const bloqueo = bloqueoTarea(p, t);
    const accion = t.accion && t.accion.tipo === "recoger_equipo" ? "Al marcarla, el equipo pasa a almacén en el inventario."
        : t.accion && t.accion.tipo === "desactivar_cuenta" ? "Al marcarla, la cuenta se desactiva."
        : "";
    const hechaPor = t.hecha
        ? "Hecha por " + nombreUsuarioPorId(t.hecha_por) + " el " + formatearFecha(t.fecha_hecha) : "";
    const detalle = [hechaPor, !t.hecha ? accion : "", bloqueo && !t.hecha ? bloqueo : ""].filter(Boolean).join(" ");
    return "<tr" + (t.hecha ? ' class="tarea-hecha"' : "") + ">" +
        '<td><input type="checkbox" data-tarea="' + t.id + '"' + (t.hecha ? " checked" : "") +
        (bloqueo ? " disabled" : "") + ' aria-label="' + escaparHTML(t.texto) + '"></td>' +
        "<td><span class=\"tarea-texto\">" + escaparHTML(t.texto) + "</span>" +
        (detalle ? '<span class="texto-suave tarea-detalle">' + escaparHTML(detalle) + "</span>" : "") + "</td>" +
        "<td>" + celdaResponsable(p, t) + "</td>" +
        "<td>" + escaparHTML(fechaDia(t.fecha_limite)) +
        (tareaVencida(t) ? ' <span class="sla-vencido">vencida</span>' : "") + "</td></tr>";
}

function pintarProceso() {
    const p = buscarProceso(idAbierto);
    if (!p) { cerrarProceso(); return; }
    q("p-codigo").textContent = p.codigo + " · " + (p.tipo === "alta" ? "Alta" : "Baja") + (p.sede ? " · " + p.sede : "");
    q("p-titulo").textContent = p.persona_nombre;
    q("p-subtitulo").textContent = (p.tipo === "alta" ? "Se incorpora el " : "Último día: ") + fechaDia(p.fecha_efectiva) +
        (p.estado === "abierto" ? "" : " · completada el " + formatearFecha(p.fecha_cierre));
    q("p-urgente").hidden = !(p.urgente && p.estado === "abierto");
    q("p-notas").hidden = !p.notas;
    q("p-notas").textContent = p.notas || "";

    const nVencidas = vencidas(p);
    q("p-progreso").textContent = hechas(p) + " de " + p.tareas.length + " tareas hechas" +
        (nVencidas ? " · " + nVencidas + (nVencidas === 1 ? " vencida" : " vencidas") : "") + ".";
    q("p-tareas").innerHTML = p.tareas
        .slice().sort((x, y) => (x.hecha - y.hecha) || x.fecha_limite.localeCompare(y.fecha_limite))
        .map(t => filaTareaHTML(p, t)).join("");

    const cuenta = p.usuario_id ? usuarioPorId(p.usuario_id) : null;
    q("p-propiedades").innerHTML = htmlPropiedades([
        ["Tipo", p.tipo === "alta" ? "Alta (incorporación)" : "Baja (salida)" + (p.urgente ? ", urgente" : "")],
        ["Persona", p.persona_nombre],
        ["Cuenta", cuenta ? (cuenta.email_empresa || cuenta.usuario || "") + (cuenta.activo ? " (activa)" : " (desactivada)") : "—"],
        ["Sede", p.sede],
        ["Puesto", p.puesto],
        [p.tipo === "alta" ? "Incorporación" : "Último día", fechaDia(p.fecha_efectiva)],
        ["Pedida por", nombreUsuarioPorId(p.solicitado_por)],
        ["Pedida el", formatearFecha(p.fecha_solicitud)],
        ["Estado", p.estado === "abierto" ? "En curso" : "Completada"]
    ]);
}

q("p-tareas").addEventListener("change", function (e) {
    const casilla = e.target.closest("input[data-tarea]");
    const selector = e.target.closest("select[data-reasignar]");
    if (casilla) {
        const r = marcarTareaProceso(idAbierto, Number(casilla.dataset.tarea), casilla.checked, usuarioActual);
        if (!r.ok) {
            casilla.checked = !casilla.checked;
            mostrarAvisoForm(mensajeProceso, r.error, "error");
            return;
        }
        pintarProceso();
        pintarLista();
        mostrarAvisoForm(mensajeProceso,
            r.completo ? "Todas las tareas hechas: la solicitud queda completada." + (r.aviso ? " " + r.aviso : "")
                : r.aviso || "", "ok");
    } else if (selector) {
        const r = reasignarTareaProceso(idAbierto, Number(selector.dataset.reasignar), selector.value, usuarioActual);
        if (!r.ok) { mostrarAvisoForm(mensajeProceso, r.error, "error"); pintarProceso(); return; }
        pintarProceso();
        mostrarAvisoForm(mensajeProceso, "Tarea reasignada a " + nombreUsuarioPorId(Number(selector.value)) + ".", "ok");
    }
    Pompom.refrescar();
});

q("p-volver").addEventListener("click", cerrarProceso);

// ---------- Nueva solicitud ----------

function tipoElegido() {
    return document.querySelector('input[name="n-tipo"]:checked').value;
}

function actualizarFormularioTipo() {
    const baja = tipoElegido() === "baja";
    q("campos-alta").hidden = baja;
    q("campos-baja").hidden = !baja;
    q("n-fecha-etiqueta").textContent = baja ? "Último día de trabajo *" : "Fecha de incorporación *";
    actualizarEquiposBaja();
}

function actualizarEquiposBaja() {
    const id = Number(q("n-usuario").value);
    const equipos = id ? equiposDeUsuario(id) : [];
    q("n-equipos").textContent = !id ? "" : equipos.length
        ? "Tiene asignados: " + equipos.map(e => e.codigo).join(", ") + ". Se añadirá una tarea para recoger cada uno."
        : "No tiene equipos asignados en el inventario.";
}

function abrirNuevo() {
    q("form-proceso").reset();
    q("n-sede").innerHTML = '<option value="">Elige una sede</option>' +
        obtenerSedes(false).map(s => '<option>' + escaparHTML(s) + "</option>").join("");
    const conBaja = new Set(obtenerProcesos().filter(p => p.tipo === "baja" && p.estado === "abierto").map(p => p.usuario_id));
    q("n-usuario").innerHTML = '<option value="">Elige una persona</option>' + obtenerUsuarios()
        .filter(u => u.activo && ["empleado", "tecnico", "responsable"].includes(u.rol) && !conBaja.has(u.id))
        .sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo, "es"))
        .map(u => '<option value="' + u.id + '">' + escaparHTML(u.nombre_completo + (u.sede ? " · " + u.sede : "")) + "</option>")
        .join("");
    q("n-fecha").value = hoyTexto();
    actualizarFormularioTipo();
    mostrarAvisoForm(mensajeNuevo, "", "error");
    modalProceso.showModal();
}

document.querySelectorAll('input[name="n-tipo"]').forEach(r => r.addEventListener("change", actualizarFormularioTipo));
q("n-usuario").addEventListener("change", actualizarEquiposBaja);
q("nuevo-proceso").addEventListener("click", abrirNuevo);
activarCierreModal(modalProceso, q("nuevo-cerrar"), q("nuevo-cancelar"));

q("form-proceso").addEventListener("submit", function (e) {
    e.preventDefault();
    const r = crearProceso({
        tipo: tipoElegido(),
        persona_nombre: q("n-nombre").value,
        usuario_id: q("n-usuario").value,
        sede: q("n-sede").value,
        puesto: q("n-puesto").value,
        fecha_efectiva: q("n-fecha").value,
        urgente: q("n-urgente").checked,
        notas: q("n-notas").value
    }, usuarioActual);
    if (!r.ok) { mostrarAvisoForm(mensajeNuevo, r.error, "error"); return; }
    modalProceso.close();
    q("filtro-estado").value = "abiertos";
    abrirProceso(r.proceso.id);
    mostrarAvisoForm(mensajeProceso, "Solicitud creada con " + r.proceso.tareas.length + " tareas.", "ok");
});

// ---------- Lista y enlaces ----------

q("lista-procesos").addEventListener("click", function (e) {
    const item = e.target.closest(".item[data-id]");
    if (item) abrirProceso(Number(item.dataset.id));
});

q("resumen").addEventListener("click", function (e) {
    const enlace = e.target.closest("a[data-id]");
    if (!enlace) return;
    e.preventDefault();
    abrirProceso(Number(enlace.dataset.id));
});

["buscar-proceso", "filtro-estado", "filtro-tipo"].forEach(id => q(id).addEventListener("input", pintarLista));

// ---------- Inicio ----------

activarCierreSesionEquipo();

window.addEventListener("storage", function () {
    pintarLista();
    if (idAbierto) pintarProceso(); else pintarResumen();
});

inicializarDatosDemo().then(() => {
    usuarioActual = obtenerUsuarioSesion();
    if (!usuarioActual) return;
    q("nuevo-proceso").hidden = !esGestion();
    // Los técnicos empiezan viendo lo que les toca
    if (!esGestion() && tareasPendientesDe(usuarioActual.id).length) q("filtro-estado").value = "mias";
    pintarLista();
    pintarResumen();

    const id = new URLSearchParams(location.search).get("proceso");
    if (id) {
        abrirProceso(Number(id));
        history.replaceState(null, "", location.pathname);
    }
});
