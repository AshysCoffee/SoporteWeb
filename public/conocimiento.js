// ==========================================
// BASE DE CONOCIMIENTO (técnicos, responsable y administración)
// Lista de artículos a la izquierda; el artículo abierto a la derecha.
// Los artículos nacen de incidencias resueltas (?desde=POM-0001) y tienen
// fecha de revisión: lo que no se revisa en 90 días se marca «por revisar».
// ==========================================

let usuarioActual = null;
let idAbierto = null;
let idEditando = null;

const q = id => document.getElementById(id);
const mensajeArticulo = q("mensaje-articulo");
const mensajeEditor = q("mensaje-editor");
const modalArticulo = q("modal-articulo");

function esGestion() {
    return ROLES_GESTION.includes(usuarioActual.rol);
}

function codigoArticulo(a) {
    return "KB-" + String(a.id).padStart(3, "0");
}

function nombreAreaCorto(area) {
    return nombreAreaDatos(area).split(" y ")[0];
}

// Enlace a la ficha de una incidencia en la página que corresponda al rol
function urlIncidencia(codigo) {
    const i = buscarIncidencia(codigo);
    if (!i) return null;
    if (usuarioActual.rol === "tecnico") {
        return i.tecnico_asignado_id === usuarioActual.id ? "tecnico.html?incidencia=" + encodeURIComponent(codigo) : null;
    }
    return "responsable.html?incidencia=" + encodeURIComponent(codigo);
}

// ---------- Lista ----------

function articulosFiltrados() {
    const texto = q("buscar-articulo").value.trim().toLowerCase();
    const area = q("filtro-area").value;
    const estado = q("filtro-estado").value;
    return obtenerArticulos(true)
        .filter(a => estado === "archivados" ? a.activo === false : a.activo !== false)
        .filter(a => estado !== "revisar" || articuloPorRevisar(a))
        .filter(a => estado !== "portal" || a.visible_solicitantes)
        .filter(a => !area || a.area === area)
        .filter(a => !texto || [codigoArticulo(a), a.titulo, a.sintoma, a.causa, a.solucion, a.origen_codigo]
            .join(" ").toLowerCase().includes(texto))
        .sort((x, y) => (articuloPorRevisar(y) - articuloPorRevisar(x)) || (y.consultas || 0) - (x.consultas || 0));
}

function itemArticuloHTML(a) {
    const marcas = [];
    if (a.activo === false) marcas.push("archivado");
    else if (articuloPorRevisar(a)) marcas.push("por revisar");
    return '<button type="button" class="item" data-id="' + a.id + '"' +
        (a.id === idAbierto ? ' aria-current="true"' : "") + ">" +
        '<span class="item-l1"><span class="codigo-ticket">' + codigoArticulo(a) + "</span>" +
        "<span>" + escaparHTML(nombreAreaCorto(a.area)) + "</span>" +
        (marcas.length ? '<span class="etiqueta-accion">' + escaparHTML(marcas.join(" · ")) + "</span>" : "") +
        '<span class="derecha">' + (a.consultas || 0) + " consultas</span></span>" +
        '<span class="item-titulo">' + escaparHTML(a.titulo) + "</span>" +
        '<span class="item-l3"><span>' + (a.visible_solicitantes ? "Visible en el portal" : "Solo equipo de soporte") +
        "</span><span>Útil para " + (a.util || 0) + "</span></span></button>";
}

function pintarLista() {
    const lista = articulosFiltrados();
    const contenedor = q("lista-articulos");
    contenedor.innerHTML = lista.length
        ? lista.map(itemArticuloHTML).join("")
        : '<p class="texto-suave" style="padding:16px">No hay artículos con estos filtros.</p>';
    q("total-lista").textContent = lista.length + (lista.length === 1 ? " artículo" : " artículos");
}

// ---------- Resumen ----------

function cifraHTML(valor, etiqueta, detalle, alerta) {
    return '<div class="cifra' + (alerta ? " alerta" : "") + '"><div class="v">' + escaparHTML(String(valor)) +
        '</div><div class="l">' + escaparHTML(etiqueta) + "</div>" +
        (detalle ? '<div class="d">' + escaparHTML(detalle) + "</div>" : "") + "</div>";
}

function enlaceArticuloHTML(a, meta) {
    return '<li><a href="?articulo=' + a.id + '" data-id="' + a.id + '">' + escaparHTML(a.titulo) +
        '<span class="meta">' + escaparHTML(codigoArticulo(a) + " · " + meta) + "</span></a></li>";
}

