// Orden inicial: códigos de mayor a menor
let ordenCodigo = "desc";


// ==========================================
// ALMACENAMIENTO TEMPORAL
// ==========================================

const CLAVE_ALMACENAMIENTO = "pompom_incidencias";

function obtenerIncidencias() {
    try {
        const datos = localStorage.getItem(CLAVE_ALMACENAMIENTO);
        return datos ? JSON.parse(datos) : [];
    } catch (error) {
        console.error("Datos corruptos en localStorage:", error);
        return [];
    }
}

const NOMBRES_AREAS = {
    hardware: "Hardware y equipamiento",
    software: "Software y aplicaciones",
    redes: "Redes y conectividad",
    cuentas: "Cuentas y permisos",
    proveedores: "Avisos de proveedores"
};

function nombreArea(clave) {
    return NOMBRES_AREAS[clave] || clave;
}

function guardarIncidencias(incidencias) {
    localStorage.setItem(
        CLAVE_ALMACENAMIENTO,
        JSON.stringify(incidencias)
    );
}


// ==========================================
// ACTUALIZAR RESUMEN
// ==========================================

function actualizarResumen(incidencias) {

    document.getElementById("total-incidencias").textContent =
        incidencias.length;

    document.getElementById("total-pendientes").textContent =
        incidencias.filter(item => item.estado === "Pendiente").length;

    document.getElementById("total-proceso").textContent =
        incidencias.filter(item => item.estado === "En proceso").length;

    document.getElementById("total-resueltas").textContent =
        incidencias.filter(item => item.estado === "Resuelta").length;
}


// ==========================================
// MOSTRAR INCIDENCIAS Y APLICAR FILTROS
// ==========================================

function mostrarIncidencias() {

    const incidencias = obtenerIncidencias();

    const tabla = document.getElementById("tabla-incidencias");
    const mensaje = document.getElementById("mensaje-sin-incidencias");

    const textoBusqueda = document
        .getElementById("buscar-incidencia")
        .value
        .trim()
        .toLowerCase();

    const estadoSeleccionado = document
        .getElementById("filtro-estado")
        .value;

    
const areaSeleccionada = document
    .getElementById("filtro-area")
    .value;

// Actualizar las opciones del filtro de área
const filtroArea = document.getElementById("filtro-area");

const areaActual = filtroArea.value;

const areasDisponibles = [
    ...new Set(incidencias.map(item => item.area))
].sort();

filtroArea.replaceChildren();

const opcionTodas = document.createElement("option");
opcionTodas.value = "Todas";
opcionTodas.textContent = "Todas las áreas";
filtroArea.appendChild(opcionTodas);

areasDisponibles.forEach(area => {
    const opcion = document.createElement("option");
    opcion.value = area;
    opcion.textContent = nombreArea(area);
    filtroArea.appendChild(opcion);
});

filtroArea.value = areasDisponibles.includes(areaActual)
    ? areaActual
    : "Todas";


    tabla.replaceChildren();

    // Actualizar siempre los contadores generales
    actualizarResumen(incidencias);

    // Aplicar filtros
    
const incidenciasFiltradas = incidencias
    .filter(incidencia => {

        const coincideEstado =
            estadoSeleccionado === "Todas" ||
            incidencia.estado === estadoSeleccionado;

        const coincideArea =
            areaSeleccionada === "Todas" ||
            incidencia.area === areaSeleccionada;

        const coincideBusqueda =
            incidencia.codigo.toLowerCase().includes(textoBusqueda) ||
            incidencia.titulo.toLowerCase().includes(textoBusqueda) ||
            incidencia.remitente.toLowerCase().includes(textoBusqueda);

        return coincideEstado && coincideArea && coincideBusqueda;
    })
    .sort((a, b) => {

        const numeroA = parseInt(a.codigo.replace("POM-", ""), 10);
        const numeroB = parseInt(b.codigo.replace("POM-", ""), 10);

        return ordenCodigo === "asc"
            ? numeroA - numeroB
            : numeroB - numeroA;
    });


    // Comprobar si existen resultados
    if (incidenciasFiltradas.length === 0) {

        mensaje.style.display = "block";

        mensaje.textContent = incidencias.length === 0
            ? "Todavía no hay solicitudes registradas."
            : "No se han encontrado solicitudes con esos filtros.";

        return;
    }

    mensaje.style.display = "none";

    // Crear las filas de la tabla
    incidenciasFiltradas.forEach(incidencia => {

        const fila = document.createElement("tr");

        const codigo = document.createElement("td");
        codigo.textContent = incidencia.codigo;

        const titulo = document.createElement("td");
        titulo.textContent = incidencia.titulo;

        const area = document.createElement("td");
        area.textContent = nombreArea(incidencia.area);

        const prioridad = document.createElement("td");
        prioridad.textContent = incidencia.prioridad;

        // Selector de estado
        const celdaEstado = document.createElement("td");

        const selectorEstado = document.createElement("select");

        selectorEstado.className = "selector-estado";
        selectorEstado.dataset.codigo = incidencia.codigo;

        // Colores según el estado
        const clasesEstado = {
            "Pendiente": "estado-pendiente",
            "En proceso": "estado-proceso",
            "Resuelta": "estado-resuelta"
        };

        if (clasesEstado[incidencia.estado]) {
            selectorEstado.classList.add(
                clasesEstado[incidencia.estado]
            );
        }

        const estados = [
            "Pendiente",
            "En proceso",
            "Resuelta"
        ];

        estados.forEach(estado => {

            const opcion = document.createElement("option");

            opcion.value = estado;
            opcion.textContent = estado;

            if (incidencia.estado === estado) {
                opcion.selected = true;
            }

            selectorEstado.appendChild(opcion);

        });

        celdaEstado.appendChild(selectorEstado);

        const remitente = document.createElement("td");
        remitente.textContent = incidencia.remitente;

        fila.append(
            codigo,
            titulo,
            area,
            prioridad,
            celdaEstado,
            remitente
        );

        tabla.appendChild(fila);

        // Botón para ver el detalle de la incidencia
        const celdaAcciones = document.createElement("td");

        const botonDetalle = document.createElement("button");
        botonDetalle.textContent = "Ver detalle";
        botonDetalle.type = "button";
        botonDetalle.classList.add("btn-ver-detalle");
        botonDetalle.dataset.codigo = incidencia.codigo;

        celdaAcciones.appendChild(botonDetalle);
        fila.appendChild(celdaAcciones);

    });
}

