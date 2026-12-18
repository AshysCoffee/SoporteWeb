// ==========================================
// INVENTARIO DE EQUIPOS (inventario.html)
// Lo usan administración, la responsable y los técnicos.
// Todos pueden dar de alta y actualizar equipos; solo administración y la
// responsable pueden retirarlos o modificar uno retirado (datos.js lo comprueba).
// Requiere usuarios.js, datos.js y equipo-ui.js cargados antes.
//
// Enlaces directos: inventario.html?equipo=PC-014 abre la ficha del equipo;
// inventario.html?nuevo=1 abre el formulario de alta.
// ==========================================

const usuarioInventario = obtenerUsuarioSesion();
const puedeRetirar = ROLES_RETIRAR_EQUIPO.includes(usuarioInventario.rol);

const modalEquipo = document.getElementById("modal-inventario");
const formularioEquipo = document.getElementById("form-equipo");
const tarjetasEquipos = document.getElementById("resumen-equipos");

const filtros = {
    texto: document.getElementById("buscar-equipo"),
    tipo: document.getElementById("filtro-tipo-equipo"),
    estado: document.getElementById("filtro-estado-equipo"),
    propiedad: document.getElementById("filtro-propiedad-equipo"),
    sede: document.getElementById("filtro-sede-equipo"),
    asignacion: document.getElementById("filtro-asignacion-equipo"),
    incidencias: document.getElementById("filtro-incidencias-equipo")
};

// Equipos que muestra la tabla con los filtros actuales (para exportar)
let equiposVisibles = [];

const CLASES_ESTADO_EQUIPO = {
    "En uso": "equipo-en-uso",
    "En almacén": "equipo-en-almacen",
    "En reparación": "equipo-en-reparacion",
    "Retirado": "equipo-retirado"
};

function crearOpcion(valor, texto) {
    return new Option(texto, valor);
}

function crearCelda(texto) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    return celda;
}

function etiquetaEstadoEquipo(estado) {
    const etiqueta = document.createElement("span");
    etiqueta.className = "estado-equipo " + (CLASES_ESTADO_EQUIPO[estado] || "");
    etiqueta.textContent = estado;
    return etiqueta;
}

function nombreAsignado(equipo) {
    return equipo.usuario_id ? nombreUsuarioPorId(equipo.usuario_id) : "Sin asignar";
}

// Incidencias por código de equipo: { total, abiertas }
function contarIncidenciasPorEquipo() {
    const cuenta = {};
    obtenerIncidenciasDatos().forEach(i => {
        const codigo = normalizarCodigoEquipo(i.equipo_codigo);
        if (!codigo) return;
        cuenta[codigo] = cuenta[codigo] || { total: 0, abiertas: 0 };
        cuenta[codigo].total++;
        if (!ESTADOS_FINALES.includes(i.estado)) cuenta[codigo].abiertas++;
    });
    return cuenta;
}

// ---------- Tarjetas de resumen ----------

function actualizarResumenEquipos(equipos, cuenta) {
    const porEstado = estado => equipos.filter(e => e.estado === estado).length;
    document.getElementById("kpi-servicio").textContent =
        equipos.filter(e => e.estado !== "Retirado").length;
    document.getElementById("kpi-en-uso").textContent = porEstado("En uso");
    document.getElementById("kpi-almacen").textContent = porEstado("En almacén");
    document.getElementById("kpi-reparacion").textContent = porEstado("En reparación");
    document.getElementById("kpi-retirados").textContent = porEstado("Retirado");
    document.getElementById("kpi-abiertas").textContent =
        equipos.filter(e => cuenta[e.codigo] && cuenta[e.codigo].abiertas).length;
}

// Qué tarjeta corresponde a los filtros actuales (null si ninguna)
function tarjetaDeFiltros() {
    const restoPorDefecto = !filtros.texto.value.trim() && filtros.tipo.value === "Todos" &&
        filtros.propiedad.value === "Todas" && filtros.sede.value === "" &&
        filtros.asignacion.value === "Todos";
    if (!restoPorDefecto) return null;
    if (filtros.incidencias.value === "abiertas") {
        return filtros.estado.value === "Todos" ? "abiertas" : null;
    }
    if (filtros.estado.value === "Activos") return "servicio";
    return ESTADOS_EQUIPO.includes(filtros.estado.value) ? filtros.estado.value : null;
}

