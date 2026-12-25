// ==========================================
// ARMAZÓN DE LA APLICACIÓN
// Barra superior (marca, menú, buscador, notificaciones y usuario) y, en la
// página principal de cada rol del equipo, una columna de vistas con contadores.
//
// Se carga en todas las páginas con sesión, DESPUÉS de datos.js y operativa.js
// y ANTES del script propio de cada página. Cada página puede registrar:
//   Pompom.abrirIncidencia = function (codigo) { ... }  abre una ficha sin recargar
//   Pompom.aplicarVista = function (vista) { ... return true; }  aplica una vista
// y llamar a Pompom.marcarVista(vista) para resaltar la vista activa.
// Enlaces que entiende: pagina.html?incidencia=POM-0001 y ?vista=<vista>.
// La columna de vistas aparece si el <body> tiene data-lateral.
// ==========================================

window.Pompom = window.Pompom || {};

// ---------- Iconos (SVG propios, sin recursos externos) ----------

const ICONOS = {
    campana: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    vistas: '<path d="M4 5h6v14H4zM14 5h6M14 10h6M14 15h6"/>',
    bandeja: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5.5 5h13L21 13v6H3v-6z"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
    alerta: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
    libro: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    lista: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'
};

// Devuelve el SVG del icono (texto fijo, nunca datos del usuario)
function icono(nombre, clase) {
    return '<svg class="icono' + (clase ? " " + clase : "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ' +
        'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        (ICONOS[nombre] || "") + "</svg>";
}

// Iniciales para el avatar: «Laura Gómez» → «LG»
function inicialesDe(nombre) {
    return String(nombre || "?").trim().split(/\s+/).slice(0, 2)
        .map(p => p.charAt(0).toUpperCase()).join("") || "?";
}

// «hace 5 min», «hace 3 h», «ayer», «hace 4 días» o la fecha
function fechaRelativa(iso) {
    const ms = Date.now() - new Date(iso).getTime();
    if (isNaN(ms)) return "";
    if (ms < 0) return "en " + duracionTexto(-ms);
    const min = Math.floor(ms / 60000);
    if (min < 1) return "ahora mismo";
    if (min < 60) return "hace " + min + " min";
    const h = Math.floor(min / 60);
    if (h < 24) return "hace " + h + " h";
    const d = Math.floor(h / 24);
    if (d === 1) return "ayer";
    if (d < 30) return "hace " + d + " días";
    return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

(function () {
    const usuario = typeof obtenerUsuarioSesion === "function" ? obtenerUsuarioSesion() : null;
    const barra = document.querySelector(".app-barra");
    if (!usuario || !barra) return; // sin sesión, auth-guard ya redirige

    const NOMBRES_ROL = {
        admin: "Administración", responsable: "Responsable de soporte",
        tecnico: "Técnico de soporte", empleado: "Empleado", cliente: "Cliente"
    };
    const esSolicitante = usuario.rol === "empleado" || usuario.rol === "cliente";
    const esEquipoSoporte = !esSolicitante;
    const paginaActual = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    const hayOperativa = typeof obtenerGraves === "function";

    document.body.classList.add("app");

    // Las resueltas sin respuesta del solicitante se cierran solas (lo hará el servidor)
    if (typeof cerrarResueltasSinRespuesta === "function") cerrarResueltasSinRespuesta();

    // ---------- Enlaces de cada rol ----------
    // contador: función que devuelve un número (se recalcula al cambiar datos)

    function enlacesDeRol() {
        const todas = () => obtenerIncidenciasDatos();
        const propias = () => todas().filter(i => i.usuario_id === usuario.id);
        const asignadas = () => todas().filter(i => i.tecnico_asignado_id === usuario.id);
        const abierta = i => !ESTADOS_FINALES.includes(i.estado);
        const sinAsignar = () => todas().filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado)).length;

        if (esSolicitante) {
            return {
                principal: [
                    { texto: "Inicio", href: "index.html#inicio" },
                    { texto: "Nueva incidencia", href: "index.html#nueva-incidencia" },
                    { texto: "Mis incidencias", href: "index.html#mis-incidencias",
                        contador: () => propias().filter(abierta).length, titulo: "abiertas" }
                ],
                vistas: []
            };
        }

        const conocimiento = { texto: "Conocimiento", href: "conocimiento.html",
            contador: hayOperativa && usuario.rol !== "tecnico"
                ? () => obtenerArticulos(false).filter(articuloPorRevisar).length : null,
            titulo: "artículos por revisar" };
        const personal = { texto: "Altas y bajas", href: "personal.html",
            contador: hayOperativa ? () => tareasPendientesDe(usuario.id).length : null,
            titulo: "tareas tuyas pendientes" };
        const inventario = { texto: "Inventario", href: "inventario.html" };

        if (usuario.rol === "tecnico") {
            const mias = () => asignadas().filter(i => ESTADOS_ACTIVOS.includes(i.estado));
            return {
                principal: [
                    { texto: "Bandeja", href: "tecnico.html", contador: () => mias().length, titulo: "activas" },
                    conocimiento, personal, inventario
                ],
                vistas: [
                    { grupo: "Mis incidencias" },
                    { texto: "Activas", vista: "Activas", contador: () => mias().length },
                    { texto: "En proceso", vista: "En proceso",
                        contador: () => asignadas().filter(i => i.estado === "En proceso").length },
                    { texto: "Esperando al usuario", vista: "Pendiente del usuario",
                        contador: () => asignadas().filter(i => i.estado === "Pendiente del usuario").length },
                    { texto: "SLA en riesgo", vista: "riesgo", alerta: true,
                        contador: () => mias().filter(i => slaCoincide(i, "riesgo")).length },
                    { texto: "Reabiertas", vista: "reabiertas",
                        contador: () => mias().filter(i => i.reaperturas > 0).length },
                    { texto: "Resueltas y cerradas", vista: "grupo:finalizadas",
                        contador: () => asignadas().filter(i => ESTADOS_FINALES.includes(i.estado)).length }
                ]
            };
        }

        const principal = [];
        if (usuario.rol === "admin") principal.push({ texto: "Administración", href: "admin.html" });
        principal.push({ texto: "Panel de soporte", href: "responsable.html", contador: sinAsignar, titulo: "sin asignar" });
        principal.push(conocimiento, personal, inventario);

        return {
            principal: principal,
            vistas: [
                { grupo: "Asignación" },
                { texto: "Sin asignar", vista: "cola", contador: sinAsignar },
                { texto: "Escaladas", vista: "escaladas",
                    contador: () => todas().filter(i => i.estado === "Escalada").length },
                { grupo: "Supervisión" },
                { texto: "Abiertas", vista: "abiertas", contador: () => todas().filter(abierta).length },
                { texto: "SLA en riesgo", vista: "riesgo", alerta: true,
                    contador: () => todas().filter(i => abierta(i) && slaCoincide(i, "riesgo")).length },
                { texto: "Prioridad alta", vista: "alta",
                    contador: () => todas().filter(i => abierta(i) && i.prioridad === "Alta").length },
                { texto: "Reabiertas", vista: "reabiertas",
                    contador: () => todas().filter(i => abierta(i) && i.reaperturas > 0).length },
                { grupo: "Servicio" },
                { texto: "Incidencias graves", vista: "graves", alerta: true,
                    contador: hayOperativa ? () => gravesActivas().length : null },
                { texto: "Equipo técnico", vista: "equipo" },
                { texto: "Informes", vista: "informes" }
            ]
        };
    }

    const enlaces = enlacesDeRol();
    const elementosContador = [];

    function añadirContador(a, enlace) {
        if (!enlace.contador) return;
        const cuenta = document.createElement("span");
        cuenta.className = "app-contador" + (enlace.alerta ? " app-contador-alerta" : "");
        a.appendChild(cuenta);
        elementosContador.push({ el: cuenta, fn: enlace.contador, titulo: enlace.titulo || "" });
    }

    function crearEnlace(enlace) {
        const a = document.createElement("a");
        a.href = enlace.href;
        const texto = document.createElement("span");
        texto.textContent = enlace.texto;
        a.appendChild(texto);
        añadirContador(a, enlace);
        return a;
    }

    // ---------- Barra superior ----------

    const marca = document.createElement("a");
    marca.className = "app-marca";
    marca.href = esSolicitante ? "index.html#inicio" : paginaInicio(usuario);
    marca.innerHTML = '<img src="assets/images/logo.svg" alt="" width="24" height="24">' +
        "<span>Pompom</span><small>Soporte</small>";
    barra.insertBefore(marca, barra.firstChild);

    const nav = document.createElement("nav");
    nav.className = "app-nav";
    nav.setAttribute("aria-label", "Menú principal");
    enlaces.principal.forEach(e => nav.appendChild(crearEnlace(e)));
    marca.after(nav);

    // Botón de menú (móvil) con el mismo menú en una lista desplegable
    const botonMenu = document.createElement("button");
    botonMenu.type = "button";
    botonMenu.className = "app-btn-icono app-btn-menu";
    botonMenu.setAttribute("aria-label", "Menú");
    botonMenu.setAttribute("aria-expanded", "false");
    botonMenu.setAttribute("aria-controls", "app-nav-movil");
    botonMenu.innerHTML = icono("menu");
    barra.insertBefore(botonMenu, barra.firstChild);

    const navMovil = document.createElement("nav");
    navMovil.className = "app-nav-movil";
    navMovil.id = "app-nav-movil";
    navMovil.setAttribute("aria-label", "Menú principal");
    navMovil.hidden = true;
    enlaces.principal.forEach(e => navMovil.appendChild(crearEnlace(e)));
    document.body.appendChild(navMovil);

    function abrirMenuMovil(abrir) {
        navMovil.hidden = !abrir;
        botonMenu.setAttribute("aria-expanded", String(abrir));
    }
    botonMenu.addEventListener("click", () => abrirMenuMovil(navMovil.hidden));
    navMovil.addEventListener("click", e => { if (e.target.closest("a")) abrirMenuMovil(false); });

    // Enlace activo: misma página (y mismo # en el portal)
    function marcarEnlaceActivo() {
        document.querySelectorAll(".app-nav a, .app-nav-movil a").forEach(a => {
            const url = new URL(a.href, location.href);
            const pagina = (url.pathname.split("/").pop() || "index.html").toLowerCase();
            let activo = pagina === paginaActual;
            if (activo && url.hash) activo = url.hash === (location.hash || "#inicio");
            if (activo) a.setAttribute("aria-current", "page");
            else a.removeAttribute("aria-current");
        });
    }
    marcarEnlaceActivo();
    window.addEventListener("hashchange", marcarEnlaceActivo);

    // ---------- Columna de vistas ----------

    const conLateral = esEquipoSoporte && document.body.hasAttribute("data-lateral") && enlaces.vistas.length;
    let lateral = null;
    let botonLateral = null;
    let fondo = null;

    if (conLateral) {
        document.body.classList.add("con-lateral");
        lateral = document.createElement("aside");
        lateral.className = "app-lateral";
        lateral.id = "app-lateral";
        lateral.setAttribute("aria-label", "Vistas");

        let grupoActual = null;
        enlaces.vistas.forEach(v => {
            if (v.grupo) {
                grupoActual = document.createElement("nav");
                grupoActual.className = "app-menu";
                grupoActual.setAttribute("aria-label", v.grupo);
                const titulo = document.createElement("p");
                titulo.className = "app-menu-titulo";
                titulo.textContent = v.grupo;
                grupoActual.appendChild(titulo);
                lateral.appendChild(grupoActual);
                return;
            }
            const a = crearEnlace({ texto: v.texto, href: paginaActual + "?vista=" + encodeURIComponent(v.vista),
                contador: v.contador, alerta: v.alerta });
            a.dataset.vista = v.vista;
            grupoActual.appendChild(a);
        });

        const main = document.querySelector("body > main");
        document.body.insertBefore(lateral, main);

        // En pantallas estrechas la columna se abre con un botón
        botonLateral = document.createElement("button");
        botonLateral.type = "button";
        botonLateral.className = "app-btn-icono app-btn-lateral";
        botonLateral.setAttribute("aria-label", "Mostrar vistas");
        botonLateral.setAttribute("aria-controls", "app-lateral");
        botonLateral.setAttribute("aria-expanded", "false");
        botonLateral.innerHTML = icono("vistas");
        nav.after(botonLateral);

        fondo = document.createElement("div");
        fondo.className = "app-fondo-lateral";
        fondo.hidden = true;
        document.body.appendChild(fondo);

        botonLateral.addEventListener("click", () => abrirLateral(!lateral.classList.contains("abierta")));
        fondo.addEventListener("click", () => abrirLateral(false));

        // Las vistas se aplican sin recargar si la página sabe hacerlo
        lateral.addEventListener("click", e => {
            const a = e.target.closest("a[data-vista]");
            if (!a) return;
            abrirLateral(false);
            if (Pompom.aplicarVista && Pompom.aplicarVista(a.dataset.vista)) {
                e.preventDefault();
                Pompom.marcarVista(a.dataset.vista);
            }
        });
    }

    function abrirLateral(abrir) {
        if (!lateral) return;
        lateral.classList.toggle("abierta", abrir);
        fondo.hidden = !abrir;
        botonLateral.setAttribute("aria-expanded", String(abrir));
    }

    Pompom.marcarVista = function (vista) {
        if (!lateral) return;
        lateral.querySelectorAll("a[data-vista]").forEach(a => {
            if (a.dataset.vista === vista) a.setAttribute("aria-current", "true");
            else a.removeAttribute("aria-current");
        });
    };

    function actualizarContadores() {
        elementosContador.forEach(c => {
            let n = 0;
            try { n = c.fn(); } catch (e) { n = 0; }
            c.el.textContent = n > 99 ? "99+" : String(n);
            c.el.hidden = n === 0;
            c.el.title = c.titulo ? n + " " + c.titulo : "";
        });
    }
    Pompom.actualizarContadores = actualizarContadores;

    const acciones = barra.querySelector(".app-acciones");

    // ---------- Buscador ----------

    const buscador = document.createElement("div");
    buscador.className = "app-buscador";
    buscador.setAttribute("role", "search");
    buscador.innerHTML = icono("buscar") +
        '<input type="search" id="buscador-global" autocomplete="off" role="combobox" ' +
        'aria-autocomplete="list" aria-expanded="false" aria-controls="resultados-busqueda">' +
        '<kbd aria-hidden="true">/</kbd>' +
        '<div class="app-desplegable app-resultados" id="resultados-busqueda" role="listbox" hidden></div>';
    barra.insertBefore(buscador, acciones);

    const campo = buscador.querySelector("input");
    const resultados = buscador.querySelector("#resultados-busqueda");
    campo.placeholder = esEquipoSoporte ? "Buscar incidencia, equipo o artículo" : "Buscar en mis incidencias";
    campo.setAttribute("aria-label", esEquipoSoporte
        ? "Buscar incidencias por código o título, equipos por código y artículos de conocimiento"
        : "Buscar en mis incidencias por código o título");

    // Incidencias que esta persona puede abrir desde su panel
    function incidenciasVisibles() {
        const lista = obtenerIncidenciasDatos();
        if (esSolicitante) return lista.filter(i => i.usuario_id === usuario.id);
        if (usuario.rol === "tecnico") return lista.filter(i => i.tecnico_asignado_id === usuario.id);
        return lista;
    }

    // Dónde se abre una incidencia: en esta página si sabe abrirla; si no, en el panel de inicio
    function urlIncidencia(codigo) {
        const pagina = Pompom.abrirIncidencia ? paginaActual : paginaInicio(usuario);
        return pagina + "?incidencia=" + encodeURIComponent(codigo) + (esSolicitante ? "#mis-incidencias" : "");
    }

    function irAIncidencia(codigo, evento) {
        if (Pompom.abrirIncidencia) {
            if (evento) evento.preventDefault();
            Pompom.abrirIncidencia(codigo);
        }
    }

    function crearResultado(href, principal, secundario, alPulsar) {
        const a = document.createElement("a");
        a.href = href;
        a.className = "app-resultado";
        a.setAttribute("role", "option");
        const textos = document.createElement("span");
        const p = document.createElement("strong");
        p.textContent = principal;
        const s = document.createElement("small");
        s.textContent = secundario;
        textos.append(p, s);
        a.appendChild(textos);
        if (alPulsar) a.addEventListener("click", alPulsar);
        return a;
    }

    function cerrarResultados() {
        resultados.hidden = true;
        campo.setAttribute("aria-expanded", "false");
    }

    function tituloGrupo(texto) {
        const t = document.createElement("p");
        t.className = "app-desplegable-titulo";
        t.textContent = texto;
        resultados.appendChild(t);
    }

    function buscar() {
        const texto = campo.value.trim().toLowerCase();
        resultados.replaceChildren();
        if (!texto) { cerrarResultados(); return; }

        const incidencias = incidenciasVisibles()
            .filter(i => i.codigo.toLowerCase().includes(texto) || String(i.titulo || "").toLowerCase().includes(texto))
            .sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion))
            .slice(0, 6);
        const equipos = esEquipoSoporte
            ? obtenerEquipos().filter(e => e.codigo.toLowerCase().includes(texto) ||
                (e.marca + " " + e.modelo).toLowerCase().includes(texto)).slice(0, 4)
            : [];
        const articulos = esEquipoSoporte && hayOperativa
            ? obtenerArticulos(false).filter(a => (a.titulo + " " + a.sintoma).toLowerCase().includes(texto)).slice(0, 4)
            : [];

        if (incidencias.length) {
            tituloGrupo("Incidencias");
            incidencias.forEach(i => {
                resultados.appendChild(crearResultado(urlIncidencia(i.codigo),
                    i.codigo + " · " + i.titulo, i.estado + " · " + fechaRelativa(i.fecha_creacion),
                    e => { cerrarResultados(); campo.value = ""; irAIncidencia(i.codigo, e); }));
            });
        }
        if (equipos.length) {
            tituloGrupo("Equipos");
            equipos.forEach(e => {
                resultados.appendChild(crearResultado("inventario.html?equipo=" + encodeURIComponent(e.codigo),
                    e.codigo + " · " + e.tipo + " " + e.marca + " " + e.modelo, e.estado + (e.sede ? " · " + e.sede : "")));
            });
        }
        if (articulos.length) {
            tituloGrupo("Base de conocimiento");
            articulos.forEach(a => {
                resultados.appendChild(crearResultado("conocimiento.html?articulo=" + a.id,
                    a.titulo, nombreAreaDatos(a.area)));
            });
        }
        if (!incidencias.length && !equipos.length && !articulos.length) {
            const vacio = document.createElement("p");
            vacio.className = "app-desplegable-vacio";
            vacio.textContent = "Sin resultados para «" + campo.value.trim() + "».";
            resultados.appendChild(vacio);
        }
        resultados.hidden = false;
        campo.setAttribute("aria-expanded", "true");
    }

    campo.addEventListener("input", buscar);
    campo.addEventListener("focus", () => { if (campo.value.trim()) buscar(); });
    campo.addEventListener("keydown", e => {
        const opciones = Array.from(resultados.querySelectorAll(".app-resultado"));
        if (e.key === "ArrowDown" && opciones.length) { e.preventDefault(); opciones[0].focus(); }
        else if (e.key === "Enter" && opciones.length) { e.preventDefault(); opciones[0].click(); }
        else if (e.key === "Escape") { campo.value = ""; cerrarResultados(); }
    });
    resultados.addEventListener("keydown", e => {
        const opciones = Array.from(resultados.querySelectorAll(".app-resultado"));
        const pos = opciones.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); (opciones[pos + 1] || opciones[pos]).focus(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); (pos > 0 ? opciones[pos - 1] : campo).focus(); }
        else if (e.key === "Escape") { cerrarResultados(); campo.focus(); }
    });

    // «/» lleva al buscador (si no se está escribiendo en otro campo)
    document.addEventListener("keydown", e => {
        if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t.closest && t.closest("input, textarea, select, [contenteditable='true'], dialog[open]")) return;
        e.preventDefault();
        campo.focus();
    });

    // ---------- Notificaciones ----------
    // Se deducen del historial, los comentarios, las incidencias graves y las
    // altas y bajas; se guarda solo hasta cuándo se han leído.

    const CLAVE_AVISOS_LEIDOS = "pompom_avisos_leidos";

    function leidoHasta() {
        try {
            const datos = JSON.parse(localStorage.getItem(CLAVE_AVISOS_LEIDOS)) || {};
            return datos[usuario.id] ? new Date(datos[usuario.id]).getTime() : 0;
        } catch (e) { return 0; }
    }

    function marcarLeidos() {
        let datos = {};
        try { datos = JSON.parse(localStorage.getItem(CLAVE_AVISOS_LEIDOS)) || {}; } catch (e) { datos = {}; }
        datos[usuario.id] = new Date().toISOString();
        localStorage.setItem(CLAVE_AVISOS_LEIDOS, JSON.stringify(datos));
    }

    function eventosDelUsuario() {
        const incidencias = obtenerIncidenciasDatos();
        const porCodigo = {};
        incidencias.forEach(i => { porCodigo[i.codigo] = i; });
        const eventos = [];
        const ajeno = id => id !== usuario.id;
        const deIncidencia = (codigo, fecha, texto) => {
            const i = porCodigo[codigo];
            if (i) eventos.push({ href: urlIncidencia(codigo), codigo: codigo, fecha: fecha, texto: texto,
                detalle: codigo + " · " + i.titulo });
        };
        const otro = (href, fecha, texto, detalle) => eventos.push({ href: href, fecha: fecha, texto: texto, detalle: detalle });

        if (esSolicitante) {
            obtenerHistorial().forEach(h => {
                const i = porCodigo[h.codigo];
                if (!i || i.usuario_id !== usuario.id || !ajeno(h.actor_id)) return;
                if (h.tipo === "estado" && h.a === "Resuelta") deIncidencia(h.codigo, h.fecha, "Resuelta: confirma si está solucionado");
                else if (h.tipo === "estado") deIncidencia(h.codigo, h.fecha, "Tu incidencia ha pasado a «" + h.a + "»");
                else if (h.tipo === "asignacion" || h.tipo === "reasignacion") deIncidencia(h.codigo, h.fecha, "Un técnico se ha hecho cargo de tu incidencia");
            });
            obtenerComentarios().forEach(c => {
                const i = porCodigo[c.codigo];
                if (i && i.usuario_id === usuario.id && c.tipo === "publico" && ajeno(c.autor_id)) {
                    deIncidencia(c.codigo, c.fecha, "Soporte te ha respondido");
                }
            });
            if (hayOperativa) {
                obtenerGraves().forEach(g => {
                    const afectado = g.afectados.some(a => a.usuario_id === usuario.id) ||
                        g.incidencias.some(c => porCodigo[c] && porCodigo[c].usuario_id === usuario.id);
                    const visible = gravesParaUsuario(usuario).some(x => x.id === g.id);
                    if (visible) otro("index.html#inicio", g.fecha_inicio, "Problema en curso: " + g.titulo, g.codigo);
                    if (afectado) {
                        g.actualizaciones.slice(1).forEach(a =>
                            otro("index.html#inicio", a.fecha, "Novedades sobre «" + g.titulo + "»", a.texto));
                    }
                });
            }
        } else if (usuario.rol === "tecnico") {
            obtenerHistorial().forEach(h => {
                if ((h.tipo === "asignacion" || h.tipo === "reasignacion") && h.a === usuario.nombre_completo && ajeno(h.actor_id)) {
                    deIncidencia(h.codigo, h.fecha, "Te han asignado una incidencia");
                }
                const i = porCodigo[h.codigo];
                if (h.tipo === "reapertura" && i && i.tecnico_asignado_id === usuario.id) {
                    deIncidencia(h.codigo, h.fecha, "El solicitante dice que sigue pasando");
                }
            });
            obtenerComentarios().forEach(c => {
                const i = porCodigo[c.codigo];
                if (i && i.tecnico_asignado_id === usuario.id && ajeno(c.autor_id)) {
                    deIncidencia(c.codigo, c.fecha, "Nuevo comentario de " + nombreUsuarioPorId(c.autor_id));
                }
            });
        } else {
            obtenerHistorial().forEach(h => {
                if (!ajeno(h.actor_id)) return;
                if (h.tipo === "creacion") deIncidencia(h.codigo, h.fecha, "Nueva incidencia de " + nombreUsuarioPorId(h.actor_id));
                else if (h.tipo === "escalado") deIncidencia(h.codigo, h.fecha, "Incidencia escalada" + (h.a ? " a " + h.a : ""));
                else if (h.tipo === "devolucion") deIncidencia(h.codigo, h.fecha, "Escalado devuelto a " + h.a);
                else if (h.tipo === "reapertura") deIncidencia(h.codigo, h.fecha, "Reabierta por el solicitante");
                else if (h.tipo === "estado" && h.a === "Pendiente de asignación") deIncidencia(h.codigo, h.fecha, "Pendiente de asignar de nuevo");
            });
        }

        // Tareas de altas y bajas asignadas a esta persona
        if (esEquipoSoporte && hayOperativa) {
            tareasPendientesDe(usuario.id).forEach(r => {
                otro("personal.html?proceso=" + r.proceso.id, r.proceso.fecha_solicitud,
                    "Tarea de " + (r.proceso.tipo === "alta" ? "alta" : "baja") + ": " + r.tarea.texto,
                    r.proceso.codigo + " · " + r.proceso.persona_nombre);
            });
        }
        return eventos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 25);
    }

    const avisos = document.createElement("div");
    avisos.className = "app-avisos";
    avisos.innerHTML = '<button type="button" class="app-btn-icono" id="btn-avisos" aria-expanded="false" ' +
        'aria-controls="panel-avisos">' + icono("campana") + '<span class="app-punto" hidden></span></button>' +
        '<div class="app-desplegable app-panel-avisos" id="panel-avisos" hidden>' +
        '<div class="app-desplegable-cabecera"><strong>Notificaciones</strong>' +
        '<button type="button" class="app-btn-texto" id="avisos-leidos">Marcar como leídas</button></div>' +
        '<div class="app-lista-avisos" id="lista-avisos"></div></div>';
    acciones.insertBefore(avisos, acciones.firstChild);

    const botonAvisos = avisos.querySelector("#btn-avisos");
    const panelAvisos = avisos.querySelector("#panel-avisos");
    const listaAvisos = avisos.querySelector("#lista-avisos");
    const puntoAvisos = avisos.querySelector(".app-punto");

    function actualizarAvisos() {
        const limite = leidoHasta();
        const eventos = eventosDelUsuario();
        const nuevos = eventos.filter(e => new Date(e.fecha).getTime() > limite).length;
        puntoAvisos.hidden = nuevos === 0;
        puntoAvisos.textContent = nuevos > 9 ? "9+" : String(nuevos);
        botonAvisos.setAttribute("aria-label", nuevos ? "Notificaciones: " + nuevos + " sin leer" : "Notificaciones");

        listaAvisos.replaceChildren();
        if (!eventos.length) {
            const vacio = document.createElement("p");
            vacio.className = "app-desplegable-vacio";
            vacio.textContent = "No tienes notificaciones.";
            listaAvisos.appendChild(vacio);
            return;
        }
        eventos.forEach(ev => {
            const enlace = crearResultado(ev.href, ev.texto, ev.detalle + " · " + fechaRelativa(ev.fecha),
                ev.codigo ? e => { cerrarAvisos(); irAIncidencia(ev.codigo, e); } : () => cerrarAvisos());
            enlace.removeAttribute("role");
            if (new Date(ev.fecha).getTime() > limite) enlace.classList.add("no-leido");
            listaAvisos.appendChild(enlace);
        });
    }

    function cerrarAvisos() {
        panelAvisos.hidden = true;
        botonAvisos.setAttribute("aria-expanded", "false");
    }

    botonAvisos.addEventListener("click", () => {
        const abrir = panelAvisos.hidden;
        if (!abrir) { cerrarAvisos(); return; }
        actualizarAvisos();
        panelAvisos.hidden = false;
        botonAvisos.setAttribute("aria-expanded", "true");
        // Al abrir se dan por vistas; siguen resaltadas hasta la próxima vez
        marcarLeidos();
        puntoAvisos.hidden = true;
        botonAvisos.setAttribute("aria-label", "Notificaciones");
    });
    avisos.querySelector("#avisos-leidos").addEventListener("click", () => {
        marcarLeidos();
        actualizarAvisos();
    });

    // ---------- Usuario y cierre de sesión ----------

    const chip = document.createElement("span");
    chip.className = "app-usuario";
    const nombre = document.createElement("strong");
    nombre.textContent = usuario.nombre_completo;
    chip.append(nombre, " · " + (usuario.rol === "tecnico" && usuario.nivel_soporte
        ? usuario.nivel_soporte : NOMBRES_ROL[usuario.rol] || usuario.rol));
    const salir = document.getElementById("cerrar-sesion");
    acciones.insertBefore(chip, salir);
    if (salir) {
        salir.classList.add("app-btn-icono", "app-btn-salir");
        salir.title = "Cerrar sesión";
        salir.innerHTML = icono("salir") + '<span class="app-salir-texto">Salir</span>';
    }

    // Cerrar desplegables al pulsar fuera o con Escape
    document.addEventListener("click", e => {
        if (!buscador.contains(e.target)) cerrarResultados();
        if (!avisos.contains(e.target)) cerrarAvisos();
        if (!navMovil.contains(e.target) && !botonMenu.contains(e.target)) abrirMenuMovil(false);
    });
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (!panelAvisos.hidden) { cerrarAvisos(); botonAvisos.focus(); }
        if (!navMovil.hidden) { abrirMenuMovil(false); botonMenu.focus(); }
        if (lateral && lateral.classList.contains("abierta")) { abrirLateral(false); botonLateral.focus(); }
    });

    // ---------- Refresco y enlaces profundos ----------

    function refrescar() {
        actualizarContadores();
        actualizarAvisos();
    }
    Pompom.refrescar = refrescar;

    // Tras cualquier cambio (cerrar una ventana, guardar, volver a la pestaña...)
    document.addEventListener("close", () => setTimeout(refrescar, 0), true);
    document.addEventListener("submit", () => setTimeout(refrescar, 0), true);
    window.addEventListener("focus", refrescar);
    window.addEventListener("storage", refrescar);

    // Espera a que se hayan ejecutado todos los scripts de la página («load»)
    // y a que estén los datos; así su Pompom.abrirIncidencia y sus vistas ya existen.
    const paginaCargada = new Promise(resolver => {
        if (document.readyState === "complete") resolver();
        else window.addEventListener("load", resolver, { once: true });
    });
    Promise.all([inicializarDatosDemo(), paginaCargada]).then(() => setTimeout(() => {
        refrescar();
        const parametros = new URLSearchParams(location.search);
        const vista = parametros.get("vista");
        const codigo = parametros.get("incidencia");
        if (vista && Pompom.aplicarVista && Pompom.aplicarVista(vista)) Pompom.marcarVista(vista);
        if (codigo && Pompom.abrirIncidencia) Pompom.abrirIncidencia(codigo);
        if (vista || codigo) {
            parametros.delete("vista");
            parametros.delete("incidencia");
            const resto = parametros.toString();
            history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
        }
    }, 0));
})();
