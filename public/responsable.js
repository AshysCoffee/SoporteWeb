// ==========================================
// PANEL DE SOPORTE (responsable y administración)
// Paneles: cola, supervisión, incidencias graves, equipo e informes.
// Se cambia de panel desde la columna de vistas (shell.js).
// ==========================================

let responsable = null;
let codigoGestion = null;
let panelActual = "panel-cola";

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

// Marca corta del origen de una incidencia en la cola
function origenTexto(i) {
    const t = (i.traspasos || [])[(i.traspasos || []).length - 1];
    if (t && t.devolucion && t.de_nivel === i.nivel_soporte) return "devuelta por " + t.a_nivel;
    if (traspasoVigente(i)) return "escalada desde " + traspasoVigente(i).de_nivel;
    if (i.reaperturas > 0) return "reabierta";
    return "";
}

// ---------- Paneles y vistas ----------

// Cada vista de la columna lateral: panel y, en supervisión, sus filtros
const VISTAS = {
    cola: { panel: "panel-cola" },
    escaladas: { panel: "panel-supervision", estado: "Escalada", prioridad: "Todas", sla: "Todos", texto: "Escaladas a un nivel superior." },
    abiertas: { panel: "panel-supervision", estado: "Abiertas", prioridad: "Todas", sla: "Todos", texto: "Todas las incidencias abiertas." },
    riesgo: { panel: "panel-supervision", estado: "Abiertas", prioridad: "Todas", sla: "riesgo", texto: "Abiertas con el plazo vencido o a punto de vencer." },
    alta: { panel: "panel-supervision", estado: "Abiertas", prioridad: "Alta", sla: "Todos", texto: "Abiertas de prioridad alta." },
    reabiertas: { panel: "panel-supervision", estado: "reabiertas", prioridad: "Todas", sla: "Todos", texto: "El solicitante dijo que el problema seguía." },
    graves: { panel: "panel-graves" },
    equipo: { panel: "panel-equipo" },
    informes: { panel: "panel-informes" }
};

function mostrarPanel(id) {
    panelActual = id;
    document.querySelectorAll(".panel-vista").forEach(p => { p.hidden = p.id !== id; });
    if (id === "panel-informes") pintarInformes();
    if (id === "panel-graves") pintarGraves();
    window.scrollTo(0, 0);
}

Pompom.aplicarVista = function (vista) {
    const v = VISTAS[vista];
    if (!v) return false;
    if (v.panel === "panel-supervision") {
        q("sup-buscar").value = "";
        q("sup-tecnico").value = "Todos";
        q("sup-estado").value = v.estado;
        q("sup-prioridad").value = v.prioridad;
        q("sup-sla").value = v.sla;
        q("descripcion-supervision").textContent = v.texto;
        pintarSupervision();
    }
    mostrarPanel(v.panel);
    return true;
};

// ---------- Cola ----------

function filaIncidencia(i, columnas, textoBoton) {
    const origen = origenTexto(i);
    const celdas = {
        codigo: '<span class="codigo-ticket">' + escaparHTML(i.codigo) + "</span>",
        titulo: escaparHTML(i.titulo) + (origen ? '<div class="texto-suave">' + escaparHTML(origen) + "</div>" : ""),
        area: escaparHTML(nombreAreaDatos(i.area)),
        prioridad: badgePrioridad(i.prioridad),
        nivel: escaparHTML(i.nivel_soporte),
        estado: badgeEstado(i.estado),
        sla: badgeSLA(slaResolucion(i)),
        tecnico: i.tecnico_asignado_id !== null
            ? escaparHTML(nombreUsuarioPorId(i.tecnico_asignado_id))
            : '<span class="sin-asignar-texto">Sin asignar</span>',
        antiguedad: escaparHTML(esAbierta(i) ? antiguedadTexto(i.fecha_creacion) : "—"),
        accion: '<button type="button" class="btn-ver-detalle" data-codigo="' + escaparHTML(i.codigo) + '">' + textoBoton + "</button>"
    };
    return '<tr class="' + (esAntigua(i) ? "fila-antigua" : "") + '">' +
        columnas.map(c => "<td>" + celdas[c] + "</td>").join("") + "</tr>";
}

function pintarCola() {
    const cola = obtenerIncidenciasDatos().filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado)).sort(ordenCola);
    q("tabla-cola").innerHTML = cola.map(i => filaIncidencia(i,
        ["codigo", "titulo", "area", "prioridad", "nivel", "estado", "sla", "antiguedad", "accion"], "Asignar")).join("");
    q("vacio-cola").hidden = cola.length > 0;
}