function resueltasSinArticulo() {
    const conArticulo = new Set(obtenerArticulos(true).map(a => a.origen_codigo).filter(Boolean));
    const limite = Date.now() - 30 * 24 * 3600 * 1000;
    return obtenerIncidenciasDatos()
        .filter(i => ESTADOS_FINALES.includes(i.estado) && i.tipo !== "aviso_proveedor")
        .filter(i => usuarioActual.rol !== "tecnico" || i.tecnico_asignado_id === usuarioActual.id)
        .filter(i => i.diagnostico && i.respuesta_soporte && !conArticulo.has(i.codigo))
        .filter(i => new Date(i.fecha_resolucion || i.fecha_actualizacion || i.fecha_creacion).getTime() >= limite)
        .sort((x, y) => new Date(y.fecha_resolucion || 0) - new Date(x.fecha_resolucion || 0))
        .slice(0, 6);
}

function pintarResumen() {
    const vigentes = obtenerArticulos(false);
    const porRevisar = vigentes.filter(articuloPorRevisar);
    const sinArticulo = resueltasSinArticulo();
    q("cifras").innerHTML =
        cifraHTML(vigentes.length, "Artículos vigentes") +
        cifraHTML(porRevisar.length, "Por revisar", "Más de " + DIAS_REVISION_ARTICULO + " días sin revisar", porRevisar.length > 0) +
        cifraHTML(vigentes.filter(a => a.visible_solicitantes).length, "Visibles en el portal") +
        cifraHTML(vigentes.reduce((n, a) => n + (a.consultas || 0), 0), "Consultas en total");

    q("lista-por-revisar").innerHTML = porRevisar.length
        ? porRevisar.map(a => enlaceArticuloHTML(a, "revisión vencida el " + formatearFecha(a.fecha_revision + "T12:00:00"))).join("")
        : '<li class="texto-suave">Todo al día.</li>';

    q("lista-consultados").innerHTML = vigentes
        .slice().sort((x, y) => (y.consultas || 0) - (x.consultas || 0)).slice(0, 5)
        .map(a => enlaceArticuloHTML(a, (a.consultas || 0) + " consultas · útil para " + (a.util || 0))).join("") ||
        '<li class="texto-suave">Todavía no hay artículos.</li>';

    q("lista-sin-articulo").innerHTML = sinArticulo.length
        ? sinArticulo.map(i => '<li><a href="?desde=' + encodeURIComponent(i.codigo) + '" data-desde="' +
            escaparHTML(i.codigo) + '">' + escaparHTML(i.titulo) + '<span class="meta">' +
            escaparHTML(i.codigo + " · " + nombreAreaCorto(i.area) + " · resuelta " +
                formatearFecha(i.fecha_resolucion || i.fecha_actualizacion)) +
            " · crear artículo</span></a></li>").join("")
        : '<li class="texto-suave">No hay resueltas recientes pendientes de documentar.</li>';
}

// ---------- Artículo ----------

function abrirArticulo(id, contarConsulta) {
    const a = buscarArticulo(id);
    if (!a) return false;
    idAbierto = a.id;
    if (contarConsulta) registrarConsultaArticulo(a.id);
    mostrarAvisoForm(mensajeArticulo, "");
    q("resumen").hidden = true;
    q("ficha").hidden = false;
    document.body.classList.add("viendo-ficha");
    pintarArticulo();
    pintarLista();
    q("detalle").scrollTop = 0;
    q("a-titulo").focus({ preventScroll: true });
    return true;
}

function cerrarArticulo() {
    idAbierto = null;
    q("ficha").hidden = true;
    q("resumen").hidden = false;
    document.body.classList.remove("viendo-ficha");
    pintarResumen();
    pintarLista();
}

function seccionHTML(titulo, texto) {
    if (!texto) return "";
    return "<section><h3>" + escaparHTML(titulo) + "</h3><p>" + escaparHTML(texto) + "</p></section>";
}

