// ==========================================
// INVENTARIO DE EQUIPOS (panel de administración)
// Requiere usuarios.js, datos.js, equipo-ui.js y admin.js cargados antes.
// ==========================================

const modalEquipo = document.getElementById("modal-inventario");
const formularioEquipo = document.getElementById("form-equipo");
const filtroTipoEquipo = document.getElementById("filtro-tipo-equipo");
const filtroEstadoEquipo = document.getElementById("filtro-estado-equipo");
const buscadorEquipo = document.getElementById("buscar-equipo");

// Equipos que muestra la tabla con los filtros actuales (para exportar)
let equiposVisibles = [];

const CLASES_ESTADO_EQUIPO = {
    "En uso": "equipo-en-uso",
    "En almacén": "equipo-en-almacen",
    "En reparación": "equipo-en-reparacion",
    "Retirado": "equipo-retirado"
};

function crearOpcion(valor, texto) {
    const opcion = document.createElement("option");
    opcion.value = valor;
    opcion.textContent = texto;
    return opcion;
}

function etiquetaEstadoEquipo(estado) {
    const etiqueta = document.createElement("span");
    etiqueta.className = "estado-equipo " + (CLASES_ESTADO_EQUIPO[estado] || "");
    etiqueta.textContent = estado;
    return etiqueta;
}

// ---------- Tabla ----------

function mostrarEquipos() {
    const texto = buscadorEquipo.value.trim().toLowerCase();
    const tipo = filtroTipoEquipo.value;
    const estado = filtroEstadoEquipo.value;
    const tabla = document.getElementById("tabla-equipos");
    const incidencias = obtenerIncidenciasDatos();

    const lista = obtenerEquipos()
        .filter(e => tipo === "Todos" || e.tipo === tipo)
        .filter(e => estado === "Todos" ||
            (estado === "Activos" ? e.estado !== "Retirado" : e.estado === estado))
        .filter(e => !texto || [
            e.codigo, e.marca, e.modelo, e.numero_serie, e.direccion_ip, e.sede,
            e.usuario_id ? nombreUsuarioPorId(e.usuario_id) : ""
        ].some(valor => String(valor || "").toLowerCase().includes(texto)))
        .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));

    tabla.replaceChildren();
    equiposVisibles = lista;

    lista.forEach(equipo => {
        const fila = document.createElement("tr");

        const relacionadas = incidencias.filter(i =>
            normalizarCodigoEquipo(i.equipo_codigo) === equipo.codigo);
        const abiertas = relacionadas.filter(i => !ESTADOS_FINALES.includes(i.estado)).length;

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

        const celdaIncidencias = crearCelda(relacionadas.length
            ? relacionadas.length + (abiertas ? " (" + abiertas + " abierta" + (abiertas > 1 ? "s" : "") + ")" : "")
            : "Ninguna");

        const celdaAcciones = document.createElement("td");
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "btn-ver-detalle";
        boton.dataset.equipo = equipo.codigo;
        boton.textContent = "Ver / editar";
        boton.setAttribute("aria-label", "Ver o editar el equipo " + equipo.codigo);
        celdaAcciones.appendChild(boton);

        fila.append(
            crearCelda(equipo.codigo),
            crearCelda(equipo.tipo),
            celdaModelo,
            crearCelda(equipo.usuario_id ? nombreUsuarioPorId(equipo.usuario_id) : "Sin asignar"),
            crearCelda(equipo.sede),
            celdaEstado,
            celdaIncidencias,
            celdaAcciones
        );
        tabla.appendChild(fila);
    });

    document.getElementById("mensaje-sin-equipos").style.display = lista.length ? "none" : "block";
    actualizarListaEquipos();
}

// Sugerencias de códigos en el campo «equipo» del formulario de usuario
function actualizarListaEquipos() {
    const lista = document.getElementById("lista-equipos");
    lista.replaceChildren();
    obtenerEquipos()
        .filter(e => e.estado !== "Retirado")
        .forEach(e => lista.appendChild(crearOpcion(e.codigo, e.tipo + " " + e.marca + " " + e.modelo)));
}

// ---------- Modal ----------

function mostrarMensajeEquipo(texto) {
    document.getElementById("mensaje-equipo").textContent = texto;
}

function rellenarSelectores() {
    const tipo = document.getElementById("equipo-tipo");
    tipo.replaceChildren(crearOpcion("", "Selecciona un tipo"));
    TIPOS_EQUIPO.forEach(t => tipo.appendChild(crearOpcion(t, t)));

    const estado = document.getElementById("equipo-estado");
    estado.replaceChildren();
    ESTADOS_EQUIPO.forEach(e => estado.appendChild(crearOpcion(e, e)));

    // Todos los usuarios; las cuentas desactivadas se indican para no asignarles equipos nuevos
    const usuario = document.getElementById("equipo-usuario");
    usuario.replaceChildren(crearOpcion("", "Sin asignar"));
    obtenerUsuarios()
        .slice()
        .sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo, "es"))
        .forEach(u => {
            const texto = u.nombre_completo + (u.activo ? "" : " (cuenta desactivada)");
            usuario.appendChild(crearOpcion(String(u.id), texto));
        });
}

