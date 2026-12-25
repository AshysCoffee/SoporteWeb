// ==========================================
// COMPONENTES COMUNES DE LAS PÁGINAS DEL EQUIPO (técnico y responsable)
// Requiere usuarios.js y datos.js cargados antes.
// ==========================================

function badgeEstado(estado) {
    return '<span class="badge-estado ' + (CLASES_ESTADO[estado] || "") + '">' + escaparHTML(estado) + "</span>";
}

function badgePrioridad(prioridad) {
    return '<span class="badge-prioridad prioridad-' + escaparHTML(String(prioridad || "").toLowerCase()) + '">' +
        escaparHTML(prioridad || "—") + "</span>";
}

const TEXTOS_SLA = {
    "en-plazo": "En plazo",
    "por-vencer": "Por vencer",
    "vencido": "Vencido",
    "cumplido": "Cumplido",
    "incumplido": "Incumplido"
};

// Etiqueta con el estado de un plazo (resultado de slaResolucion o slaAsignacion)
function badgeSLA(sla, nombrePlazo) {
    if (!sla || sla.clave === "sin-sla") return '<span class="texto-suave">Sin SLA</span>';
    let texto = TEXTOS_SLA[sla.clave];
    if (sla.clave === "en-plazo" || sla.clave === "por-vencer") {
        texto += " · quedan " + duracionTexto(sla.restanteMs);
    } else if (sla.clave === "vencido") {
        texto += " · hace " + duracionTexto(sla.restanteMs);
    }
    const titulo = "Límite de " + (nombrePlazo || "resolución") + ": " + formatearFechaHora(sla.limite.toISOString());
    return '<span class="badge-sla sla-' + sla.clave + '" title="' + escaparHTML(titulo) + '">' +
        escaparHTML(texto) + "</span>";
}

// Líneas de SLA para los detalles de incidencia
function paresSLA(incidencia) {
    if (!tieneSLA(incidencia)) return [["SLA", "Los avisos de proveedor no tienen SLA"]];
    const pares = [];
    [["Asignación", slaAsignacion(incidencia)], ["Resolución", slaResolucion(incidencia)]].forEach(([nombre, sla]) => {
        if (sla.clave === "sin-sla") return;
        pares.push(["SLA de " + nombre.toLowerCase(),
            TEXTOS_SLA[sla.clave] + " · límite " + formatearFechaHora(sla.limite.toISOString())]);
    });
    return pares;
}

function chips(lista, clase) {
    if (!lista || !lista.length) return '<span class="texto-suave">—</span>';
    return '<span class="chips">' + lista.map(x =>
        '<span class="chip ' + (clase || "") + '">' + escaparHTML(x) + "</span>"
    ).join("") + "</span>";
}

function nombreSolicitanteDatos(incidencia) {
    if (incidencia.tipo === "aviso_proveedor") {
        return incidencia.proveedor_nombre || "Proveedor";
    }
    return nombreUsuarioPorId(incidencia.usuario_id);
}

function mostrarAvisoForm(elemento, texto, tipo) {
    if (!elemento) return;
    elemento.textContent = texto || "";
    elemento.className = "aviso-form" + (tipo ? " " + tipo : "");
}

// Iniciales y fecha relativa vienen de shell.js; si no está cargado, se usa lo básico
function inicialesAutor(nombre) {
    return typeof inicialesDe === "function" ? inicialesDe(nombre) : String(nombre || "?").charAt(0);
}

function fechaCorta(iso) {
    return typeof fechaRelativa === "function" ? fechaRelativa(iso) : formatearFechaHora(iso);
}