function pintarArticulo() {
    const a = buscarArticulo(idAbierto);
    if (!a) { cerrarArticulo(); return; }
    q("a-codigo").textContent = codigoArticulo(a) + " · " + nombreAreaDatos(a.area);
    q("a-titulo").textContent = a.titulo;

    const archivado = a.activo === false;
    const porRevisar = !archivado && articuloPorRevisar(a);
    q("a-revisado").hidden = archivado;
    q("a-util").hidden = archivado;
    q("a-editar").hidden = archivado;
    q("a-archivar").hidden = !esGestion();
    q("a-archivar").textContent = archivado ? "Recuperar" : "Archivar";

    const aviso = q("a-aviso-revision");
    aviso.hidden = !porRevisar && !archivado;
    aviso.className = "nota " + (archivado ? "" : "nota-aviso");
    aviso.textContent = archivado
        ? "Archivado: no se ofrece en el portal ni en las fichas de incidencia."
        : "Revisión vencida desde el " + formatearFecha(a.fecha_revision + "T12:00:00") +
          ". Comprueba que la solución sigue funcionando y márcalo como revisado (o edítalo).";

    q("a-cuerpo").innerHTML =
        seccionHTML("Síntoma", a.sintoma) +
        seccionHTML("Causa", a.causa) +
        seccionHTML("Solución", a.solucion) +
        seccionHTML("Solución temporal", a.solucion_temporal);

    const plantilla = a.plantilla_id ? buscarPlantilla(a.plantilla_id) : null;
    const urlOrigen = a.origen_codigo ? urlIncidencia(a.origen_codigo) : null;
    const origen = !a.origen_codigo ? "—"
        : urlOrigen ? { html: '<a href="' + escaparHTML(urlOrigen) + '">' + escaparHTML(a.origen_codigo) + "</a>" }
        : a.origen_codigo;
    const revision = formatearFecha(a.fecha_revision + "T12:00:00") + (porRevisar ? " (vencida)" : "");

    q("a-propiedades").innerHTML = htmlPropiedades([
        ["Área", nombreAreaDatos(a.area)],
        ["Problema frecuente", plantilla ? plantilla.titulo : "—"],
        ["En el portal", a.visible_solicitantes ? "Visible para solicitantes" : "Solo equipo de soporte"],
        ["Incidencia de origen", origen],
        ["Autor", nombreUsuarioPorId(a.autor_id)],
        ["Creado", formatearFecha(a.fecha_creacion)],
        ["Actualizado", formatearFecha(a.fecha_actualizacion)],
        ["Próxima revisión", revision],
        ["Revisado por", a.revisado_por ? nombreUsuarioPorId(a.revisado_por) : "—"],
        ["Consultas", a.consultas || 0],
        ["Útil para", (a.util || 0) + (a.util === 1 ? " persona" : " personas")]
    ]);
}

// ---------- Editor ----------

function rellenarPlantillas(seleccionada) {
    const select = q("e-plantilla");
    select.innerHTML = '<option value="">Ninguno</option>' + obtenerPlantillas(true)
        .map(p => '<option value="' + p.id + '">' + escaparHTML(p.titulo) + (p.activa === false ? " (desactivada)" : "") + "</option>")
        .join("");
    select.value = seleccionada ? String(seleccionada) : "";
}

function abrirEditor(datos, id) {
    idEditando = id || null;
    datos = datos || {};
    q("editor-titulo").textContent = id ? "Editar artículo" : "Nuevo artículo";
    q("e-titulo").value = datos.titulo || "";
    q("e-area").value = datos.area || "";
    rellenarPlantillas(datos.plantilla_id);
    q("e-sintoma").value = datos.sintoma || "";
    q("e-causa").value = datos.causa || "";
    q("e-solucion").value = datos.solucion || "";
    q("e-temporal").value = datos.solucion_temporal || "";
    q("e-visible").checked = !!datos.visible_solicitantes;
    q("e-origen").value = id ? "" : (datos.origen_codigo || "");
    const textoOrigen = q("e-origen-texto");
    textoOrigen.hidden = !datos.origen_codigo;
    textoOrigen.textContent = datos.origen_codigo
        ? (id ? "Creado a partir de " : "Borrador a partir de ") + datos.origen_codigo +
          ". Revisa el texto: viene del diagnóstico y la respuesta de la incidencia."
        : "";
    mostrarAvisoForm(mensajeEditor, "", "error");
    modalArticulo.showModal();
    q("e-titulo").focus();
}

q("form-articulo").addEventListener("submit", function (e) {
    e.preventDefault();
    const r = guardarArticulo({
        titulo: q("e-titulo").value,
        area: q("e-area").value,
        plantilla_id: q("e-plantilla").value,
        sintoma: q("e-sintoma").value,
        causa: q("e-causa").value,
        solucion: q("e-solucion").value,
        solucion_temporal: q("e-temporal").value,
        visible_solicitantes: q("e-visible").checked,
        origen_codigo: q("e-origen").value
    }, idEditando, usuarioActual);
    if (!r.ok) { mostrarAvisoForm(mensajeEditor, r.error, "error"); return; }
    modalArticulo.close();
    const nuevo = !idEditando;
    abrirArticulo(r.articulo.id, false);
    mostrarAvisoForm(mensajeArticulo, nuevo ? "Artículo creado." : "Cambios guardados. La revisión queda al día.", "ok");
});

