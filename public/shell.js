// ==========================================
// ARMAZÓN DE LA APLICACIÓN
// Menú lateral, barra superior con buscador y notificaciones.
//
// Se carga en todas las páginas con sesión, DESPUÉS de datos.js y ANTES
// del script propio de cada página. Cada página puede registrar:
//   Pompom.abrirIncidencia = function (codigo) { ... }
// para que el buscador y las notificaciones abran la ficha sin recargar.
// Enlaces que entiende: pagina.html?incidencia=POM-0001 y ?vista=<filtro>
// (la vista pulsa la tarjeta de resumen con ese data-filtro).
// ==========================================

window.Pompom = window.Pompom || {};

// ---------- Iconos (SVG propios, sin recursos externos) ----------

const ICONOS = {
    inicio: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    bandeja: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5.5 5h13L21 13v6H3v-6z"/>',
    usuarios: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
    caja: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    campana: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    escudo: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/>',
    auriculares: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    alerta: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
    escalar: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    pausa: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    rayo: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grafico: '<path d="M5 20V11M11 20V5M17 20v-6M3 20h18"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
    comentario: '<path d="M4 5h16v11H9l-5 4z"/>',
    cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
    bandera: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    lista: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'
};

// Devuelve el SVG del icono (texto fijo, nunca datos del usuario)
function icono(nombre, clase) {
    return '<svg class="icono' + (clase ? " " + clase : "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ' +
        'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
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

    document.body.classList.add("app");

    // ---------- Menú lateral ----------

    // contador: función que devuelve un número (se recalcula al cambiar datos)
    function enlacesDeRol() {
        const propias = () => obtenerIncidenciasDatos().filter(i => i.usuario_id === usuario.id);
        const asignadas = () => obtenerIncidenciasDatos().filter(i => i.tecnico_asignado_id === usuario.id);
        const todas = () => obtenerIncidenciasDatos();
        const abierta = i => !ESTADOS_FINALES.includes(i.estado);

        if (esSolicitante) {
            return {
                principal: [
                    { texto: "Inicio", icono: "inicio", href: "index.html#inicio" },
                    { texto: "Nueva incidencia", icono: "mas", href: "index.html#nueva-incidencia" },
                    { texto: "Mis incidencias", icono: "bandeja", href: "index.html#mis-incidencias",
                        contador: () => propias().filter(abierta).length, titulo: "abiertas" }
                ],
                vistas: []
            };
        }

        const inventario = { texto: "Inventario", icono: "caja", href: "inventario.html" };

        if (usuario.rol === "tecnico") {
            return {
                principal: [
                    { texto: "Mis incidencias", icono: "bandeja", href: "tecnico.html",
                        contador: () => asignadas().filter(i => ESTADOS_ACTIVOS.includes(i.estado)).length, titulo: "activas" },
                    inventario
                ],
                vistas: [
                    { texto: "En proceso", icono: "rayo", href: "tecnico.html?vista=En proceso",
                        contador: () => asignadas().filter(i => i.estado === "En proceso").length },
                    { texto: "Esperando al usuario", icono: "pausa", href: "tecnico.html?vista=Pendiente del usuario",
                        contador: () => asignadas().filter(i => i.estado === "Pendiente del usuario").length },
                    { texto: "Resueltas", icono: "check", href: "tecnico.html?vista=grupo:finalizadas",
                        contador: () => asignadas().filter(i => ESTADOS_FINALES.includes(i.estado)).length }
                ]
            };
        }

        const principal = [];
        if (usuario.rol === "admin") {
            principal.push({ texto: "Administración", icono: "escudo", href: "admin.html",
                contador: () => todas().filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado)).length, titulo: "sin asignar" });
        }
        principal.push({ texto: "Panel de soporte", icono: "auriculares", href: "responsable.html",
            contador: usuario.rol === "admin" ? null
                : () => todas().filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado)).length, titulo: "sin asignar" });
        principal.push(inventario);

        return {
            principal: principal,
            vistas: [
                { texto: "Sin asignar", icono: "bandeja", href: "responsable.html?vista=cola",
                    contador: () => todas().filter(i => ESTADOS_SIN_ASIGNAR.includes(i.estado)).length },
                { texto: "Escaladas", icono: "escalar", href: "responsable.html?vista=escaladas",
                    contador: () => todas().filter(i => i.estado === "Escalada").length },
                { texto: "SLA en riesgo", icono: "reloj", href: "responsable.html?vista=riesgo", alerta: true,
                    contador: () => todas().filter(i => abierta(i) && slaCoincide(i, "riesgo")).length },
                { texto: "Prioridad alta", icono: "bandera", href: "responsable.html?vista=alta",
                    contador: () => todas().filter(i => abierta(i) && i.prioridad === "Alta").length }
            ]
        };
    }

    const enlaces = enlacesDeRol();
    const lateral = document.createElement("aside");
    lateral.className = "app-lateral";
    lateral.id = "app-lateral";
    lateral.setAttribute("aria-label", "Menú principal");

    const marca = document.createElement("a");
    marca.className = "app-marca";
    marca.href = esSolicitante ? "index.html#inicio" : paginaInicio(usuario);
    marca.innerHTML = '<img src="assets/images/logo.svg" alt="" width="32" height="32">' +
        '<span><strong>Pompom Soporte</strong><small>Centro de servicio TIC</small></span>';
    lateral.appendChild(marca);

    if (esSolicitante) {
        const nueva = document.createElement("a");
        nueva.className = "app-btn-nueva";
        nueva.href = "index.html#nueva-incidencia";
        nueva.innerHTML = icono("mas") + "<span>Nueva incidencia</span>";
        lateral.appendChild(nueva);
    }

    const elementosContador = [];

    function crearGrupo(titulo, lista) {
        if (!lista.length) return;
        const nav = document.createElement("nav");
        nav.className = "app-menu";
        nav.setAttribute("aria-label", titulo);
        const cabecera = document.createElement("p");
        cabecera.className = "app-menu-titulo";
        cabecera.textContent = titulo;
        nav.appendChild(cabecera);
        lista.forEach(enlace => {
            const a = document.createElement("a");
            a.href = enlace.href;
            a.innerHTML = icono(enlace.icono);
            const texto = document.createElement("span");
            texto.className = "app-menu-texto";
            texto.textContent = enlace.texto;
            a.appendChild(texto);
            if (enlace.contador) {
                const cuenta = document.createElement("span");
                cuenta.className = "app-contador" + (enlace.alerta ? " app-contador-alerta" : "");
                a.appendChild(cuenta);
                elementosContador.push({ el: cuenta, fn: enlace.contador, titulo: enlace.titulo || "" });
            }
            nav.appendChild(a);
        });
        lateral.appendChild(nav);
    }

    crearGrupo("Menú", enlaces.principal);
    crearGrupo("Vistas rápidas", enlaces.vistas);

    // Pie del menú: la persona conectada
    const pie = document.createElement("div");
    pie.className = "app-lateral-pie";
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = inicialesDe(usuario.nombre_completo);
    const quien = document.createElement("span");
    quien.className = "app-quien";
    const nombre = document.createElement("strong");
    nombre.textContent = usuario.nombre_completo;
    const rol = document.createElement("small");
    rol.textContent = NOMBRES_ROL[usuario.rol] || usuario.rol;
    quien.append(nombre, rol);
    pie.append(avatar, quien);
    lateral.appendChild(pie);

    document.body.insertBefore(lateral, document.body.firstChild);

    const fondo = document.createElement("div");
    fondo.className = "app-fondo-lateral";
    fondo.hidden = true;
    document.body.appendChild(fondo);

    // Enlace activo: misma página (y mismo # en el portal)
    function marcarEnlaceActivo() {
        lateral.querySelectorAll(".app-menu a").forEach(a => {
            const url = new URL(a.href, location.href);
            const pagina = (url.pathname.split("/").pop() || "index.html").toLowerCase();
            let activo = pagina === paginaActual && !url.search;
            if (activo && url.hash) activo = url.hash === (location.hash || "#inicio");
            if (activo) a.setAttribute("aria-current", "page");
            else a.removeAttribute("aria-current");
        });
    }
    marcarEnlaceActivo();
    window.addEventListener("hashchange", marcarEnlaceActivo);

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

    // ---------- Barra superior ----------

    const botonLateral = document.createElement("button");
    botonLateral.type = "button";
    botonLateral.className = "app-btn-icono app-btn-lateral";
    botonLateral.setAttribute("aria-label", "Abrir menú");
    botonLateral.setAttribute("aria-controls", "app-lateral");
    botonLateral.setAttribute("aria-expanded", "false");
    botonLateral.innerHTML = icono("menu");
    barra.insertBefore(botonLateral, barra.firstChild);

    function abrirLateral(abrir) {
        lateral.classList.toggle("abierta", abrir);
        fondo.hidden = !abrir;
        botonLateral.setAttribute("aria-expanded", String(abrir));
        botonLateral.setAttribute("aria-label", abrir ? "Cerrar menú" : "Abrir menú");
    }
    botonLateral.addEventListener("click", () => abrirLateral(!lateral.classList.contains("abierta")));
    fondo.addEventListener("click", () => abrirLateral(false));
    lateral.addEventListener("click", e => { if (e.target.closest("a")) abrirLateral(false); });

    const acciones = barra.querySelector(".app-acciones");

    // ---------- Buscador ----------

    const buscador = document.createElement("div");
    buscador.className = "app-buscador";
    buscador.setAttribute("role", "search");
    buscador.innerHTML = icono("buscar", "app-buscador-icono") +
        '<input type="search" id="buscador-global" autocomplete="off" role="combobox" ' +
        'aria-autocomplete="list" aria-expanded="false" aria-controls="resultados-busqueda">' +
        '<kbd aria-hidden="true">/</kbd>' +
        '<div class="app-desplegable app-resultados" id="resultados-busqueda" role="listbox" hidden></div>';
    barra.insertBefore(buscador, acciones);

    const campo = buscador.querySelector("input");
    const resultados = buscador.querySelector("#resultados-busqueda");
    campo.placeholder = esEquipoSoporte ? "Buscar incidencia o equipo…" : "Buscar en mis incidencias…";
    campo.setAttribute("aria-label", esEquipoSoporte
        ? "Buscar incidencias por código o título, y equipos por código"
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

    function crearResultado(href, iconoNombre, principal, secundario, alPulsar) {
        const a = document.createElement("a");
        a.href = href;
        a.className = "app-resultado";
        a.setAttribute("role", "option");
        a.innerHTML = icono(iconoNombre);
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

        if (incidencias.length) {
            const t = document.createElement("p");
            t.className = "app-desplegable-titulo";
            t.textContent = "Incidencias";
            resultados.appendChild(t);
            incidencias.forEach(i => {
                resultados.appendChild(crearResultado(urlIncidencia(i.codigo), "bandeja",
                    i.codigo + " · " + i.titulo, i.estado + " · " + fechaRelativa(i.fecha_creacion),
                    e => { cerrarResultados(); campo.value = ""; irAIncidencia(i.codigo, e); }));
            });
        }
        if (equipos.length) {
            const t = document.createElement("p");
            t.className = "app-desplegable-titulo";
            t.textContent = "Equipos";
            resultados.appendChild(t);
            equipos.forEach(e => {
                resultados.appendChild(crearResultado("inventario.html?equipo=" + encodeURIComponent(e.codigo), "monitor",
                    e.codigo + " · " + e.tipo + " " + e.marca + " " + e.modelo, e.estado + (e.sede ? " · " + e.sede : "")));
            });
        }
        if (!incidencias.length && !equipos.length) {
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
    // Se deducen del historial y los comentarios; se guarda solo hasta cuándo se han leído.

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
        const añadir = (codigo, fecha, iconoNombre, texto) => {
            const i = porCodigo[codigo];
            if (i) eventos.push({ codigo: codigo, fecha: fecha, icono: iconoNombre, texto: texto, titulo: i.titulo });
        };

        if (esSolicitante) {
            obtenerHistorial().forEach(h => {
                const i = porCodigo[h.codigo];
                if (!i || i.usuario_id !== usuario.id || !ajeno(h.actor_id)) return;
                if (h.tipo === "estado") añadir(h.codigo, h.fecha, h.a === "Resuelta" ? "check" : "rayo",
                    "Tu incidencia ha pasado a «" + h.a + "»");
                else if (h.tipo === "asignacion" || h.tipo === "reasignacion") añadir(h.codigo, h.fecha, "usuarios",
                    "Un técnico se ha hecho cargo de tu incidencia");
            });
            obtenerComentarios().forEach(c => {
                const i = porCodigo[c.codigo];
                if (i && i.usuario_id === usuario.id && c.tipo === "publico" && ajeno(c.autor_id)) {
                    añadir(c.codigo, c.fecha, "comentario", "Soporte te ha respondido");
                }
            });
        } else if (usuario.rol === "tecnico") {
            obtenerHistorial().forEach(h => {
                if ((h.tipo === "asignacion" || h.tipo === "reasignacion") && h.a === usuario.nombre_completo && ajeno(h.actor_id)) {
                    añadir(h.codigo, h.fecha, "bandeja", "Te han asignado una incidencia");
                }
            });
            obtenerComentarios().forEach(c => {
                const i = porCodigo[c.codigo];
                if (i && i.tecnico_asignado_id === usuario.id && ajeno(c.autor_id)) {
                    añadir(c.codigo, c.fecha, "comentario", "Nuevo comentario de " + nombreUsuarioPorId(c.autor_id));
                }
            });
        } else {
            obtenerHistorial().forEach(h => {
                if (!ajeno(h.actor_id)) return;
                if (h.tipo === "creacion") añadir(h.codigo, h.fecha, "mas", "Nueva incidencia de " + nombreUsuarioPorId(h.actor_id));
                else if (h.tipo === "escalado") añadir(h.codigo, h.fecha, "escalar", "Incidencia escalada" + (h.a ? " a " + h.a : ""));
                else if (h.tipo === "estado" && h.a === "Pendiente de asignación") añadir(h.codigo, h.fecha, "alerta", "Pendiente de asignar de nuevo");
            });
        }
        return eventos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 20);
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
        botonAvisos.setAttribute("aria-label", nuevos
            ? "Notificaciones: " + nuevos + " sin leer" : "Notificaciones");

        listaAvisos.replaceChildren();
        if (!eventos.length) {
            const vacio = document.createElement("p");
            vacio.className = "app-desplegable-vacio";
            vacio.textContent = "No tienes notificaciones.";
            listaAvisos.appendChild(vacio);
            return;
        }
        eventos.forEach(ev => {
            const enlace = crearResultado(urlIncidencia(ev.codigo), ev.icono, ev.texto,
                ev.codigo + " · " + ev.titulo + " · " + fechaRelativa(ev.fecha),
                e => { cerrarAvisos(); irAIncidencia(ev.codigo, e); });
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

    const chip = document.createElement("div");
    chip.className = "app-usuario";
    const avatarChip = avatar.cloneNode(true);
    const textosChip = quien.cloneNode(true);
    chip.append(avatarChip, textosChip);
    const salir = document.getElementById("cerrar-sesion");
    acciones.insertBefore(chip, salir);
    if (salir) {
        salir.classList.add("app-btn-icono", "app-btn-salir");
        salir.setAttribute("aria-label", "Cerrar sesión");
        salir.title = "Cerrar sesión";
        salir.innerHTML = icono("salir") + '<span class="app-salir-texto">Salir</span>';
    }

    // Cerrar desplegables al pulsar fuera o con Escape
    document.addEventListener("click", e => {
        if (!buscador.contains(e.target)) cerrarResultados();
        if (!avisos.contains(e.target)) cerrarAvisos();
    });
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (!panelAvisos.hidden) { cerrarAvisos(); botonAvisos.focus(); }
        if (lateral.classList.contains("abierta")) { abrirLateral(false); botonLateral.focus(); }
    });

    // ---------- Refresco y enlaces profundos ----------

    function refrescar() {
        actualizarContadores();
        actualizarAvisos();
    }

    // Tras cualquier cambio (cerrar una ficha, guardar, volver a la pestaña...)
    document.addEventListener("close", () => setTimeout(refrescar, 0), true);
    document.addEventListener("submit", () => setTimeout(refrescar, 0), true);
    window.addEventListener("focus", refrescar);
    window.addEventListener("storage", refrescar);

    // Vistas rápidas dentro de la misma página: pulsan la tarjeta sin recargar
    lateral.addEventListener("click", e => {
        const a = e.target.closest("a");
        if (!a) return;
        const url = new URL(a.href, location.href);
        const pagina = (url.pathname.split("/").pop() || "index.html").toLowerCase();
        const vista = url.searchParams.get("vista");
        if (vista && pagina === paginaActual && aplicarVista(vista)) e.preventDefault();
    });

    function aplicarVista(vista) {
        const tarjeta = Array.from(document.querySelectorAll("#resumen-tarjetas [data-filtro]"))
            .find(b => b.dataset.filtro === vista);
        if (!tarjeta) return false;
        tarjeta.click();
        return true;
    }

    // Espera a que se hayan ejecutado todos los scripts de la página («load»)
    // y a que estén los datos; así su Pompom.abrirIncidencia y sus tarjetas ya existen.
    const paginaCargada = new Promise(resolver => {
        if (document.readyState === "complete") resolver();
        else window.addEventListener("load", resolver, { once: true });
    });
    Promise.all([inicializarDatosDemo(), paginaCargada]).then(() => setTimeout(() => {
        refrescar();
        const parametros = new URLSearchParams(location.search);
        const vista = parametros.get("vista");
        const codigo = parametros.get("incidencia");
        if (vista) aplicarVista(vista);
        if (codigo && Pompom.abrirIncidencia) Pompom.abrirIncidencia(codigo);
        if (vista || codigo) {
            parametros.delete("vista");
            parametros.delete("incidencia");
            const resto = parametros.toString();
            history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
        }
    }, 0));
})();