function renderComentarios(contenedor, codigo, incluirInternos) {
    const lista = comentariosDe(codigo, incluirInternos);
    if (!lista.length) {
        contenedor.innerHTML = '<p class="texto-suave">Todavía no hay comentarios.</p>';
        return;
    }
    contenedor.innerHTML = '<ul class="lista-comentarios">' + lista.map(c => {
        const autor = nombreUsuarioPorId(c.autor_id);
        const interno = c.tipo === "interno";
        return '<li class="comentario ' + (interno ? "interno" : "") + '">' +
            '<span class="avatar avatar-pequeno" aria-hidden="true">' + escaparHTML(inicialesAutor(autor)) + "</span>" +
            '<div class="comentario-cuerpo">' +
            '<div class="comentario-meta"><strong>' + escaparHTML(autor) + "</strong> · " +
            '<time datetime="' + escaparHTML(c.fecha) + '" title="' + escaparHTML(formatearFechaHora(c.fecha)) + '">' +
            escaparHTML(fechaCorta(c.fecha)) + "</time> · " +
            '<span class="visibilidad-comentario">' +
            (interno ? "Interno (solo soporte)" : "Visible para el solicitante") + "</span></div>" +
            "<p>" + escaparHTML(c.texto) + "</p></div></li>";
    }).join("") + "</ul>";
}

function renderHistorial(contenedor, codigo) {
    const eventos = historialDe(codigo);
    if (!eventos.length) {
        contenedor.innerHTML = '<p class="texto-suave">Sin eventos registrados.</p>';
        return;
    }
    contenedor.innerHTML = '<ol class="linea-tiempo">' + eventos.map(h =>
        "<li>" + escaparHTML(h.detalle) +
        '<span class="meta"><time datetime="' + escaparHTML(h.fecha) + '" title="' +
        escaparHTML(formatearFechaHora(h.fecha)) + '">' + escaparHTML(fechaCorta(h.fecha)) + "</time> · " +
        // Sin autor: lo ha hecho el sistema (por ejemplo, un cierre automático)
        escaparHTML(h.actor_id === null || h.actor_id === undefined ? "Sistema" : nombreUsuarioPorId(h.actor_id)) +
        "</span></li>"
    ).join("") + "</ol>";
}

// Pares [etiqueta, valor] como contenido de un <dl class="propiedades">.
// valor puede ser texto (se escapa) o { html } con HTML ya seguro.
function htmlPropiedades(pares) {
    return pares.map(p => "<dt>" + escaparHTML(p[0]) + "</dt><dd>" +
        (p[1] && typeof p[1] === "object" && "html" in p[1] ? p[1].html : escaparHTML(p[1] === "" || p[1] === null || p[1] === undefined ? "—" : p[1])) +
        "</dd>").join("");
}

// Elemento de una lista de incidencias (bandeja del técnico, cola...)
function itemIncidenciaHTML(i, opciones) {
    opciones = opciones || {};
    const sla = slaResolucion(i);
    const derecha = ESTADOS_FINALES.includes(i.estado)
        ? escaparHTML(fechaCorta(i.fecha_resolucion || i.fecha_actualizacion || i.fecha_creacion))
        : badgeSLA(sla);
    const quien = opciones.mostrarSolicitante ? nombreSolicitanteDatos(i) : nombreUsuarioPorId(i.tecnico_asignado_id);
    const marcas = [];
    if (i.reaperturas > 0 && !ESTADOS_FINALES.includes(i.estado)) marcas.push("reabierta");
    if (traspasoVigente(i)) marcas.push("escalada desde " + traspasoVigente(i).de_nivel);
    return '<button type="button" class="item" data-codigo="' + escaparHTML(i.codigo) + '"' +
        (opciones.seleccionada ? ' aria-current="true"' : "") + ">" +
        '<span class="item-l1"><span class="codigo-ticket">' + escaparHTML(i.codigo) + "</span>" +
        badgePrioridad(i.prioridad) + (marcas.length ? "<span>" + escaparHTML(marcas.join(" · ")) + "</span>" : "") +
        '<span class="derecha">' + derecha + "</span></span>" +
        '<span class="item-titulo">' + escaparHTML(i.titulo) + "</span>" +
        '<span class="item-l3"><span>' + escaparHTML(quien + " · " + nombreAreaDatos(i.area)) + "</span>" +
        badgeEstado(i.estado) + "</span></button>";
}