activarCierreModal(modalArticulo, q("editor-cerrar"), q("editor-cancelar"));

// ---------- Acciones del artículo ----------

q("a-volver").addEventListener("click", cerrarArticulo);

q("a-editar").addEventListener("click", function () {
    const a = buscarArticulo(idAbierto);
    if (a) abrirEditor(a, a.id);
});

q("a-revisado").addEventListener("click", function () {
    const r = marcarArticuloRevisado(idAbierto, usuarioActual);
    if (!r.ok) { mostrarAvisoForm(mensajeArticulo, r.error, "error"); return; }
    pintarArticulo();
    pintarLista();
    mostrarAvisoForm(mensajeArticulo, "Marcado como revisado. Próxima revisión en " + DIAS_REVISION_ARTICULO + " días.", "ok");
    Pompom.refrescar();
});

q("a-util").addEventListener("click", function () {
    valorarArticulo(idAbierto, true);
    pintarArticulo();
    pintarLista();
    this.disabled = true;
    mostrarAvisoForm(mensajeArticulo, "Gracias: cuenta como una vez más en que ha servido.", "ok");
});

q("a-archivar").addEventListener("click", function () {
    const a = buscarArticulo(idAbierto);
    if (!a) return;
    const archivar = a.activo !== false;
    if (archivar && !confirm("¿Archivar «" + a.titulo + "»? Dejará de ofrecerse, pero se conserva.")) return;
    const r = archivarArticulo(a.id, archivar, usuarioActual);
    if (!r.ok) { mostrarAvisoForm(mensajeArticulo, r.error, "error"); return; }
    pintarArticulo();
    pintarLista();
    mostrarAvisoForm(mensajeArticulo, archivar ? "Artículo archivado." : "Artículo recuperado.", "ok");
    Pompom.refrescar();
});

// ---------- Lista, filtros y enlaces del resumen ----------

q("lista-articulos").addEventListener("click", function (e) {
    const item = e.target.closest(".item[data-id]");
    if (!item) return;
    q("a-util").disabled = false;
    abrirArticulo(Number(item.dataset.id), true);
});

["buscar-articulo", "filtro-area", "filtro-estado"].forEach(id =>
    q(id).addEventListener("input", pintarLista));

q("resumen").addEventListener("click", function (e) {
    const enlace = e.target.closest("a[data-id], a[data-desde]");
    if (!enlace) return;
    e.preventDefault();
    if (enlace.dataset.id) {
        q("a-util").disabled = false;
        abrirArticulo(Number(enlace.dataset.id), true);
    } else {
        crearDesdeIncidencia(enlace.dataset.desde);
    }
});

q("nuevo-articulo").addEventListener("click", () => abrirEditor({}, null));

function crearDesdeIncidencia(codigo) {
    const i = buscarIncidencia(codigo);
    if (!i || (usuarioActual.rol === "tecnico" && i.tecnico_asignado_id !== usuarioActual.id)) {
        abrirEditor({}, null);
        mostrarAvisoForm(mensajeEditor, "No se ha encontrado la incidencia " + codigo + " entre las tuyas: empieza desde cero.", "error");
        return;
    }
    const existente = obtenerArticulos(true).find(a => a.origen_codigo === i.codigo);
    if (existente) {
        abrirArticulo(existente.id, false);
        mostrarAvisoForm(mensajeArticulo, "Esta incidencia ya tiene artículo: puedes editarlo.", "ok");
        return;
    }
    abrirEditor(borradorArticuloDesdeIncidencia(i), null);
}

// ---------- Inicio ----------

activarCierreSesionEquipo();

// Al volver a la pestaña o cambiar datos en otra, se repinta
function repintar() {
    pintarLista();
    if (idAbierto) pintarArticulo(); else pintarResumen();
}
window.addEventListener("storage", repintar);

inicializarDatosDemo().then(() => {
    usuarioActual = obtenerUsuarioSesion();
    if (!usuarioActual) return;
    pintarLista();
    pintarResumen();

    const parametros = new URLSearchParams(location.search);
    const articulo = parametros.get("articulo");
    const desde = parametros.get("desde");
    if (articulo) abrirArticulo(Number(articulo), true);
    else if (desde) crearDesdeIncidencia(desde.toUpperCase());
    if (articulo || desde) history.replaceState(null, "", location.pathname);
});