const CAMPOS_EQUIPO = {
    codigo: "equipo-codigo",
    tipo: "equipo-tipo",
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
        '<span class="meta">' + escaparHTML(formatearFechaHora(i.fecha_creacion) + " · " + nombreSolicitante(i)) +
        "</span></li>"
    ).join("") + "</ol>";
}

// codigo = null para crear uno nuevo
function abrirModalEquipo(codigo) {
    formularioEquipo.reset();
    mostrarMensajeEquipo("");
    rellenarSelectores();

    const campoCodigo = document.getElementById(CAMPOS_EQUIPO.codigo);
    const historial = document.getElementById("equipo-historial-seccion");

    if (codigo === null) {
        modalEquipo.dataset.codigo = "";
        document.getElementById("modal-equipo-titulo").textContent = "Nuevo equipo";
        document.getElementById(CAMPOS_EQUIPO.estado).value = "En almacén";
        campoCodigo.readOnly = false;
        historial.hidden = true;
    } else {
        const equipo = buscarEquipo(codigo);
        if (!equipo) return;
        modalEquipo.dataset.codigo = equipo.codigo;
        document.getElementById("modal-equipo-titulo").textContent = "Equipo " + equipo.codigo;
        Object.keys(CAMPOS_EQUIPO).forEach(clave => {
            const valor = equipo[clave];
            document.getElementById(CAMPOS_EQUIPO[clave]).value =
                valor === null || valor === undefined ? "" : String(valor);
        });
        // El código enlaza con las incidencias: no se edita
        campoCodigo.readOnly = true;
        historial.hidden = false;
        pintarHistorialEquipo(equipo.codigo);
    }

    modalEquipo.showModal();
}

formularioEquipo.addEventListener("submit", function (event) {
    event.preventDefault();

    const datos = {};
    Object.keys(CAMPOS_EQUIPO).forEach(clave => {
        datos[clave] = document.getElementById(CAMPOS_EQUIPO[clave]).value;
    });
    datos.usuario_id = datos.usuario_id === "" ? null : Number(datos.usuario_id);

    const resultado = guardarEquipo(datos, modalEquipo.dataset.codigo || null);
    if (!resultado.ok) {
        mostrarMensajeEquipo(resultado.error);
        return;
    }

    modalEquipo.close();
    mostrarEquipos();
});

// ---------- Eventos ----------

document.getElementById("nuevo-equipo").addEventListener("click", () => abrirModalEquipo(null));
document.getElementById("cerrar-modal-equipo").addEventListener("click", () => modalEquipo.close());
modalEquipo.addEventListener("click", function (event) {
    if (event.target === modalEquipo) modalEquipo.close();
});

document.getElementById("tabla-equipos").addEventListener("click", function (event) {
    const boton = event.target.closest("button[data-equipo]");
    if (boton) abrirModalEquipo(boton.dataset.equipo);
});

document.getElementById("exportar-equipos").addEventListener("click", function () {
    const incidencias = obtenerIncidenciasDatos();
    descargarCSV("inventario",
        ["Código", "Tipo", "Marca", "Modelo", "N.º de serie", "Sistema operativo", "Procesador",
            "RAM (GB)", "Almacenamiento", "IP", "Asignado a", "Sede", "Estado",
            "Fecha de adquisición", "Incidencias", "Notas"],
        equiposVisibles.map(e => [
            e.codigo, e.tipo, e.marca, e.modelo, e.numero_serie, e.sistema_operativo, e.procesador,
            e.ram_gb === null ? "" : e.ram_gb, e.almacenamiento, e.direccion_ip,
            e.usuario_id ? nombreUsuarioPorId(e.usuario_id) : "", e.sede, e.estado,
            e.fecha_adquisicion,
            incidencias.filter(i => normalizarCodigoEquipo(i.equipo_codigo) === e.codigo).length,
            e.notas
        ]));
});

buscadorEquipo.addEventListener("input", mostrarEquipos);
filtroTipoEquipo.addEventListener("change", mostrarEquipos);
filtroEstadoEquipo.addEventListener("change", mostrarEquipos);

// Opciones de los filtros
TIPOS_EQUIPO.forEach(t => filtroTipoEquipo.appendChild(crearOpcion(t, t)));
ESTADOS_EQUIPO.forEach(e => filtroEstadoEquipo.appendChild(crearOpcion(e, e)));

inicializarDatosDemo().then(mostrarEquipos);