// Cada tarjeta muestra en la tabla exactamente los equipos que cuenta
function aplicarTarjeta(filtro) {
    filtros.texto.value = "";
    filtros.tipo.value = "Todos";
    filtros.propiedad.value = "Todas";
    filtros.sede.value = "";
    filtros.asignacion.value = "Todos";
    filtros.incidencias.value = filtro === "abiertas" ? "abiertas" : "Todos";
    filtros.estado.value = filtro === "abiertas" ? "Todos" : filtro === "servicio" ? "Activos" : filtro;
    mostrarEquipos();
    desplazarHasta(document.getElementById("seccion-inventario"));
}

// ---------- Tabla ----------

function mostrarEquipos() {
    const texto = filtros.texto.value.trim().toLowerCase();
    const tipo = filtros.tipo.value;
    const estado = filtros.estado.value;
    const propiedad = filtros.propiedad.value;
    const sede = filtros.sede.value;
    const asignacion = filtros.asignacion.value;
    const soloAbiertas = filtros.incidencias.value === "abiertas";

    const todos = obtenerEquipos();
    const cuenta = contarIncidenciasPorEquipo();
    actualizarResumenEquipos(todos, cuenta);
    marcarTarjetaActiva(tarjetasEquipos, tarjetaDeFiltros());

    const lista = todos
        .filter(e => tipo === "Todos" || e.tipo === tipo)
        .filter(e => estado === "Todos" ||
            (estado === "Activos" ? e.estado !== "Retirado" : e.estado === estado))
        .filter(e => propiedad === "Todas" || (e.propiedad || "Empresa") === propiedad)
        .filter(e => !sede || e.sede === sede)
        .filter(e => asignacion === "Todos" ||
            (asignacion === "asignados" ? !!e.usuario_id : !e.usuario_id))
        .filter(e => !soloAbiertas || (cuenta[e.codigo] && cuenta[e.codigo].abiertas))
        .filter(e => !texto || [
            e.codigo, e.marca, e.modelo, e.numero_serie, e.direccion_ip, e.sede,
            e.usuario_id ? nombreUsuarioPorId(e.usuario_id) : ""
        ].some(valor => String(valor || "").toLowerCase().includes(texto)))
        .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));

    const tabla = document.getElementById("tabla-equipos");
    tabla.replaceChildren();
    equiposVisibles = lista;

    lista.forEach(equipo => {
        const fila = document.createElement("tr");
        const datos = cuenta[equipo.codigo] || { total: 0, abiertas: 0 };

        const celdaModelo = document.createElement("td");
        celdaModelo.textContent = equipo.marca + " " + equipo.modelo;
        if (equipo.sistema_operativo) {
            const detalle = document.createElement("span");
            detalle.className = "equipo-modelo-detalle";
            detalle.textContent = equipo.sistema_operativo;
            celdaModelo.appendChild(detalle);
        }

        const celdaEstado = document.createElement("td");
        celdaEstado.appendChild(etiquetaEstadoEquipo(equipo.estado));

        const celdaIncidencias = crearCelda(datos.total
            ? datos.total + (datos.abiertas
                ? " (" + datos.abiertas + " abierta" + (datos.abiertas > 1 ? "s" : "") + ")"
                : "")
            : "Ninguna");

        const celdaAcciones = document.createElement("td");
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "btn-ver-detalle";
        boton.dataset.equipo = equipo.codigo;
        const soloLectura = equipo.estado === "Retirado" && !puedeRetirar;
        boton.textContent = soloLectura ? "Ver ficha" : "Ver / editar";
        boton.setAttribute("aria-label", boton.textContent + " del equipo " + equipo.codigo);
        celdaAcciones.appendChild(boton);

        fila.append(
            crearCelda(equipo.codigo),
            crearCelda(equipo.tipo),
            celdaModelo,
            crearCelda(equipo.propiedad || "Empresa"),
            crearCelda(nombreAsignado(equipo)),
            crearCelda(equipo.sede || "—"),
            celdaEstado,
            celdaIncidencias,
            celdaAcciones
        );
        tabla.appendChild(fila);
    });

    document.getElementById("mensaje-sin-equipos").style.display = lista.length ? "none" : "block";
}

// ---------- Ficha (modal) ----------

function mostrarMensajeEquipo(texto) {
    document.getElementById("mensaje-equipo").textContent = texto;
}

