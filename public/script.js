// ==========================================
// PORTAL DEL SOLICITANTE (empleados y clientes)
// Vistas: #inicio, #nueva-incidencia y #mis-incidencias.
// Requiere usuarios.js, datos.js, operativa.js y shell.js.
// ==========================================

const q = id => document.getElementById(id);

const DESCRIPCIONES_AREAS = {
    hardware: "Ordenadores, monitores, impresoras, teclados, móviles y otros dispositivos.",
    software: "Programas que fallan, van lentos, no abren o hay que instalar.",
    redes: "Wi-Fi, internet, VPN, carpetas compartidas o cortes de conexión.",
    cuentas: "Contraseñas, bloqueos, altas y bajas, y permisos de acceso."
};

// Plantilla elegida en Inicio (null = «Otro problema»)
let plantillaElegida = null;

// Código secuencial: POM-0001, POM-0002...
function generarCodigo(incidencias) {
    const numeros = incidencias
        .map(i => parseInt(String(i.codigo).replace("POM-", ""), 10))
        .filter(n => !isNaN(n));
    return "POM-" + String((numeros.length ? Math.max(...numeros) : 0) + 1).padStart(4, "0");
}

function misIncidencias() {
    const usuario = obtenerUsuarioSesion();
    if (!usuario) return [];
    return obtenerIncidenciasDatos()
        .filter(i => i.usuario_id === usuario.id)
        .sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));
}

// Qué incidencias entran en cada filtro de «Mis incidencias».
// «Esperan tu respuesta»: soporte te ha preguntado o tienes que confirmar la solución.
const FILTROS_LISTA = {
    abiertas: i => !ESTADOS_FINALES.includes(i.estado) || i.estado === "Resuelta",
    espera: i => i.estado === "Pendiente del usuario" || i.estado === "Resuelta",
    "en-curso": i => ESTADOS_ACTIVOS.includes(i.estado),
    resueltas: i => ESTADOS_FINALES.includes(i.estado),
    todas: () => true
};

function textoEspera(i) {
    if (i.estado === "Pendiente del usuario") return "Soporte te ha hecho una pregunta";
    if (i.estado === "Resuelta") return "¿Está solucionado? Confírmalo";
    return "";
}

// ==========================================
// CIERRE DE SESIÓN
// ==========================================

q("cerrar-sesion").addEventListener("click", function () {
    sessionStorage.removeItem(CLAVE_SESION);
    sessionStorage.setItem("pompom_mensaje_login", "Has cerrado sesión correctamente.");
    window.location.replace("login.html");
});

// ==========================================
// VISTAS
// ==========================================

const VISTAS_PORTAL = {
    "#inicio": "Inicio",
    "#nueva-incidencia": "Nueva incidencia",
    "#mis-incidencias": "Mis incidencias"
};

function vistaActual() {
    return VISTAS_PORTAL[location.hash] ? location.hash : "#inicio";
}

function mostrarVista() {
    const vista = vistaActual();
    document.querySelectorAll(".vista-portal").forEach(s => { s.hidden = "#" + s.id !== vista; });
    q("titulo-vista").textContent = VISTAS_PORTAL[vista];
    document.title = VISTAS_PORTAL[vista] + " | Pompom Soporte";
    if (vista === "#inicio") pintarInicio();
    if (vista === "#nueva-incidencia") prepararFormulario();
    if (vista === "#mis-incidencias") mostrarMisIncidencias();
    window.scrollTo(0, 0);
    if (vista === "#mis-incidencias") enfocarPendiente();
}

window.addEventListener("hashchange", mostrarVista);

// ==========================================
// INICIO
// ==========================================

// Problemas generales en curso (incidencias graves) de la sede de la persona
function crearProblemaEnCurso(grave, compacto) {
    const usuario = obtenerUsuarioSesion();
    const afectado = grave.afectados.some(a => a.usuario_id === usuario.id);
    const caja = document.createElement("div");
    caja.className = "problema";

    const textos = document.createElement("div");
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta-mayus";
    etiqueta.textContent = "Problema en curso · " + nombreAreaDatos(grave.area);
    const titulo = document.createElement("h3");
    titulo.textContent = grave.titulo;
    const ultima = grave.actualizaciones[grave.actualizaciones.length - 1];
    const texto = document.createElement("p");
    texto.textContent = ultima ? ultima.texto : grave.descripcion;
    const meta = document.createElement("p");
    meta.className = "meta";
    const proxima = new Date(grave.proxima_actualizacion);
    meta.textContent = "Desde " + fechaRelativa(grave.fecha_inicio) +
        " · última novedad " + fechaRelativa(ultima.fecha) +
        (proxima > new Date() ? " · próxima antes de las " + proxima.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "") +
        " · " + grave.afectados.length + (grave.afectados.length === 1 ? " persona afectada" : " personas afectadas");
    textos.append(etiqueta, titulo, texto, meta);
    if (compacto) textos.removeChild(texto);

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn-secundario";
    boton.dataset.grave = grave.id;
    boton.setAttribute("aria-pressed", String(afectado));
    boton.textContent = afectado ? "Te afecta · quitar" : "A mí también me afecta";

    caja.append(textos, boton);
    return caja;
}