function mostrarMensajeModal(texto, esError = false) {
    const mensaje = document.getElementById("modal-mensaje");
    mensaje.textContent = texto;
    mensaje.classList.toggle("mensaje-error", esError);
}

// ==========================================
// MODAL: DETALLE DE INCIDENCIA
// ==========================================

const modalIncidencia = document.getElementById("modal-incidencia");

// Abrir el modal y cargar los datos
function abrirModalIncidencia(codigo) {

    const incidencias = obtenerIncidencias();

    // Buscar la incidencia seleccionada
    const incidencia = incidencias.find(
        item => item.codigo === codigo
    );

    if (!incidencia) {
        alert("No se ha encontrado la incidencia.");
        return;
    }

    // Rellenar los campos del modal
    document.getElementById("modal-codigo").textContent =
        "Código: " + incidencia.codigo;

    document.getElementById("modal-titulo").textContent =
        incidencia.titulo || "—";

    document.getElementById("modal-tipo").textContent =
        incidencia.tipo || "—";

    document.getElementById("modal-area").textContent =
        nombreArea(incidencia.area) || "—";

    document.getElementById("modal-prioridad").textContent =
        incidencia.prioridad || "—";

    document.getElementById("modal-estado").textContent =
        incidencia.estado || "—";

    document.getElementById("modal-remitente").textContent =
        incidencia.remitente || "—";

    document.getElementById("modal-equipo").textContent =
        incidencia.equipo_codigo || "No especificado";

    document.getElementById("modal-descripcion").textContent =
        incidencia.descripcion || "Sin descripción.";

    document.getElementById("modal-respuesta").value =
        incidencia.respuesta_soporte || "";

    document.getElementById("modal-notas").value =
        incidencia.notas_internas || "";

    // Guardar el código de la incidencia que estamos editando
    modalIncidencia.dataset.codigo = incidencia.codigo;

    // Formatear la fecha
    let fechaFormateada = "No disponible";

    if (incidencia.fecha_creacion) {

        const fecha = new Date(incidencia.fecha_creacion);

        if (!isNaN(fecha.getTime())) {
            fechaFormateada = fecha.toLocaleString("es-ES");
        }
    }

    document.getElementById("modal-fecha").textContent =
        fechaFormateada;


    mostrarMensajeModal("");
    // Abrir el modal
    modalIncidencia.showModal();
}