// ---------- Supervisión ----------

let supervisionVisible = [];

function pintarFiltroTecnicos() {
    const sel = q("sup-tecnico");
    const actual = sel.value;
    sel.innerHTML = '<option value="Todos">Todos los técnicos</option><option value="Ninguno">Sin técnico</option>' +
        obtenerTecnicos(false).map(t => '<option value="' + t.id + '">' + escaparHTML(t.nombre_completo) + "</option>").join("");
    sel.value = [...sel.options].some(o => o.value === actual) ? actual : "Todos";
}

function pintarSupervision() {
    const texto = q("sup-buscar").value.trim().toLowerCase();
    const estado = q("sup-estado").value;
    const tecnico = q("sup-tecnico").value;
    const prioridad = q("sup-prioridad").value;
    const sla = q("sup-sla").value;

    const lista = obtenerIncidenciasDatos()
        .filter(i => estado === "Abiertas" ? esAbierta(i)
            : estado === "reabiertas" ? esAbierta(i) && i.reaperturas > 0
                : estadoCoincide(i.estado, estado))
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

    q("tabla-supervision").innerHTML = lista.map(i => filaIncidencia(i,
        ["codigo", "titulo", "prioridad", "estado", "sla", "tecnico", "antiguedad", "accion"], "Gestionar")).join("");
    supervisionVisible = lista;
    q("vacio-supervision").hidden = lista.length > 0;
}

// ---------- Equipo ----------

function pintarEquipo() {
    q("tabla-equipo").innerHTML = obtenerTecnicos(false).map(t =>
        "<tr><td>" + escaparHTML(t.nombre_completo) + '<div class="texto-suave">' + escaparHTML(t.sede || "") + "</div></td>" +
        "<td>" + escaparHTML(t.nivel_soporte || "—") + "</td>" +
        "<td>" + chips((t.especialidades || []).map(nombreAreaDatos)) + "</td>" +
        "<td>" + escaparHTML(t.horario || "—") + "</td>" +
        "<td>" + (!t.activo ? '<span class="etiqueta-inactivo">Cuenta inactiva</span>'
            : t.disponible ? '<span class="estado e-ok">Disponible</span>'
                : '<span class="estado e-espera">No disponible</span>') + "</td>" +
        "<td>" + barraCargaHTML(cargaDeTecnico(t.id), t.max_tickets || 0) + "</td></tr>"
    ).join("");
}

// ---------- Incidencias graves ----------

function mensajeGraves(texto, tipo) {
    mostrarAvisoForm(q("mensaje-graves"), texto, tipo);
    q("mensaje-graves").classList.add("mensaje-seccion");
}

