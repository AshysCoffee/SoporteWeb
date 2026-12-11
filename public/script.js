
// ==========================================
// CONFIGURACIÓN DEL ALMACENAMIENTO TEMPORAL
// ==========================================

const CLAVE_ALMACENAMIENTO = "pompom_incidencias";

// Recuperar las incidencias guardadas
function obtenerIncidencias() {
    const datos = localStorage.getItem(CLAVE_ALMACENAMIENTO);

    return datos ? JSON.parse(datos) : [];
}

// Guardar las incidencias en localStorage
function guardarIncidencias(incidencias) {
    localStorage.setItem(
        CLAVE_ALMACENAMIENTO,
        JSON.stringify(incidencias)
    );
}

// Generar un código único para cada incidencia
function generarCodigo(incidencias) {
    let codigo;

    do {
        const numero = Math.floor(Math.random() * 9000) + 1000;
        codigo = "POM-" + numero;
    } while (incidencias.some(incidencia => incidencia.codigo === codigo));

    return codigo;
}


// ==========================================
// REGISTRO DE NUEVAS INCIDENCIAS
// ==========================================

const formularioIncidencia = document.getElementById("form-incidencia");

formularioIncidencia.addEventListener("submit", function(event) {
    event.preventDefault();

    const tipo = document.getElementById("tipo").value;
    const area = document.getElementById("area").value;
    const prioridad = document.getElementById("prioridad").value;
    const remitente = document.getElementById("remitente").value.trim();
    const equipoCodigo = document.getElementById("equipo_codigo").value.trim();
    const titulo = document.getElementById("titulo").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();

    // Comprobar los campos obligatorios
    if (!tipo || !area || !prioridad || !remitente || !titulo || !descripcion) {
        alert("Por favor, completa todos los campos obligatorios.");
        return;
    }

    try {
        // Recuperar las incidencias existentes
        const incidencias = obtenerIncidencias();

        // Crear la nueva incidencia
        const nuevaIncidencia = {
            codigo: generarCodigo(incidencias),
            tipo: tipo,
            area: area,
            prioridad: prioridad,
            estado: "Pendiente",
            remitente: remitente,
            equipo_codigo: equipoCodigo,
            titulo: titulo,
            descripcion: descripcion,
            respuesta_soporte: "",
            notas_internas: "",
            fecha_creacion: new Date().toISOString()
        };

        // Añadir la nueva incidencia al almacenamiento
        incidencias.push(nuevaIncidencia);

        // Guardar los datos actualizados
        guardarIncidencias(incidencias);

        // Mostrar confirmación
        alert(
            "¡Solicitud registrada correctamente!\n\n" +
            "Tu código de seguimiento es: " + nuevaIncidencia.codigo +
            "\n\nGuarda este código para consultar tu solicitud."
        );

        // Limpiar el formulario
        formularioIncidencia.reset();

    } catch (error) {
        console.error("Error al guardar la incidencia:", error);
        alert("No se ha podido guardar la solicitud. Inténtalo de nuevo.");
    }
});


// ==========================================
// CONSULTA DE INCIDENCIAS POR CÓDIGO
// ==========================================

const formularioConsulta = document.getElementById("form-consulta");

formularioConsulta.addEventListener("submit", function(event) {
    event.preventDefault();

    const codigoIntroducido = document
        .getElementById("codigo-ticket")
        .value
        .trim()
        .toUpperCase();

    const resultado = document.getElementById("resultado-ticket");

    if (!codigoIntroducido) {
        resultado.textContent = "Introduce un código de seguimiento.";
        return;
    }

    try {
        const incidencias = obtenerIncidencias();

        // Buscar la incidencia correspondiente
        const incidencia = incidencias.find(
            item => item.codigo === codigoIntroducido
        );

        // Si no existe
        if (!incidencia) {
            resultado.textContent =
                "No se ha encontrado ninguna solicitud con ese código.";
            return;
        }

        // Mostrar la información encontrada
        resultado.replaceChildren();

        const titulo = document.createElement("h3");
        titulo.textContent = incidencia.titulo;

        const codigo = document.createElement("p");
        codigo.textContent = "Código: " + incidencia.codigo;

        const estado = document.createElement("p");
        estado.textContent = "Estado: " + incidencia.estado;

        const area = document.createElement("p");
        area.textContent = "Área: " + incidencia.area;

        const prioridad = document.createElement("p");
        prioridad.textContent = "Prioridad: " + incidencia.prioridad;

        const descripcion = document.createElement("p");
        descripcion.textContent = "Descripción: " + incidencia.descripcion;

        const fecha = document.createElement("p");
        fecha.textContent =
            "Fecha de creación: " +
            new Date(incidencia.fecha_creacion).toLocaleString("es-ES");

        resultado.append(
            titulo,
            codigo,
            estado,
            area,
            prioridad,
            descripcion,
            fecha
        );

        // Mostrar respuesta del soporte si existe
        if (incidencia.respuesta_soporte) {
            const respuesta = document.createElement("p");
            respuesta.textContent =
                "Respuesta del soporte: " + incidencia.respuesta_soporte;

            resultado.appendChild(respuesta);
        }

    } catch (error) {
        console.error("Error al consultar la incidencia:", error);
        resultado.textContent =
            "Se ha producido un error al consultar la solicitud.";
    }
});


 // ==========================================
 // OBTENER TODAS LAS INCIDENCIAS REGISTRADAS
 // ==========================================

function mostrarTodasLasIncidencias() {
    const incidencias = obtenerIncidencias();

    console.log("Total de incidencias:", incidencias.length);
    console.table(incidencias);

    return incidencias;
}