function pintarProblemasEnCurso() {
    const contenedor = q("problemas-curso");
    contenedor.replaceChildren();
    gravesParaUsuario(obtenerUsuarioSesion()).forEach(g => contenedor.appendChild(crearProblemaEnCurso(g)));
    if (contenedor.children.length) {
        const nota = document.createElement("p");
        nota.className = "texto-suave";
        nota.textContent = "Si te pasa lo mismo, no hace falta abrir una incidencia: pulsa «A mí también me afecta» y te avisaremos cuando se resuelva.";
        contenedor.appendChild(nota);
    }
}

// «A mí también me afecta» (en Inicio y en el formulario)
document.addEventListener("click", function (e) {
    const boton = e.target.closest("button[data-grave]");
    if (!boton) return;
    const r = alternarAfectado(Number(boton.dataset.grave), obtenerUsuarioSesion());
    if (!r.ok) return;
    boton.setAttribute("aria-pressed", String(r.afectado));
    boton.textContent = r.afectado ? "Te afecta · quitar" : "A mí también me afecta";
    if (vistaActual() === "#inicio") pintarProblemasEnCurso();
    if (vistaActual() === "#nueva-incidencia") pintarAvisoGraveFormulario();
});

function pintarPlantillas() {
    const contenedor = q("plantillas");
    contenedor.replaceChildren();
    plantillasParaUsuario(obtenerUsuarioSesion()).forEach(p => {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "plantilla";
        boton.dataset.plantilla = p.id;
        const area = document.createElement("span");
        area.className = "etiqueta-mayus";
        area.textContent = nombreAreaDatos(p.area);
        const titulo = document.createElement("strong");
        titulo.textContent = p.titulo;
        const resumen = document.createElement("span");
        resumen.textContent = p.resumen;
        boton.append(area, titulo, resumen);
        contenedor.appendChild(boton);
    });
    const otra = document.createElement("button");
    otra.type = "button";
    otra.className = "plantilla plantilla-otra";
    otra.dataset.plantilla = "";
    otra.innerHTML = '<span class="etiqueta-mayus">Cualquier área</span><strong>Otro problema</strong>' +
        "<span>Descríbelo con tus palabras.</span>";
    contenedor.appendChild(otra);
}

q("plantillas").addEventListener("click", function (e) {
    const boton = e.target.closest("[data-plantilla]");
    if (!boton) return;
    plantillaElegida = boton.dataset.plantilla ? buscarPlantilla(boton.dataset.plantilla) : null;
    formularioPreparadoPara = undefined;
    location.hash = "#nueva-incidencia";
});

function pintarInicio() {
    pintarProblemasEnCurso();
    pintarPlantillas();
    const propias = misIncidencias();

    // Primero las que esperan algo de la persona; después las de movimiento más reciente
    const recientes = propias.filter(FILTROS_LISTA.abiertas)
        .sort((a, b) => (FILTROS_LISTA.espera(b) - FILTROS_LISTA.espera(a)) ||
            (new Date(b.fecha_actualizacion || b.fecha_creacion) - new Date(a.fecha_actualizacion || a.fecha_creacion)))
        .slice(0, 6);

    const lista = q("actividad-reciente");
    lista.replaceChildren();
    if (!recientes.length) {
        const vacio = document.createElement("li");
        vacio.className = "lista-vacia";
        vacio.textContent = propias.length ? "No tienes incidencias abiertas." : "Todavía no has enviado ninguna incidencia.";
        lista.appendChild(vacio);
    }
    recientes.forEach(i => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = "?incidencia=" + encodeURIComponent(i.codigo) + "#mis-incidencias";
        if (FILTROS_LISTA.espera(i)) a.className = "te-toca";
        a.addEventListener("click", e => { e.preventDefault(); abrirIncidenciaPortal(i.codigo); });

        const linea1 = document.createElement("span");
        linea1.className = "linea1";
        const codigo = document.createElement("span");
        codigo.className = "codigo-ticket";
        codigo.textContent = i.codigo;
        const fecha = document.createElement("span");
        fecha.textContent = fechaRelativa(i.fecha_actualizacion || i.fecha_creacion);
        linea1.append(codigo, fecha);

        const titulo = document.createElement("span");
        titulo.className = "titulo";
        titulo.textContent = i.titulo;

        const pie = textoEspera(i)
            ? Object.assign(document.createElement("span"), { className: "aviso", textContent: textoEspera(i) })
            : crearEtiquetaEstado(i);
        a.append(linea1, titulo, pie);
        li.appendChild(a);
        lista.appendChild(li);
    });
    q("enlace-ver-todas").textContent = "Ver todas (" + propias.length + ")";

    // Plazos objetivo según la configuración de SLA
    const plazos = q("plazos-sla");
    plazos.replaceChildren();
    const sla = obtenerSLA();
    [["Alta", "No puedo trabajar"], ["Media", "Con dificultad"], ["Baja", "Molestia o consulta"]].forEach(([p, texto]) => {
        const horas = sla[p].resolucion;
        const li = document.createElement("li");
        const a = document.createElement("span");
        a.textContent = texto;
        const b = document.createElement("span");
        b.textContent = horas % 24 === 0 ? horas / 24 + (horas === 24 ? " día" : " días") : horas + " h";
        li.append(a, b);
        plazos.appendChild(li);
    });
}

// ==========================================
// NUEVA INCIDENCIA: FORMULARIO GUIADO
// ==========================================

const formulario = q("form-incidencia");
const mensajeFormulario = q("mensaje-formulario");
const campoDescripcion = q("descripcion");
// Evita reiniciar el formulario al volver a la vista con lo escrito a medias
let formularioPreparadoPara;