function bloqueGraveHTML(g) {
    const sedes = g.sedes.length ? g.sedes.join(", ") : "Todas las sedes";
    const vinculadas = g.incidencias.map(buscarIncidencia).filter(Boolean);
    const sugeridas = sugerenciasParaGrave(g);
    const proxima = new Date(g.proxima_actualizacion);
    const tarde = proxima < new Date();
    const afectados = g.afectados.map(a => nombreUsuarioPorId(a.usuario_id));

    return '<article class="panel-bloque" data-grave="' + g.id + '">' +
        '<div class="panel-bloque-cabecera"><div>' +
        '<span class="codigo-ticket">' + escaparHTML(g.codigo) + "</span> · " + escaparHTML(nombreAreaDatos(g.area)) + " · " + escaparHTML(sedes) +
        "<h3>" + escaparHTML(g.titulo) + "</h3></div>" +
        '<span class="' + (tarde ? "sla-vencido" : "texto-suave") + '">' +
        (tarde ? "Actualización atrasada " + escaparHTML(duracionTexto(Date.now() - proxima.getTime()))
            : "Próxima actualización " + escaparHTML(fechaRelativa(g.proxima_actualizacion))) + "</span></div>" +
        '<div class="panel-bloque-cuerpo" style="display:grid;gap:18px">' +

        '<div class="cifras-linea">' +
        '<div class="cifra"><div class="v">' + escaparHTML(duracionTexto(Date.now() - new Date(g.fecha_inicio).getTime())) + '</div><div class="l">Activa desde hace</div></div>' +
        '<div class="cifra"><div class="v">' + g.afectados.length + '</div><div class="l">Personas afectadas</div>' +
        (afectados.length ? '<div class="d">' + escaparHTML(afectados.slice(0, 4).join(", ") + (afectados.length > 4 ? "…" : "")) + "</div>" : "") + "</div>" +
        '<div class="cifra"><div class="v">' + vinculadas.length + '</div><div class="l">Incidencias vinculadas</div></div></div>' +

        "<section><h4 class=\"titulo-seccion\">Novedades publicadas</h4><ol class=\"linea-tiempo\">" +
        g.actualizaciones.slice().reverse().map(a => "<li>" + escaparHTML(a.texto) + '<span class="meta">' +
            escaparHTML(fechaRelativa(a.fecha) + " · " + nombreUsuarioPorId(a.autor_id)) + "</span></li>").join("") + "</ol></section>" +

        '<form class="form-bloque" data-accion="actualizar" style="gap:6px">' +
        '<label for="act-' + g.id + '">Publicar una novedad</label>' +
        '<textarea id="act-' + g.id + '" name="texto" maxlength="800" placeholder="Qué sabemos ahora y qué estamos haciendo"></textarea>' +
        '<div class="fila-acciones"><label for="cad-' + g.id + '" class="texto-suave" style="font-weight:400">Siguiente en</label>' +
        '<select id="cad-' + g.id + '" name="cadencia" style="width:auto;flex:none"><option value="30">30 min</option><option value="60" selected>1 h</option><option value="120">2 h</option><option value="240">4 h</option></select>' +
        '<button type="submit" class="btn-secundario">Publicar</button></div></form>' +

        "<section><h4 class=\"titulo-seccion\">Incidencias vinculadas</h4>" +
        (vinculadas.length ? '<ul class="lista-simple">' + vinculadas.map(i =>
            '<li style="display:flex;justify-content:space-between;gap:12px"><span><button type="button" class="btn-ver-detalle" data-codigo="' + escaparHTML(i.codigo) + '">' +
            escaparHTML(i.codigo) + "</button> " + escaparHTML(i.titulo) + '<span class="meta">' + escaparHTML(nombreSolicitanteDatos(i)) + " · " + escaparHTML(i.estado) + "</span></span>" +
            '<button type="button" class="btn-texto" data-desvincular="' + escaparHTML(i.codigo) + '">Desvincular</button></li>').join("") + "</ul>"
            : '<p class="texto-suave">Ninguna todavía.</p>') + "</section>" +

        (sugeridas.length ? '<section class="nota nota-aviso"><strong>Pueden ser el mismo problema</strong>' +
            '<p class="texto-suave">Abiertas de la misma área y sede desde poco antes del inicio.</p><ul class="lista-simple" style="margin-top:6px">' +
            sugeridas.map(i => '<li style="display:flex;justify-content:space-between;gap:12px"><span><span class="codigo-ticket">' +
                escaparHTML(i.codigo) + "</span> " + escaparHTML(i.titulo) + '<span class="meta">' + escaparHTML(nombreSolicitanteDatos(i) + " · " + fechaRelativa(i.fecha_creacion)) +
                '</span></span><button type="button" class="btn-secundario" data-vincular="' + escaparHTML(i.codigo) + '">Vincular</button></li>').join("") +
            "</ul></section>" : "") +

        '<form class="form-bloque nota nota-ok" data-accion="resolver" style="gap:6px">' +
        '<label for="res-' + g.id + '">Resolver: qué se ha hecho (lo leerán todos los afectados)</label>' +
        '<textarea id="res-' + g.id + '" name="texto" maxlength="1000"></textarea>' +
        '<div class="fila-acciones"><button type="submit">' + (vinculadas.length ? "Resolver y cerrar " + vinculadas.length + (vinculadas.length === 1 ? " incidencia" : " incidencias") : "Marcar como resuelta") + "</button>" +
        '<span class="texto-suave">Cada solicitante podrá confirmar o reabrir la suya.</span></div></form>' +
        "</div></article>";
}