function rellenarSelectores(equipo) {
    const tipo = document.getElementById("equipo-tipo");
    tipo.replaceChildren(crearOpcion("", "Selecciona un tipo"));
    TIPOS_EQUIPO.forEach(t => tipo.appendChild(crearOpcion(t, t)));

    const propiedad = document.getElementById("equipo-propiedad");
    propiedad.replaceChildren();
    PROPIEDADES_EQUIPO.forEach(p => propiedad.appendChild(crearOpcion(p, p)));

    // Los técnicos no pueden retirar: la opción se ve pero no se puede elegir
    const estado = document.getElementById("equipo-estado");
    estado.replaceChildren();
    ESTADOS_EQUIPO.forEach(e => {
        const bloqueada = e === "Retirado" && !puedeRetirar;
        const opcion = crearOpcion(e, bloqueada ? "Retirado (solo administración o responsable)" : e);
        opcion.disabled = bloqueada && !(equipo && equipo.estado === "Retirado");
        estado.appendChild(opcion);
    });

    rellenarSelectorSedes(document.getElementById("equipo-sede"), "Sin sede", equipo ? equipo.sede : "");

    // Las cuentas desactivadas se indican para no asignarles equipos nuevos
    const usuario = document.getElementById("equipo-usuario");
    usuario.replaceChildren(crearOpcion("", "Sin asignar"));
    obtenerUsuarios()
        .slice()
        .sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo, "es"))
        .forEach(u => {
            const texto = u.nombre_completo +
                (u.rol === "cliente" ? " · cliente (" + u.empresa + ")" : "") +
                (u.activo ? "" : " (cuenta desactivada)");
            usuario.appendChild(crearOpcion(String(u.id), texto));
        });
}

const CAMPOS_EQUIPO = {
    codigo: "equipo-codigo",
    tipo: "equipo-tipo",
    propiedad: "equipo-propiedad",
    marca: "equipo-marca",
    modelo: "equipo-modelo",
    numero_serie: "equipo-serie",
    estado: "equipo-estado",
    sistema_operativo: "equipo-so",
    procesador: "equipo-procesador",
    ram_gb: "equipo-ram",
    almacenamiento: "equipo-almacenamiento",
    direccion_ip: "equipo-ip",
    fecha_adquisicion: "equipo-adquisicion",
    usuario_id: "equipo-usuario",
    sede: "equipo-sede",
    notas: "equipo-notas"
};

function pintarHistorialEquipo(codigo) {
    const contenedor = document.getElementById("equipo-historial");
    const lista = incidenciasDeEquipo(codigo);
    if (!lista.length) {
        contenedor.innerHTML = '<p class="texto-suave">Este equipo no tiene incidencias registradas.</p>';
        return;
    }
    // badgeEstado y escaparHTML escapan todo el texto
    contenedor.innerHTML = '<ol class="linea-tiempo">' + lista.map(i =>
        "<li>" + escaparHTML(i.codigo + " · " + i.titulo) + " " + badgeEstado(i.estado) +
        '<span class="meta">' + escaparHTML(formatearFechaHora(i.fecha_creacion) + " · " +
            nombreSolicitanteDatos(i) + " · Prioridad " + i.prioridad) +
        "</span></li>"
    ).join("") + "</ol>";
}

function avisoPermiso(texto) {
    const aviso = document.getElementById("aviso-permiso-equipo");
    aviso.textContent = texto;
    aviso.hidden = !texto;
}

// codigo = null para dar de alta uno nuevo. Devuelve false si el equipo no existe
function abrirModalEquipo(codigo) {
    const equipo = codigo === null ? null : buscarEquipo(codigo);
    if (codigo !== null && !equipo) return false;

    formularioEquipo.reset();
    mostrarMensajeEquipo("");
    rellenarSelectores(equipo);

    const campoCodigo = document.getElementById(CAMPOS_EQUIPO.codigo);
    const historial = document.getElementById("equipo-historial-seccion");
    const soloLectura = !!equipo && equipo.estado === "Retirado" && !puedeRetirar;

    if (!equipo) {
        modalEquipo.dataset.codigo = "";
        document.getElementById("modal-equipo-titulo").textContent = "Nuevo equipo";
        document.getElementById(CAMPOS_EQUIPO.estado).value = "En almacén";
        document.getElementById(CAMPOS_EQUIPO.propiedad).value = "Empresa";
        campoCodigo.readOnly = false;
        historial.hidden = true;
    } else {
        modalEquipo.dataset.codigo = equipo.codigo;
        document.getElementById("modal-equipo-titulo").textContent = "Equipo " + equipo.codigo;
        Object.keys(CAMPOS_EQUIPO).forEach(clave => {
            const valor = clave === "propiedad" ? equipo.propiedad || "Empresa" : equipo[clave];
            document.getElementById(CAMPOS_EQUIPO[clave]).value =
                valor === null || valor === undefined ? "" : String(valor);
        });
        // El código enlaza con las incidencias: no se edita
        campoCodigo.readOnly = true;
        historial.hidden = false;
        pintarHistorialEquipo(equipo.codigo);
    }

    document.getElementById("campos-equipo").disabled = soloLectura;
    document.getElementById("guardar-equipo").hidden = soloLectura;
    avisoPermiso(soloLectura
        ? "Este equipo está retirado. Solo administración o la responsable pueden modificarlo."
        : !puedeRetirar
            ? "Puedes dar de alta y actualizar equipos. Para retirar uno, avisa a la responsable de soporte."
            : "");

    modalEquipo.showModal();
    return true;
}