function pintarMisEquipos() {
    const usuario = obtenerUsuarioSesion();
    const selector = q("equipo_codigo");
    const equipos = usuario ? equiposDeUsuario(usuario.id) : [];
    selector.replaceChildren(new Option("Ninguno / no aparece en la lista", ""));
    equipos.forEach(e => selector.appendChild(new Option(e.codigo + " · " + e.tipo + " " + e.marca + " " + e.modelo, e.codigo)));
    selector.value = equipos.length === 1 ? equipos[0].codigo : "";
}

function actualizarDescripcionArea() {
    q("descripcion-area").textContent = DESCRIPCIONES_AREAS[q("area").value] || "Elige el área que mejor encaje con tu problema.";
}

function pintarAvisoGraveFormulario() {
    const contenedor = q("aviso-grave-form");
    contenedor.replaceChildren();
    const area = q("area").value;
    const graves = gravesParaUsuario(obtenerUsuarioSesion()).filter(g => !area || g.area === area);
    if (!graves.length) return;
    const titulo = document.createElement("p");
    titulo.className = "texto-suave";
    titulo.textContent = "¿Es esto? Ya estamos trabajando en ello. Si te pasa lo mismo, no hace falta que envíes la incidencia:";
    contenedor.appendChild(titulo);
    graves.forEach(g => contenedor.appendChild(crearProblemaEnCurso(g, true)));
}

function pintarPruebaAntes() {
    const p = plantillaElegida;
    const pasos = p ? p.pasos_usuario : [];
    const articulos = articulosParaSolicitante(p ? p.id : null, p ? null : q("area").value);
    q("prueba-antes").hidden = !pasos.length && !articulos.length;
    q("pasos-usuario").replaceChildren(...pasos.map(t => Object.assign(document.createElement("li"), { textContent: t })));
    q("pasos-usuario").hidden = !pasos.length;
    q("articulos-ayuda").replaceChildren(...articulos.map(a => {
        const li = document.createElement("li");
        const detalles = document.createElement("details");
        detalles.dataset.articulo = a.id;
        const resumen = document.createElement("summary");
        resumen.textContent = a.titulo;
        const texto = document.createElement("p");
        texto.textContent = (a.solucion_temporal ? "Mientras tanto: " + a.solucion_temporal + "\n\n" : "") + a.solucion;
        detalles.append(resumen, texto);
        detalles.addEventListener("toggle", () => { if (detalles.open) registrarConsultaArticulo(a.id); }, { once: true });
        li.appendChild(detalles);
        return li;
    }));
}

function pintarPreguntas() {
    const contenedor = q("preguntas-guia");
    contenedor.replaceChildren();
    (plantillaElegida ? plantillaElegida.preguntas : []).forEach((pregunta, n) => {
        const grupo = document.createElement("div");
        grupo.className = "form-group";
        const id = "pregunta-" + n;
        const etiqueta = document.createElement("label");
        etiqueta.htmlFor = id;
        etiqueta.textContent = pregunta.etiqueta + (pregunta.obligatoria ? " *" : "");
        let campo;
        if (pregunta.opciones.length) {
            campo = document.createElement("select");
            campo.appendChild(new Option("Elige una opción", ""));
            pregunta.opciones.forEach(o => campo.appendChild(new Option(o, o)));
        } else {
            campo = document.createElement("input");
            campo.type = "text";
            campo.maxLength = 200;
        }
        campo.id = id;
        campo.dataset.pregunta = n;
        campo.required = pregunta.obligatoria;
        grupo.append(etiqueta, campo);
        contenedor.appendChild(grupo);
    });
}

function prepararFormulario() {
    const clave = plantillaElegida ? plantillaElegida.id : null;
    if (formularioPreparadoPara === clave) return;
    formularioPreparadoPara = clave;

    formulario.reset();
    avisoFormulario("");
    q("confirmacion-ticket").hidden = true;
    q("gracias-autoservicio").hidden = true;
    pintarMisEquipos();

    const usuario = obtenerUsuarioSesion();
    q("enviando-como").textContent = "Se enviará como " +
        [usuario.nombre_completo, usuario.sede, usuario.seccion].filter(Boolean).join(" · ");

    // Los clientes solo pueden usar algunas áreas
    Array.from(q("area").options).forEach(o => {
        o.hidden = usuario.rol === "cliente" && o.value && !AREAS_CLIENTE.includes(o.value);
        o.disabled = o.hidden;
    });

    const p = plantillaElegida;
    q("plantilla-nombre").textContent = p ? p.titulo : "Otro problema";
    q("area").value = p ? p.area : "";
    q("prioridad").value = p ? p.prioridad : "";
    q("titulo").value = p ? p.titulo : "";
    campoDescripcion.placeholder = p
        ? "Cualquier otro detalle que nos ayude: qué estabas haciendo, desde cuándo…"
        : "Qué estabas haciendo, qué ha pasado y desde cuándo.";
    actualizarDescripcionArea();
    actualizarContador();
    pintarPreguntas();
    pintarPruebaAntes();
    pintarAvisoGraveFormulario();
}

q("area").addEventListener("change", function () {
    actualizarDescripcionArea();
    pintarAvisoGraveFormulario();
    if (!plantillaElegida) pintarPruebaAntes();
});