function pintarGraves() {
    const graves = obtenerGraves();
    const activas = graves.filter(g => g.estado === "activa");
    q("graves-activas").innerHTML = activas.length ? activas.map(bloqueGraveHTML).join("")
        : '<p class="texto-vacio panel-bloque">No hay ninguna incidencia grave activa.</p>';
    const resueltas = graves.filter(g => g.estado === "resuelta")
        .sort((a, b) => new Date(b.fecha_resolucion) - new Date(a.fecha_resolucion));
    q("tabla-graves-resueltas").innerHTML = resueltas.length ? resueltas.map(g =>
        '<tr><td><span class="codigo-ticket">' + escaparHTML(g.codigo) + "</span></td><td>" + escaparHTML(g.titulo) + "</td>" +
        "<td>" + escaparHTML(duracionTexto(new Date(g.fecha_resolucion) - new Date(g.fecha_inicio))) + "</td>" +
        '<td class="num">' + g.afectados.length + '</td><td class="num">' + g.incidencias.length + "</td>" +
        "<td>" + escaparHTML(g.resolucion) + "</td></tr>").join("")
        : '<tr><td colspan="6" class="texto-suave">Todavía no hay incidencias graves resueltas.</td></tr>';
}

q("graves-activas").addEventListener("submit", function (e) {
    e.preventDefault();
    const form = e.target;
    const id = Number(form.closest("[data-grave]").dataset.grave);
    let r;
    if (form.dataset.accion === "actualizar") {
        r = publicarActualizacionGrave(id, form.elements.texto.value, form.elements.cadencia.value, responsable);
        if (r.ok) mensajeGraves("Novedad publicada en el portal.", "ok");
    } else {
        r = resolverGrave(id, form.elements.texto.value, responsable);
        if (r.ok) mensajeGraves("Incidencia grave resuelta. " + r.resueltas + (r.resueltas === 1 ? " incidencia pasa" : " incidencias pasan") + " a «Resuelta».", "ok");
    }
    if (!r.ok) return mensajeGraves(r.error, "error");
    refrescarTodo();
    pintarGraves();
});

q("graves-activas").addEventListener("click", function (e) {
    const caja = e.target.closest("[data-grave]");
    if (!caja) return;
    const id = Number(caja.dataset.grave);
    const vincular = e.target.closest("[data-vincular]");
    const desvincular = e.target.closest("[data-desvincular]");
    const ver = e.target.closest("[data-codigo]");
    let r = null;
    if (vincular) r = vincularIncidenciaGrave(id, vincular.dataset.vincular, responsable);
    else if (desvincular) r = desvincularIncidenciaGrave(id, desvincular.dataset.desvincular, responsable);
    else if (ver) return abrirGestion(ver.dataset.codigo);
    if (!r) return;
    if (!r.ok) return mensajeGraves(r.error, "error");
    mensajeGraves("", "");
    pintarGraves();
    refrescarTodo();
});

// Ventana para declarar una grave (desde el panel o desde una incidencia)
const modalGrave = q("modal-grave");

function abrirDeclararGrave(codigoOrigen) {
    q("form-grave").reset();
    mostrarAvisoForm(q("mensaje-grave"), "", "error");
    q("grave-sedes").innerHTML = obtenerSedes(false).map(s =>
        '<label><input type="checkbox" value="' + escaparHTML(s) + '"> ' + escaparHTML(s) + "</label>").join("");
    q("grave-origen").value = codigoOrigen || "";
    const origen = codigoOrigen ? buscarIncidencia(codigoOrigen) : null;
    q("grave-origen-texto").hidden = !origen;
    if (origen) {
        q("grave-origen-texto").textContent = "Se vinculará " + origen.codigo + " («" + origen.titulo + "»).";
        q("grave-area").value = origen.area === "proveedores" ? "" : origen.area;
        const u = obtenerUsuarios().find(x => x.id === origen.usuario_id);
        if (u && u.sede) {
            const casilla = q("grave-sedes").querySelector('input[value="' + CSS.escape(u.sede) + '"]');
            if (casilla) casilla.checked = true;
        }
    }
    modalGrave.showModal();
    q("grave-titulo").focus();
}

q("declarar-grave").addEventListener("click", () => abrirDeclararGrave(null));
q("grave-cancelar").addEventListener("click", () => modalGrave.close());
activarCierreModal(modalGrave, q("grave-cerrar"));

q("form-grave").addEventListener("submit", function (e) {
    e.preventDefault();
    const r = declararGrave({
        titulo: q("grave-titulo").value,
        area: q("grave-area").value,
        sedes: Array.from(q("grave-sedes").querySelectorAll("input:checked")).map(c => c.value),
        descripcion: q("grave-descripcion").value,
        cadencia: q("grave-cadencia").value,
        codigo_origen: q("grave-origen").value
    }, responsable);
    if (!r.ok) return mostrarAvisoForm(q("mensaje-grave"), r.error, "error");
    modalGrave.close();
    if (modalGestion.open) modalGestion.close();
    Pompom.aplicarVista("graves");
    Pompom.marcarVista("graves");
    mensajeGraves(r.grave.codigo + " publicada en el portal.", "ok");
    refrescarTodo();
});