formularioEquipo.addEventListener("submit", function (event) {
    event.preventDefault();

    const datos = {};
    Object.keys(CAMPOS_EQUIPO).forEach(clave => {
        datos[clave] = document.getElementById(CAMPOS_EQUIPO[clave]).value;
    });
    datos.usuario_id = datos.usuario_id === "" ? null : Number(datos.usuario_id);

    const resultado = guardarEquipo(datos, modalEquipo.dataset.codigo || null, usuarioInventario);
    if (!resultado.ok) {
        mostrarMensajeEquipo(resultado.error);
        return;
    }

    modalEquipo.close();
    mostrarEquipos();
});

// ---------- Eventos ----------

document.getElementById("nuevo-equipo").addEventListener("click", () => abrirModalEquipo(null));
activarCierreModal(modalEquipo, document.getElementById("cerrar-modal-equipo"));

document.getElementById("tabla-equipos").addEventListener("click", function (event) {
    const boton = event.target.closest("button[data-equipo]");
    if (boton) abrirModalEquipo(boton.dataset.equipo);
});

document.getElementById("exportar-equipos").addEventListener("click", function () {
    const cuenta = contarIncidenciasPorEquipo();
    descargarCSV("inventario",
        ["Código", "Tipo", "Propiedad", "Marca", "Modelo", "N.º de serie", "Sistema operativo",
            "Procesador", "RAM (GB)", "Almacenamiento", "IP", "Asignado a", "Sede", "Estado",
            "Fecha de adquisición", "Incidencias", "Incidencias abiertas", "Notas"],
        equiposVisibles.map(e => [
            e.codigo, e.tipo, e.propiedad || "Empresa", e.marca, e.modelo, e.numero_serie,
            e.sistema_operativo, e.procesador, e.ram_gb === null ? "" : e.ram_gb,
            e.almacenamiento, e.direccion_ip, e.usuario_id ? nombreUsuarioPorId(e.usuario_id) : "",
            e.sede, e.estado, e.fecha_adquisicion,
            (cuenta[e.codigo] || {}).total || 0, (cuenta[e.codigo] || {}).abiertas || 0, e.notas
        ]));
});

filtros.texto.addEventListener("input", mostrarEquipos);
[filtros.tipo, filtros.estado, filtros.propiedad, filtros.sede, filtros.asignacion, filtros.incidencias]
    .forEach(select => select.addEventListener("change", mostrarEquipos));

activarTarjetasFiltro(tarjetasEquipos, aplicarTarjeta);
activarCierreSesionEquipo();

// ---------- Inicio ----------

// Enlace de vuelta al panel de cada rol
document.getElementById("enlace-panel").href = paginaInicio(usuarioInventario);

if (!puedeRetirar) {
    document.getElementById("intro-inventario").textContent =
        "Consulta los equipos, da de alta los que falten y actualiza sus datos. " +
        "Para retirar un equipo, avisa a la responsable de soporte.";
}

// Opciones de los filtros
TIPOS_EQUIPO.forEach(t => filtros.tipo.appendChild(crearOpcion(t, t)));
ESTADOS_EQUIPO.forEach(e => filtros.estado.appendChild(crearOpcion(e, e)));
PROPIEDADES_EQUIPO.forEach(p => filtros.propiedad.appendChild(crearOpcion(p, p)));

inicializarDatosDemo().then(function () {
    rellenarSelectorSedes(filtros.sede, "Todas las sedes", "", true);
    mostrarEquipos();

    // Enlaces directos desde otras pantallas
    const parametros = new URLSearchParams(window.location.search);
    if (parametros.get("equipo")) {
        if (!abrirModalEquipo(parametros.get("equipo"))) {
            filtros.texto.value = parametros.get("equipo");
            mostrarEquipos();
        }
    } else if (parametros.get("nuevo") === "1") {
        abrirModalEquipo(null);
    }
});