// Fichas de traspaso de los escalados (la más reciente primero)
function htmlTraspasos(incidencia) {
    const lista = (incidencia.traspasos || []).slice().reverse();
    if (!lista.length) return "";
    return lista.map((t, n) => {
        const vigente = n === 0 && !t.devolucion && t.a_nivel === incidencia.nivel_soporte;
        const filas = [
            ["Qué se ha probado", t.probado],
            ["Por qué se escala", t.motivo],
            ["A quién afecta", t.impacto]
        ];
        if (t.adjuntos) filas.push(["Datos útiles", t.adjuntos]);
        if (t.devolucion) {
            filas.push(["Devuelta", nombreUsuarioPorId(t.devolucion.autor_id) + ", " +
                formatearFechaHora(t.devolucion.fecha) + ": " + t.devolucion.motivo]);
        }
        return '<section class="traspaso' + (vigente ? "" : " devuelto") + '" aria-label="Ficha de traspaso">' +
            "<strong>" + (vigente ? "Ficha de traspaso" : "Escalado anterior") + ": " + escaparHTML(t.de_nivel + " → " + t.a_nivel) + "</strong>" +
            '<span class="texto-suave"> · ' + escaparHTML(nombreUsuarioPorId(t.autor_id) + ", " + formatearFechaHora(t.fecha)) + "</span>" +
            "<dl>" + htmlPropiedades(filas) + "</dl></section>";
    }).join("");
}

// ---------- Respuestas predefinidas ----------
// Textos habituales que el equipo inserta en un comentario y luego ajusta.
// {nombre} se sustituye por el nombre del solicitante y {codigo} por el de la incidencia.
const RESPUESTAS_PREDEFINIDAS = [
    { titulo: "Acuse de recibo", texto: "Hola, {nombre}. Hemos recibido tu incidencia {codigo} y ya estamos revisándola. Te escribiremos en cuanto tengamos novedades." },
    { titulo: "Pedir más información", texto: "Hola, {nombre}. Para avanzar con {codigo} necesitamos algo más de información: ¿desde cuándo ocurre, qué mensaje de error aparece exactamente y si le pasa también a otros compañeros?" },
    { titulo: "Pedir captura de pantalla", texto: "Hola, {nombre}. ¿Puedes adjuntar en tu respuesta una descripción o captura del mensaje de error que aparece? Nos ayudará a localizar el problema." },
    { titulo: "Reinicio del equipo", texto: "Hola, {nombre}. Prueba a guardar tu trabajo, reiniciar el equipo y volver a intentarlo. Cuéntanos si el problema continúa." },
    { titulo: "Visita programada", texto: "Hola, {nombre}. Un técnico pasará por tu puesto para revisar el equipo. Si no vas a estar disponible, avísanos por aquí." },
    { titulo: "Solución aplicada", texto: "Hola, {nombre}. Hemos aplicado la solución para {codigo}. Comprueba que todo funciona correctamente y, si es así, podremos dar la incidencia por resuelta." },
    { titulo: "Escalado a otro nivel", texto: "Hola, {nombre}. Tu incidencia {codigo} necesita la revisión de un nivel de soporte superior. Te mantendremos informado de los avances." }
];