// «Esto lo ha resuelto»: no se crea la incidencia y queda contado como autoservicio
q("lo-ha-resuelto").addEventListener("click", function () {
    const abierto = q("articulos-ayuda").querySelector("details[open]");
    registrarAutoservicio(plantillaElegida ? plantillaElegida.id : null, obtenerUsuarioSesion().id,
        abierto ? Number(abierto.dataset.articulo) : null);
    formularioPreparadoPara = undefined;
    plantillaElegida = null;
    prepararFormulario();
    q("prueba-antes").hidden = true;
    const gracias = q("gracias-autoservicio");
    gracias.textContent = "¡Bien! No hemos creado ninguna incidencia. Si vuelve a pasar, aquí estamos.";
    gracias.hidden = false;
});

function avisoFormulario(texto, campos) {
    mensajeFormulario.textContent = texto;
    mensajeFormulario.className = "mensaje-formulario" + (texto ? " error" : "");
    (campos || []).forEach(c => c.setAttribute("aria-invalid", "true"));
    if (campos && campos.length) campos[0].focus();
}

function actualizarContador() {
    q("contador-descripcion").textContent = campoDescripcion.value.length + " / 4000";
}
campoDescripcion.addEventListener("input", actualizarContador);

formulario.addEventListener("input", e => e.target.removeAttribute("aria-invalid"));
formulario.addEventListener("change", e => e.target.removeAttribute("aria-invalid"));

function mostrarConfirmacion(incidencia) {
    const caja = q("confirmacion-ticket");
    caja.replaceChildren();
    const titulo = document.createElement("strong");
    titulo.textContent = "Incidencia registrada";
    const codigo = document.createElement("p");
    codigo.className = "confirmacion-codigo";
    codigo.textContent = incidencia.codigo;
    const texto = document.createElement("p");
    texto.textContent = incidencia.titulo + " · " + nombreAreaDatos(incidencia.area) +
        ". Te avisaremos en la campana cuando haya novedades.";
    const ver = document.createElement("a");
    ver.href = "?incidencia=" + encodeURIComponent(incidencia.codigo) + "#mis-incidencias";
    ver.textContent = "Ver la incidencia";
    ver.addEventListener("click", e => { e.preventDefault(); abrirIncidenciaPortal(incidencia.codigo); });
    caja.append(titulo, codigo, texto, ver);
    caja.hidden = false;
}

formulario.addEventListener("submit", function (e) {
    e.preventDefault();
    avisoFormulario("");
    const usuario = obtenerUsuarioSesion();
    if (!usuario) {
        sessionStorage.setItem("pompom_mensaje_login", "Tu sesión ha caducado. Vuelve a iniciar sesión.");
        window.location.replace("login.html");
        return;
    }

    const campoArea = q("area"), campoPrioridad = q("prioridad"), campoTitulo = q("titulo");
    const area = campoArea.value;
    const prioridad = campoPrioridad.value;
    const titulo = campoTitulo.value.trim();
    const descripcion = campoDescripcion.value.trim();

    // Respuestas a las preguntas de la plantilla
    const camposPregunta = Array.from(q("preguntas-guia").querySelectorAll("[data-pregunta]"));
    const vacios = [[campoArea, area], [campoPrioridad, prioridad]]
        .concat(camposPregunta.map(c => [c, !c.required || c.value.trim()]))
        .concat([[campoTitulo, titulo], [campoDescripcion, descripcion]])
        .filter(par => !par[1]).map(par => par[0]);
    if (vacios.length) return avisoFormulario("Completa los campos obligatorios marcados.", vacios);

    if (titulo.length > 150 || descripcion.length > 4000) {
        return avisoFormulario("El asunto admite 150 caracteres y la descripción 4000.",
            titulo.length > 150 ? [campoTitulo] : [campoDescripcion]);
    }
    // Validación al enviar: el desplegable ya se limita, pero no hay que fiarse solo de la interfaz
    if (usuario.rol === "cliente" && !AREAS_CLIENTE.includes(area)) {
        return avisoFormulario("Tu tipo de cuenta no puede crear incidencias de esta área.", [campoArea]);
    }
    const equipo = validarEquipoIncidencia(q("equipo_codigo").value, usuario.id);
    if (!equipo.ok) {
        pintarMisEquipos();
        return avisoFormulario(equipo.error, [q("equipo_codigo")]);
    }

    const plantilla = plantillaElegida;
    const respuestas = plantilla ? camposPregunta
        .filter(c => c.value.trim())
        .map(c => ({ pregunta: plantilla.preguntas[Number(c.dataset.pregunta)].etiqueta, respuesta: c.value.trim().slice(0, 200) }))
        : [];

    try {
        const incidencias = obtenerIncidenciasDatos();
        const ahora = new Date().toISOString();
        const nueva = {
            codigo: generarCodigo(incidencias),
            tipo: "incidencia",
            usuario_id: usuario.id,
            area: area,
            prioridad: prioridad,
            estado: "Nueva",
            nivel_soporte: "N1",
            tecnico_asignado_id: null,
            plantilla_id: plantilla ? plantilla.id : null,
            respuestas: respuestas,
            diagnostico: "",
            valoracion: null,
            equipo_codigo: equipo.codigo,
            titulo: titulo,
            descripcion: descripcion,
            respuesta_soporte: "",
            notas_internas: "",
            fecha_creacion: ahora,
            fecha_actualizacion: ahora,
            fecha_resolucion: null
        };
        incidencias.push(nueva);
        guardarIncidenciasDatos(incidencias);
        registrarHistorial(nueva.codigo, usuario.id, "creacion",
            "Incidencia creada por " + usuario.nombre_completo + (plantilla ? " con la plantilla «" + plantilla.titulo + "»." : "."),
            null, "Nueva");

        plantillaElegida = null;
        formularioPreparadoPara = undefined;
        prepararFormulario();
        mostrarConfirmacion(nueva);
        window.scrollTo(0, 0);
    } catch (error) {
        console.error("Error al guardar la incidencia:", error);
        avisoFormulario("No se ha podido guardar la incidencia. Inténtalo de nuevo.");
    }
});