// ---------- Ficha de gestión ----------

function abrirGestion(codigo) {
    codigoGestion = codigo;
    mostrarAvisoForm(mensajeGestion, "");
    pintarGestion(true);
    if (!modalGestion.open) modalGestion.showModal();
}

function pintarGestion(reiniciarCampos) {
    const i = buscarIncidencia(codigoGestion);
    if (!i) return;
    const abierta = esAbierta(i);

    q("mg-codigo").textContent = i.codigo;
    q("mg-titulo").textContent = i.titulo;
    q("mg-descripcion").textContent = i.descripcion || "—";
    q("mg-respuestas").innerHTML = htmlPropiedades((i.respuestas || []).map(r => [r.pregunta, r.respuesta]));
    q("mg-respuestas").hidden = !(i.respuestas || []).length;

    const avisos = [];
    if (i.reaperturas > 0) {
        avisos.push('<div class="nota nota-aviso"><strong>Reabierta ' + (i.reaperturas > 1 ? i.reaperturas + " veces" : "") +
            "</strong>El solicitante indicó que el problema seguía.</div>");
    }
    if (i.cierre_automatico) avisos.push('<div class="nota">Cerrada automáticamente: el solicitante no respondió.</div>');
    q("mg-avisos").innerHTML = avisos.join("");

    q("mg-traspaso").innerHTML = htmlTraspasos(i);
    q("mg-seccion-traspaso").hidden = !(i.traspasos || []).length;

    const plantilla = i.plantilla_id ? buscarPlantilla(i.plantilla_id) : null;
    q("mg-general").innerHTML = htmlPropiedades([
        ["Estado", { html: badgeEstado(i.estado) }],
        ["Prioridad", { html: badgePrioridad(i.prioridad) }],
        ["SLA", { html: badgeSLA(slaResolucion(i)) }],
        ["Nivel", i.nivel_soporte],
        ["Técnico", i.tecnico_asignado_id ? nombreUsuarioPorId(i.tecnico_asignado_id) : "Sin asignar"],
        ["Área", nombreAreaDatos(i.area)],
        ["Plantilla", plantilla ? plantilla.titulo : "—"],
        ["Creada", formatearFechaHora(i.fecha_creacion)]
    ]);
    q("mg-solicitante").innerHTML = htmlPropiedades(filaSolicitante(i));

    q("mg-seccion-asignar").hidden = !abierta;
    q("mg-seccion-prioridad").hidden = !abierta;
    q("mg-seccion-cerrar").hidden = i.estado !== "Resuelta";
    q("mg-resolucion").textContent = i.estado === "Resuelta"
        ? "Esperando a que el solicitante confirme. Se cerrará sola el " +
        formatearFecha(fechaCierreAutomatico(i).toISOString()) + "." : "";

    // Incidencia grave: vinculada, vincular a una activa o declarar una nueva
    const grave = graveDeIncidencia(i.codigo);
    const activas = gravesActivas();
    q("mg-seccion-grave").hidden = !abierta && !grave;
    if (grave) {
        q("mg-grave").innerHTML = '<p>Vinculada a <strong>' + escaparHTML(grave.codigo) + "</strong> · " + escaparHTML(grave.titulo) +
            (grave.estado === "activa" ? "" : " (resuelta)") + "</p>" +
            (grave.estado === "activa" ? '<div class="fila-acciones"><button type="button" class="btn-secundario" data-ver-graves>Ver</button>' +
                '<button type="button" class="btn-secundario" data-desvincular-grave="' + grave.id + '">Desvincular</button></div>' : "");
    } else if (abierta) {
        q("mg-grave").innerHTML = (activas.length
            ? '<label for="mg-grave-elegida">Vincular a una activa</label><div class="fila-acciones"><select id="mg-grave-elegida">' +
            activas.map(g => '<option value="' + g.id + '">' + escaparHTML(g.codigo + " · " + g.titulo) + "</option>").join("") +
            '</select><button type="button" class="btn-secundario" data-vincular-grave>Vincular</button></div>' : "") +
            '<button type="button" class="btn-secundario" data-declarar-grave>Declarar grave con esta incidencia</button>' +
            '<p class="texto-suave">Si afecta a muchas personas, se publica en el portal y evita incidencias repetidas.</p>';
    }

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
            escaparHTML(e.tecnico.nombre_completo) + " · " + e.tecnico.nivel_soporte + " · " + e.carga + "/" + e.max +
            (e.noApto ? " — no apto: " + escaparHTML(e.noApto) : "") + "</option>").join("");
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