// Rellena el desplegable de respuestas y, al elegir una, la añade al texto del comentario.
// obtenerIncidencia: función que devuelve la incidencia abierta en la ficha.
function activarRespuestasPredefinidas(selector, campoTexto, selectorTipo, obtenerIncidencia) {
    if (!selector) return;
    selector.replaceChildren(new Option("Insertar respuesta predefinida…", ""));
    RESPUESTAS_PREDEFINIDAS.forEach((r, i) => selector.appendChild(new Option(r.titulo, String(i))));
    selector.addEventListener("change", function () {
        const respuesta = RESPUESTAS_PREDEFINIDAS[parseInt(selector.value, 10)];
        selector.value = "";
        if (!respuesta) return;
        const incidencia = obtenerIncidencia() || {};
        const nombre = incidencia.usuario_id
            ? (nombreUsuarioPorId(incidencia.usuario_id) || "").split(" ")[0]
            : (incidencia.proveedor_nombre || "");
        const texto = respuesta.texto
            .replace(/\{nombre\}/g, nombre || "")
            .replace(/\{codigo\}/g, incidencia.codigo || "")
            .replace("Hola, . ", "Hola. ");
        campoTexto.value = campoTexto.value.trim() ? campoTexto.value.trimEnd() + "\n\n" + texto : texto;
        // Son mensajes para el solicitante: el comentario pasa a público
        if (selectorTipo) selectorTipo.value = "publico";
        campoTexto.focus();
    });
}

function filaSolicitante(incidencia) {
    if (incidencia.tipo === "aviso_proveedor") {
        return [
            ["Proveedor", incidencia.proveedor_nombre || "—"],
            ["Contacto del proveedor", incidencia.proveedor_contacto || "—"],
            ["Equipo o servicio afectado", descripcionEquipo(incidencia.equipo_codigo)]
        ];
    }
    const u = obtenerUsuarios().find(x => x.id === incidencia.usuario_id);
    if (!u) return [["Solicitante", "No disponible"]];
    return [
        ["Solicitante", u.nombre_completo],
        ["Correo de empresa", u.email_empresa],
        ["Teléfono de empresa", u.telefono_empresa || "—"],
        ["Empresa / sede", [u.empresa, u.sede].filter(Boolean).join(" · ") || "—"],
        ["Sección", u.seccion || "—"],
        ["Equipo", descripcionEquipo(incidencia.equipo_codigo)]
    ];
}

function htmlGrid(pares) {
    return '<div class="modal-grid">' + pares.map(p =>
        '<div><span class="modal-etiqueta">' + escaparHTML(p[0]) + "</span><p>" + escaparHTML(p[1]) + "</p></div>"
    ).join("") + "</div>";
}

function activarCierreSesionEquipo() {
    const boton = document.getElementById("cerrar-sesion");
    if (!boton) return;
    boton.addEventListener("click", function () {
        sessionStorage.removeItem(CLAVE_SESION);
        sessionStorage.setItem("pompom_mensaje_login", "Has cerrado sesión correctamente.");
        window.location.replace("login.html");
    });
}

function activarCierreModal(dialog, ...botones) {
    botones.forEach(b => b && b.addEventListener("click", () => dialog.close()));
    // Cierra al pulsar fuera del contenido
    dialog.addEventListener("click", function (e) {
        if (e.target === dialog) dialog.close();
    });
}

function activarPestanas(contenedorBotones, alCambiar) {
    const botones = Array.from(contenedorBotones.querySelectorAll("button[data-panel]"));
    function seleccionar(id) {
        botones.forEach(b => {
            const activo = b.dataset.panel === id;
            b.setAttribute("aria-selected", activo ? "true" : "false");
            // Solo la pestaña activa entra en el orden de tabulación; las demás, con flechas
            b.tabIndex = activo ? 0 : -1;
            const panel = document.getElementById(b.dataset.panel);
            if (panel) panel.hidden = !activo;
        });
        if (alCambiar) alCambiar(id);
    }
    botones.forEach(b => b.addEventListener("click", () => seleccionar(b.dataset.panel)));
    // Teclado: flechas izquierda/derecha, Inicio y Fin
    contenedorBotones.addEventListener("keydown", function (e) {
        const actual = botones.indexOf(document.activeElement);
        if (actual < 0) return;
        const destinos = {
            ArrowRight: (actual + 1) % botones.length,
            ArrowLeft: (actual - 1 + botones.length) % botones.length,
            Home: 0,
            End: botones.length - 1
        };
        if (!(e.key in destinos)) return;
        e.preventDefault();
        const destino = botones[destinos[e.key]];
        destino.focus();
        seleccionar(destino.dataset.panel);
    });
    if (botones.length) seleccionar(botones[0].dataset.panel);
    return seleccionar;
}