// ==========================================
// MIS INCIDENCIAS
// ==========================================

let filtroLista = "abiertas";
const fichasAbiertas = new Set();
// Mensaje pendiente de mostrar en una ficha tras volver a pintar la lista
let mensajeTarjeta = null;

function crearEtiquetaEstado(i) {
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta-estado " + (CLASES_ESTADO[i.estado] || "");
    etiqueta.textContent = i.estado === "Resuelta" ? "Resuelta · por confirmar" : i.estado;
    return etiqueta;
}

const PASOS_SEGUIMIENTO = ["Enviada", "Asignada", "En curso", "Resuelta"];

function pasoDeIncidencia(i) {
    if (ESTADOS_FINALES.includes(i.estado)) return 3;
    if (i.estado === "En proceso" || i.estado === "Pendiente del usuario") return 2;
    if (i.estado === "Asignada") return 1;
    return 0; // Nueva, pendiente de asignación o escalada: esperando técnico
}

function crearSeguimiento(i) {
    const paso = pasoDeIncidencia(i);
    // Va dentro del botón de la fila: solo <span>; se anuncia como una imagen con texto
    const lista = document.createElement("span");
    lista.className = "seguimiento";
    lista.setAttribute("role", "img");
    lista.setAttribute("aria-label", "Progreso: paso " + (paso + 1) + " de 4, " + PASOS_SEGUIMIENTO[paso].toLowerCase() +
        (FILTROS_LISTA.espera(i) ? ". Soporte espera tu respuesta" : ""));
    PASOS_SEGUIMIENTO.forEach((nombre, n) => {
        const el = document.createElement("span");
        el.className = "paso";
        if (n < paso) el.classList.add("hecho");
        if (n === paso) {
            el.classList.add(n === 3 && i.estado !== "Resuelta" ? "hecho" : "actual");
            if (FILTROS_LISTA.espera(i)) el.classList.add("te-toca");
        }
        el.textContent = nombre;
        lista.appendChild(el);
    });
    return lista;
}

function elegirFiltroLista(filtro) {
    filtroLista = FILTROS_LISTA[filtro] ? filtro : "abiertas";
    document.querySelectorAll("#filtro-mis-incidencias [data-filtro-lista]").forEach(b => {
        b.setAttribute("aria-pressed", String(b.dataset.filtroLista === filtroLista));
    });
    aplicarFiltroLista();
}

// Todas las fichas se pintan; el filtro y el buscador solo las ocultan
function aplicarFiltroLista() {
    const texto = q("buscar-mis-incidencias").value.trim().toLowerCase();
    const porCodigo = {};
    misIncidencias().forEach(i => { porCodigo[i.codigo] = i; });
    let visibles = 0;
    document.querySelectorAll("#lista-mis-incidencias .tarjeta-incidencia").forEach(t => {
        const i = porCodigo[t.dataset.codigo];
        const coincide = !!i && FILTROS_LISTA[filtroLista](i) &&
            (!texto || i.codigo.toLowerCase().includes(texto) || i.titulo.toLowerCase().includes(texto));
        t.hidden = !coincide;
        if (coincide) visibles++;
    });
    const vacio = q("lista-sin-resultados");
    if (vacio) vacio.hidden = visibles > 0;
}

q("filtro-mis-incidencias").addEventListener("click", e => {
    const b = e.target.closest("[data-filtro-lista]");
    if (b) elegirFiltroLista(b.dataset.filtroLista);
});
q("buscar-mis-incidencias").addEventListener("input", aplicarFiltroLista);

function propiedad(lista, etiqueta, valor) {
    const dt = document.createElement("dt");
    dt.textContent = etiqueta;
    const dd = document.createElement("dd");
    dd.append(valor);
    lista.append(dt, dd);
}

function bloque(tituloTexto, clase) {
    const div = document.createElement("div");
    div.className = "bloque-tarjeta" + (clase ? " " + clase : "");
    if (tituloTexto) {
        const h = document.createElement("h4");
        h.textContent = tituloTexto;
        div.appendChild(h);
    }
    return div;
}

function parrafo(texto, clase) {
    return Object.assign(document.createElement("p"), { textContent: texto, className: clase || "" });
}

function crearMensajeTarjeta(codigo) {
    const mensaje = document.createElement("p");
    mensaje.className = "mensaje-tarjeta";
    mensaje.setAttribute("role", "status");
    if (mensajeTarjeta && mensajeTarjeta.codigo === codigo) {
        mensaje.textContent = mensajeTarjeta.texto;
        mensaje.classList.add(mensajeTarjeta.tipo);
        mensajeTarjeta = null;
    }
    return mensaje;
}