// Detectar clic en los botones "Ver detalle"
document.getElementById("tabla-incidencias").addEventListener(
    "click",
    function (event) {

        if (!event.target.classList.contains("btn-ver-detalle")) {
            return;
        }

        const codigo = event.target.dataset.codigo;

        abrirModalIncidencia(codigo);
    }
);


// ==========================================
// CERRAR EL MODAL
// ==========================================

// Cerrar desde la X
document.getElementById("cerrar-modal").addEventListener(
    "click",
    function () {
        modalIncidencia.close();
    }
);

// Cerrar desde el botón inferior
document.getElementById("cerrar-modal-footer").addEventListener(
    "click",
    function () {
        modalIncidencia.close();
    }
);

// Cerrar al pulsar fuera del contenido
modalIncidencia.addEventListener("click", function (event) {

    if (event.target === modalIncidencia) {
        modalIncidencia.close();
    }

});


// ==========================================
// GUARDAR RESPUESTA Y NOTAS INTERNAS
// ==========================================

document.getElementById("guardar-cambios-modal").addEventListener(
    "click",
    function() {

        // Obtener el código de la incidencia abierta
        const codigo = modalIncidencia.dataset.codigo;

        // Obtener los textos escritos por el administrador
        const respuesta = document.getElementById("modal-respuesta").value.trim();
        const notas = document.getElementById("modal-notas").value.trim();

        // Recuperar todas las incidencias
        const incidencias = obtenerIncidencias();

        // Buscar la incidencia que estamos editando
        const incidencia = incidencias.find(
            item => item.codigo === codigo
        );

        if (!incidencia) {
            mostrarMensajeModal("No se ha encontrado la incidencia.", true);    
            return;
        }

        // Actualizar los datos
        incidencia.respuesta_soporte = respuesta;
        incidencia.notas_internas = notas;
        incidencia.fecha_actualizacion = new Date().toISOString();

        // Guardar en localStorage
        guardarIncidencias(incidencias);

        mostrarMensajeModal("Cambios guardados correctamente.");
    }
);

function aplicarCambioEstado(incidencia, nuevoEstado) {
    const ahora = new Date().toISOString();

    incidencia.estado = nuevoEstado;
    incidencia.fecha_actualizacion = ahora;

    if (nuevoEstado === "Resuelta") {
        // Solo se fija la primera vez que se resuelve
        if (!incidencia.fecha_resolucion) {
            incidencia.fecha_resolucion = ahora;
        }
    } else {
        // Si se reabre, se anula la fecha de resolución
        incidencia.fecha_resolucion = null;
    }
}

// ==========================================
// CAMBIAR ESTADO DE UNA INCIDENCIA
// ==========================================

document.getElementById("tabla-incidencias").addEventListener(
    "change",
    function (event) {

        if (!event.target.classList.contains("selector-estado")) {
            return;
        }

        const codigo = event.target.dataset.codigo;
        const nuevoEstado = event.target.value;

        const incidencias = obtenerIncidencias();

        const incidencia = incidencias.find(
            item => item.codigo === codigo
        );

        if (!incidencia) {
            alert("No se ha encontrado la incidencia.");
            return;
        }

        aplicarCambioEstado(incidencia, nuevoEstado);

        guardarIncidencias(incidencias);

        // Actualizar tabla y contadores
        mostrarIncidencias();

    }
);


// ==========================================
// EVENTOS DE LOS FILTROS
// ==========================================

document.getElementById("buscar-incidencia").addEventListener(
    "input",
    mostrarIncidencias
);

document.getElementById("filtro-estado").addEventListener(
    "change",
    mostrarIncidencias
);


// Filtrar por área
document.getElementById("filtro-area").addEventListener(
    "change",
    mostrarIncidencias
);

// Ordenar por código
document.getElementById("ordenar-codigo").addEventListener(
    "click",
    function() {

        ordenCodigo = ordenCodigo === "desc" ? "asc" : "desc";

        this.textContent = ordenCodigo === "desc"
            ? "Código ↓"
            : "Código ↑";

        mostrarIncidencias();
    }
);


const botonCerrarSesion = document.getElementById("cerrar-sesion");

if (botonCerrarSesion) {
    botonCerrarSesion.addEventListener("click", function() {
        sessionStorage.removeItem("pompom_sesion_admin");

        sessionStorage.setItem(
            "pompom_mensaje_login",
            "Has cerrado sesión correctamente."
        );

        window.location.replace("login.html");
    });
}


// ==========================================
// INICIALIZAR PANEL
// ==========================================

// Cargar las incidencias al abrir la página
mostrarIncidencias();