// ---------- Exportación CSV (compatible con Excel en español) ----------

// Las celdas que empiezan por = + - @ se prefijan con ' para que Excel
// no las ejecute como fórmulas (inyección de CSV).
function celdaCSV(valor) {
    let texto = valor === null || valor === undefined ? "" : String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
    return '"' + texto.replace(/"/g, '""') + '"';
}

// Separador «;» y marca BOM para que Excel en español abra bien columnas y acentos
function descargarCSV(nombreBase, cabeceras, filas) {
    const contenido = "﻿" + [cabeceras].concat(filas)
        .map(fila => fila.map(celdaCSV).join(";"))
        .join("\r\n");
    const fecha = new Date().toISOString().slice(0, 10);
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
    enlace.download = nombreBase + "_" + fecha + ".csv";
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}

// Columnas comunes al exportar incidencias (nunca se exportan las notas internas)
const CABECERAS_CSV_INCIDENCIAS = ["Código", "Tipo", "Título", "Área", "Prioridad", "Estado",
    "SLA", "Límite de resolución", "Solicitante", "Técnico", "Nivel", "Equipo",
    "Creada", "Resuelta", "Valoración"];

function filaCSVIncidencia(i) {
    const sla = slaResolucion(i);
    return [
        i.codigo,
        i.tipo === "aviso_proveedor" ? "Aviso de proveedor" : "Incidencia",
        i.titulo,
        nombreAreaDatos(i.area),
        i.prioridad,
        i.estado,
        sla.clave === "sin-sla" ? "Sin SLA" : TEXTOS_SLA[sla.clave],
        sla.limite ? formatearFechaHora(sla.limite.toISOString()) : "",
        nombreSolicitanteDatos(i),
        i.tecnico_asignado_id ? nombreUsuarioPorId(i.tecnico_asignado_id) : "",
        i.nivel_soporte || "",
        i.equipo_codigo || "",
        formatearFechaHora(i.fecha_creacion),
        i.fecha_resolucion ? formatearFechaHora(i.fecha_resolucion) : "",
        i.valoracion ? i.valoracion.puntuacion + "/5" : ""
    ];
}

// ---------- Tarjetas de resumen que filtran la tabla ----------
// Cada tarjeta es un <button data-filtro="..."> dentro del contenedor.

function activarTarjetasFiltro(contenedor, alPulsar) {
    contenedor.addEventListener("click", function (e) {
        const tarjeta = e.target.closest("button[data-filtro]");
        if (tarjeta && contenedor.contains(tarjeta)) alPulsar(tarjeta.dataset.filtro);
    });
}

// Marca como pulsada la tarjeta del filtro aplicado (null = ninguna)
function marcarTarjetaActiva(contenedor, filtro) {
    contenedor.querySelectorAll("button[data-filtro]").forEach(b => {
        b.setAttribute("aria-pressed", String(b.dataset.filtro === filtro));
    });
}

function desplazarHasta(elemento) {
    const reducir = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    elemento.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: "start" });
}

function barraCargaHTML(carga, max) {
    const ratio = max ? carga / max : 1;
    const clase = ratio >= 1 ? "llena" : ratio >= 0.6 ? "media" : "";
    const ancho = Math.min(100, Math.round(ratio * 100));
    return '<div class="barra-carga ' + clase + '" role="img" aria-label="Carga ' + carga + " de " + max + '">' +
        '<span style="width:' + ancho + '%"></span></div>' +
        '<div class="texto-carga">' + carga + " / " + max + " incidencias</div>";
}