function crearTarjetaIncidencia(i, usuario) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "tarjeta-incidencia";
    tarjeta.id = "tarjeta-" + i.codigo;
    tarjeta.dataset.codigo = i.codigo;
    const abierta = fichasAbiertas.has(i.codigo);

    // Cabecera: una fila compacta que despliega el detalle
    const cabecera = document.createElement("h3");
    cabecera.className = "tarjeta-incidencia-cabecera";
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "tarjeta-conmutador";
    boton.setAttribute("aria-expanded", String(abierta));
    boton.setAttribute("aria-controls", "detalle-" + i.codigo);

    const principal = document.createElement("span");
    principal.className = "tarjeta-principal";
    const titulo = document.createElement("span");
    titulo.className = "tarjeta-titulo";
    const codigo = document.createElement("span");
    codigo.className = "tarjeta-codigo codigo-ticket";
    codigo.textContent = i.codigo;
    titulo.append(codigo, i.titulo);
    const meta = document.createElement("span");
    meta.className = "tarjeta-meta";
    meta.textContent = [nombreAreaDatos(i.area), "enviada " + fechaRelativa(i.fecha_creacion), i.equipo_codigo || ""]
        .filter(Boolean).join(" · ");
    principal.append(titulo, meta, crearSeguimiento(i));

    const etiquetas = document.createElement("span");
    etiquetas.className = "tarjeta-etiquetas";
    if (textoEspera(i)) {
        etiquetas.appendChild(Object.assign(document.createElement("span"), { className: "etiqueta-accion", textContent: textoEspera(i) }));
    } else {
        etiquetas.appendChild(crearEtiquetaEstado(i));
    }
    const flecha = document.createElement("span");
    flecha.className = "tarjeta-flecha";
    flecha.setAttribute("aria-hidden", "true");
    boton.append(principal, etiquetas, flecha);
    cabecera.appendChild(boton);

    // Detalle: conversación a la izquierda, datos a la derecha
    const detalle = document.createElement("div");
    detalle.className = "tarjeta-detalle";
    detalle.id = "detalle-" + i.codigo;
    detalle.hidden = !abierta;

    const cuerpo = document.createElement("div");
    cuerpo.className = "detalle-principal";

    const grave = graveDeIncidencia(i.codigo);
    if (grave && grave.estado === "activa") {
        const nota = document.createElement("div");
        nota.className = "nota nota-peligro";
        nota.append(Object.assign(document.createElement("strong"), { textContent: "Forma parte de un problema general" }),
            grave.titulo + ". Lo estamos resolviendo para todos los afectados; te avisaremos al terminar.");
        cuerpo.appendChild(nota);
    }
    if (i.estado === "Pendiente del usuario") {
        cuerpo.appendChild(parrafo("Soporte necesita más información. Respóndele en la conversación de abajo.", "aviso-espera-usuario"));
    }

    const confirmar = crearBloqueConfirmar(i);
    if (confirmar) cuerpo.appendChild(confirmar);

    const bDescripcion = bloque("Lo que nos contaste");
    bDescripcion.appendChild(parrafo(i.descripcion, "texto-largo"));
    if ((i.respuestas || []).length) {
        const dl = document.createElement("dl");
        dl.className = "detalle-propiedades";
        i.respuestas.forEach(r => propiedad(dl, r.pregunta, r.respuesta));
        bDescripcion.appendChild(dl);
    }
    cuerpo.appendChild(bDescripcion);

    // Nunca se muestran las notas internas
    if (i.respuesta_soporte && ESTADOS_FINALES.includes(i.estado)) {
        const r = bloque("Solución de soporte");
        r.appendChild(parrafo(i.respuesta_soporte, "texto-largo respuesta-soporte"));
        cuerpo.appendChild(r);
    }
    cuerpo.appendChild(crearBloqueConversacion(i, usuario));

    if (i.valoracion) {
        const v = bloque("Tu valoración");
        v.appendChild(parrafo(i.valoracion.puntuacion + " de 5" + (i.valoracion.comentario ? " · " + i.valoracion.comentario : "")));
        cuerpo.appendChild(v);
    }

    const props = document.createElement("dl");
    props.className = "detalle-propiedades";
    propiedad(props, "Estado", crearEtiquetaEstado(i));
    propiedad(props, "Te afecta", { Alta: "No puedes trabajar", Media: "Con dificultad", Baja: "Molestia o consulta" }[i.prioridad] || i.prioridad);
    propiedad(props, "Área", nombreAreaDatos(i.area));
    propiedad(props, "Equipo", i.equipo_codigo ? descripcionEquipo(i.equipo_codigo) : "Sin equipo indicado");
    propiedad(props, "Técnico", i.tecnico_asignado_id ? nombreUsuarioPorId(i.tecnico_asignado_id) : "Pendiente de asignar");
    propiedad(props, "Enviada", formatearFechaHora(i.fecha_creacion));
    if (!ESTADOS_FINALES.includes(i.estado)) {
        const sla = slaResolucion(i);
        if (sla.limite) {
            propiedad(props, "Prevista antes del", formatearFechaHora(sla.limite.toISOString()) +
                (sla.clave === "vencido" ? " (el plazo ha pasado; seguimos con ella)" : ""));
        }
    } else if (i.fecha_resolucion) {
        propiedad(props, "Resuelta", formatearFechaHora(i.fecha_resolucion));
    }
    if (i.cierre_automatico) propiedad(props, "Cierre", "Automático, sin respuesta tuya en " + DIAS_CIERRE_AUTOMATICO + " días");

    detalle.append(cuerpo, props);
    tarjeta.append(cabecera, detalle);
    return tarjeta;
}

