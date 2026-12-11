
// ==========================================
// ALMACENAMIENTO TEMPORAL
// ==========================================

const CLAVE_ALMACENAMIENTO = "pompom_incidencias";

function obtenerIncidencias() {
    const datos = localStorage.getItem(CLAVE_ALMACENAMIENTO);

    return datos ? JSON.parse(datos) : [];
}


// ==========================================
// MOSTRAR RESUMEN DE INCIDENCIAS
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
// MOSTRAR TABLA DE INCIDENCIAS
// ==========================================

function mostrarIncidencias() {

    const incidencias = obtenerIncidencias();

    const tabla = document.getElementById("tabla-incidencias");

    const mensaje = document.getElementById("mensaje-sin-incidencias");

    tabla.replaceChildren();

    actualizarResumen(incidencias);

    if (incidencias.length === 0) {
        mensaje.style.display = "block";
        return;
    }

    mensaje.style.display = "none";

    incidencias.forEach(incidencia => {

        const fila = document.createElement("tr");

        const codigo = document.createElement("td");
        codigo.textContent = incidencia.codigo;

        const titulo = document.createElement("td");
        titulo.textContent = incidencia.titulo;

        const area = document.createElement("td");
        area.textContent = incidencia.area;

        const prioridad = document.createElement("td");
        prioridad.textContent = incidencia.prioridad;

        const estado = document.createElement("td");
        estado.textContent = incidencia.estado;

        const remitente = document.createElement("td");
        remitente.textContent = incidencia.remitente;

        fila.append(
            codigo,
            titulo,
            area,
            prioridad,
            estado,
            remitente
        );

        tabla.appendChild(fila);

    });
}


// ==========================================
// INICIALIZAR PANEL
// ==========================================

mostrarIncidencias();