function trasGestion(r, textoOk, reiniciar) {
    if (!r.ok) return mostrarAvisoForm(mensajeGestion, r.error, "error");
    mostrarAvisoForm(mensajeGestion, textoOk, "ok");
    pintarGestion(reiniciar);
    refrescarTodo();
}

q("mg-asignar").addEventListener("click", function () {
    const id = parseInt(q("mg-tecnico").value, 10);
    trasGestion(asignarIncidencia(codigoGestion, id, responsable.id, q("mg-motivo").value),
        "Asignada a " + nombreUsuarioPorId(id) + ".", true);
});

q("mg-aplazar").addEventListener("click", function () {
    trasGestion(aplazarAsignacion(codigoGestion, responsable.id, q("mg-motivo").value),
        "La incidencia queda pendiente de asignación.", true);
});

q("mg-guardar-prioridad").addEventListener("click", function () {
    trasGestion(cambiarPrioridad(codigoGestion, q("mg-prioridad").value, responsable.id), "Prioridad actualizada.", false);
});

q("mg-cerrar-incidencia").addEventListener("click", function () {
    trasGestion(cerrarIncidencia(codigoGestion, responsable.id), "Incidencia cerrada.", false);
});

q("mg-grave").addEventListener("click", function (e) {
    if (e.target.closest("[data-declarar-grave]")) return abrirDeclararGrave(codigoGestion);
    if (e.target.closest("[data-ver-graves]")) {
        modalGestion.close();
        Pompom.aplicarVista("graves");
        Pompom.marcarVista("graves");
        return;
    }
    if (e.target.closest("[data-vincular-grave]")) {
        return trasGestion(vincularIncidenciaGrave(Number(q("mg-grave-elegida").value), codigoGestion, responsable),
            "Vinculada a la incidencia grave.", false);
    }
    const desvincular = e.target.closest("[data-desvincular-grave]");
    if (desvincular) {
        trasGestion(desvincularIncidenciaGrave(Number(desvincular.dataset.desvincularGrave), codigoGestion, responsable),
            "Desvinculada.", false);
    }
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

// ---------- Refresco y eventos ----------

function refrescarTodo() {
    pintarCola();
    pintarFiltroTecnicos();
    pintarSupervision();
    pintarEquipo();
    if (panelActual === "panel-graves") pintarGraves();
    if (Pompom.actualizarContadores) Pompom.actualizarContadores();
}

["tabla-cola", "tabla-supervision"].forEach(id => {
    q(id).addEventListener("click", function (e) {
        const boton = e.target.closest("[data-codigo]");
        if (boton) abrirGestion(boton.dataset.codigo);
    });
});

["sup-buscar", "sup-estado", "sup-tecnico", "sup-prioridad", "sup-sla"].forEach(id => {
    q(id).addEventListener(id === "sup-buscar" ? "input" : "change", function () {
        q("descripcion-supervision").textContent = "Filtro personalizado.";
        Pompom.marcarVista(null);
        pintarSupervision();
    });
});
q("exportar-supervision").addEventListener("click", function () {
    descargarCSV("supervision", CABECERAS_CSV_INCIDENCIAS, supervisionVisible.map(filaCSVIncidencia));
});

modalGestion.addEventListener("close", refrescarTodo);
activarCierreModal(modalGestion, q("mg-cerrar"), q("mg-cerrar-pie"));
activarCierreSesionEquipo();

// El buscador y las notificaciones de la barra superior abren aquí la ficha (shell.js)
Pompom.abrirIncidencia = abrirGestion;
activarRespuestasPredefinidas(q("mg-plantilla"), q("mg-comentario-texto"), q("mg-comentario-tipo"),
    () => buscarIncidencia(codigoGestion));

inicializarDatosDemo().then(() => {
    responsable = obtenerUsuarioSesion();
    if (!responsable) return;
    refrescarTodo();
    if (!new URLSearchParams(location.search).get("vista")) Pompom.marcarVista("cola");
});