// Resuelta: «¿Está solucionado?» Sí (cierra, con valoración opcional) o No (reabre)
function crearBloqueConfirmar(i) {
    if (i.estado !== "Resuelta") return null;
    const caja = document.createElement("div");
    caja.className = "bloque-confirmar";
    caja.appendChild(Object.assign(document.createElement("h4"), { textContent: "¿Está solucionado?" }));
    if (i.respuesta_soporte) caja.appendChild(parrafo(i.respuesta_soporte, "texto-largo respuesta-soporte"));
    const limite = fechaCierreAutomatico(i);
    caja.appendChild(parrafo("Si no nos dices nada, la cerraremos el " +
        limite.toLocaleDateString("es-ES", { day: "numeric", month: "long" }) + ".", "texto-suave"));

    const botones = document.createElement("div");
    botones.className = "fila-acciones";
    const si = Object.assign(document.createElement("button"), { type: "button", className: "btn-principal", textContent: "Sí, funciona" });
    const no = Object.assign(document.createElement("button"), { type: "button", className: "btn-secundario", textContent: "No, sigue pasando" });
    botones.append(si, no);
    caja.appendChild(botones);

    // Sí: valoración opcional y cerrar
    const formSi = document.createElement("form");
    formSi.className = "form-tarjeta form-confirmar";
    formSi.dataset.codigo = i.codigo;
    formSi.hidden = true;
    const grupo = document.createElement("fieldset");
    grupo.className = "opciones-puntuacion";
    grupo.appendChild(Object.assign(document.createElement("legend"), { textContent: "¿Qué tal te hemos atendido? (opcional)" }));
    ["Muy mal", "Mal", "Correcto", "Bien", "Muy bien"].forEach((texto, n) => {
        const etiqueta = document.createElement("label");
        const opcion = Object.assign(document.createElement("input"), { type: "radio", name: "puntuacion-" + i.codigo, value: String(n + 1) });
        etiqueta.append(opcion, " " + texto);
        grupo.appendChild(etiqueta);
    });
    const idComentario = "valoracion-" + i.codigo;
    const etiquetaComentario = Object.assign(document.createElement("label"), { htmlFor: idComentario, textContent: "Comentario (opcional)" });
    const comentario = Object.assign(document.createElement("textarea"), { id: idComentario, name: "comentario", rows: 2, maxLength: 500 });
    const cerrar = Object.assign(document.createElement("button"), { type: "submit", textContent: "Cerrar la incidencia" });
    formSi.append(grupo, etiquetaComentario, comentario, cerrar);

    // No: qué sigue fallando y reabrir
    const formNo = document.createElement("form");
    formNo.className = "form-tarjeta form-reabrir";
    formNo.dataset.codigo = i.codigo;
    formNo.hidden = true;
    const idMotivo = "reabrir-" + i.codigo;
    const etiquetaMotivo = Object.assign(document.createElement("label"), { htmlFor: idMotivo, textContent: "¿Qué sigue fallando?" });
    const motivo = Object.assign(document.createElement("textarea"), { id: idMotivo, name: "motivo", rows: 3, maxLength: 800, required: true });
    const reabrir = Object.assign(document.createElement("button"), { type: "submit", textContent: "Reabrir la incidencia" });
    formNo.append(etiquetaMotivo, motivo, reabrir);

    si.addEventListener("click", () => { formSi.hidden = false; formNo.hidden = true; si.setAttribute("aria-pressed", "true"); no.setAttribute("aria-pressed", "false"); });
    no.addEventListener("click", () => { formNo.hidden = false; formSi.hidden = true; no.setAttribute("aria-pressed", "true"); si.setAttribute("aria-pressed", "false"); motivo.focus(); });

    caja.append(formSi, formNo, crearMensajeTarjeta(i.codigo));
    return caja;
}

// Comentarios públicos (nunca los internos) y formulario de respuesta
function crearBloqueConversacion(i, usuario) {
    const b = bloque("Conversación con soporte");
    const comentarios = comentariosDe(i.codigo, false);
    if (comentarios.length) {
        const lista = document.createElement("ul");
        lista.className = "lista-conversacion";
        comentarios.forEach(c => {
            const propio = c.autor_id === usuario.id;
            const li = document.createElement("li");
            if (propio) li.classList.add("propio");
            const meta = document.createElement("span");
            meta.className = "meta-comentario";
            meta.textContent = (propio ? "Tú" : nombreUsuarioPorId(c.autor_id) + " (soporte)") + " · " + formatearFechaHora(c.fecha);
            li.append(meta, parrafo(c.texto));
            lista.appendChild(li);
        });
        b.appendChild(lista);
    } else {
        b.appendChild(parrafo("Todavía no hay mensajes.", "texto-suave"));
    }

    // Solo se puede escribir mientras sigue abierta (resuelta: se usa «¿Está solucionado?»)
    if (!ESTADOS_FINALES.includes(i.estado)) {
        const form = document.createElement("form");
        form.className = "form-tarjeta form-comentario-usuario";
        form.dataset.codigo = i.codigo;
        const id = "comentario-" + i.codigo;
        const etiqueta = Object.assign(document.createElement("label"), { htmlFor: id, textContent: "Añadir información o responder" });
        const campo = Object.assign(document.createElement("textarea"), { id: id, name: "texto", rows: 3, maxLength: 1000, required: true });
        const enviar = Object.assign(document.createElement("button"), { type: "submit", textContent: "Enviar mensaje" });
        form.append(etiqueta, campo, enviar, crearMensajeTarjeta(i.codigo));
        b.appendChild(form);
    }
    return b;
}

function mostrarMisIncidencias() {
    const contenedor = q("lista-mis-incidencias");
    const usuario = obtenerUsuarioSesion();
    contenedor.replaceChildren();
    if (!usuario) return;
    const propias = misIncidencias();
    if (!propias.length) {
        contenedor.appendChild(parrafo("Todavía no has enviado ninguna incidencia.", "lista-vacia"));
        return;
    }
    propias.forEach(i => contenedor.appendChild(crearTarjetaIncidencia(i, usuario)));
    const sinResultados = parrafo("No hay incidencias con este filtro.", "lista-vacia");
    sinResultados.id = "lista-sin-resultados";
    contenedor.appendChild(sinResultados);
    aplicarFiltroLista();
}

// Desplegar y plegar el detalle de una incidencia
q("lista-mis-incidencias").addEventListener("click", function (e) {
    const boton = e.target.closest(".tarjeta-conmutador");
    if (!boton) return;
    const tarjeta = boton.closest(".tarjeta-incidencia");
    const abrir = boton.getAttribute("aria-expanded") !== "true";
    boton.setAttribute("aria-expanded", String(abrir));
    tarjeta.querySelector(".tarjeta-detalle").hidden = !abrir;
    if (abrir) fichasAbiertas.add(tarjeta.dataset.codigo);
    else fichasAbiertas.delete(tarjeta.dataset.codigo);
});

// Abre una incidencia concreta (desde Inicio, el buscador o las notificaciones).
// Si hay que cambiar de vista, la ficha se enfoca cuando la vista termina de pintarse.
let codigoPendiente = null;

function abrirIncidenciaPortal(codigo) {
    fichasAbiertas.add(codigo);
    codigoPendiente = codigo;
    if (vistaActual() !== "#mis-incidencias") {
        location.hash = "#mis-incidencias";
        return;
    }
    mostrarMisIncidencias();
    enfocarPendiente();
}

function enfocarPendiente() {
    if (!codigoPendiente) return;
    const tarjeta = q("tarjeta-" + codigoPendiente);
    codigoPendiente = null;
    if (!tarjeta) return;
    q("buscar-mis-incidencias").value = "";
    if (tarjeta.hidden) elegirFiltroLista("todas");
    tarjeta.scrollIntoView({ block: "start" });
    tarjeta.querySelector(".tarjeta-conmutador").focus({ preventScroll: true });
}
Pompom.abrirIncidencia = abrirIncidenciaPortal;

// Un único escuchador para los formularios de todas las fichas
q("lista-mis-incidencias").addEventListener("submit", function (e) {
    const form = e.target;
    const codigo = form.dataset.codigo;
    const usuario = obtenerUsuarioSesion();
    if (!codigo || !usuario) return;
    e.preventDefault();

    let resultado, textoOk;
    if (form.classList.contains("form-comentario-usuario")) {
        resultado = comentarioSolicitante(codigo, usuario.id, form.elements.texto.value);
        textoOk = "Mensaje enviado al equipo de soporte.";
    } else if (form.classList.contains("form-confirmar")) {
        const elegida = form.querySelector('input[type="radio"]:checked');
        resultado = confirmarSolucion(codigo, usuario.id, elegida ? elegida.value : null, form.elements.comentario.value);
        textoOk = "Gracias por confirmarlo. La incidencia queda cerrada.";
    } else if (form.classList.contains("form-reabrir")) {
        resultado = reabrirIncidencia(codigo, usuario.id, form.elements.motivo.value);
        textoOk = resultado.ok && resultado.estado === "En proceso"
            ? "Reabierta. Vuelve al mismo técnico con tu mensaje."
            : "Reabierta. Se asignará de nuevo en breve.";
    } else {
        return;
    }

    if (!resultado.ok) {
        const mensaje = form.closest(".bloque-confirmar, .bloque-tarjeta").querySelector(".mensaje-tarjeta");
        mensaje.textContent = resultado.error;
        mensaje.className = "mensaje-tarjeta error";
        return;
    }
    mensajeTarjeta = { codigo: codigo, texto: textoOk, tipo: "ok" };
    mostrarMisIncidencias();
    // Si la ficha ya no tiene dónde mostrar el mensaje (por ejemplo, tras cerrar), va arriba de la lista
    if (mensajeTarjeta) {
        mensajeTarjeta = null;
        const aviso = parrafo(textoOk, "mensaje-tarjeta ok nota nota-ok");
        aviso.setAttribute("role", "status");
        aviso.style.margin = "12px 16px";
        q("lista-mis-incidencias").prepend(aviso);
    }
    if (Pompom.refrescar) Pompom.refrescar();
});

// ==========================================
// CARGA INICIAL
// ==========================================

mostrarVista();

// La primera vez los datos de demostración llegan después: se repinta
inicializarDatosDemo().then(() => {
    formularioPreparadoPara = undefined;
    mostrarVista();
});
