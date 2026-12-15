
// ==========================================
// CONFIGURACIÓN DEL ALMACENAMIENTO TEMPORAL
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

// Código secuencial: POM-0001, POM-0002...
function generarCodigo(incidencias) {
    const numeros = incidencias
        .map(item => parseInt(item.codigo.replace("POM-", ""), 10))
        .filter(numero => !isNaN(numero));

    const siguiente = numeros.length ? Math.max(...numeros) + 1 : 1;

    return "POM-" + String(siguiente).padStart(4, "0");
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

function mostrarConfirmacion(incidencia) {
    const contenedor = document.getElementById("confirmacion-ticket");
    contenedor.replaceChildren();

    const titulo = document.createElement("h3");
    titulo.textContent = "¡Solicitud registrada correctamente!";

    const codigo = document.createElement("p");
    codigo.className = "confirmacion-codigo";
    codigo.textContent = incidencia.codigo;

    const resumen = document.createElement("p");
    resumen.textContent =
        incidencia.titulo + " · " + nombreArea(incidencia.area);

    const aviso = document.createElement("p");
    aviso.textContent =
        "Guarda este código para consultar el estado de tu solicitud.";

    const botonCopiar = document.createElement("button");
    botonCopiar.type = "button";
    botonCopiar.textContent = "Copiar código";

    botonCopiar.addEventListener("click", function () {
        navigator.clipboard.writeText(incidencia.codigo)
            .then(() => { botonCopiar.textContent = "¡Copiado!"; })
            .catch(() => { botonCopiar.textContent = "No se pudo copiar"; });
    });

    contenedor.append(titulo, codigo, resumen, aviso, botonCopiar);
    contenedor.hidden = false;
    contenedor.scrollIntoView({ behavior: "smooth", block: "center" });
}

// Guardar las incidencias en localStorage
function guardarIncidencias(incidencias) {
    localStorage.setItem(
        CLAVE_ALMACENAMIENTO,
        JSON.stringify(incidencias)
    );
}



// ==========================================
// REGISTRO DE NUEVAS INCIDENCIAS
// ==========================================

const formularioIncidencia = document.getElementById("form-incidencia");

formularioIncidencia.addEventListener("submit", function (event) {
    event.preventDefault();

    const tipo = document.getElementById("tipo").value;
    const area = document.getElementById("area").value;
    const prioridad = document.getElementById("prioridad").value;
    const remitente = document.getElementById("remitente").value.trim();
    const correo = document.getElementById("correo").value.trim();
    const equipoCodigo = document.getElementById("equipo_codigo").value.trim();
    const titulo = document.getElementById("titulo").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();

    // Comprobar los campos obligatorios
    if (!tipo || !area || !prioridad || !remitente || !correo || !titulo || !descripcion) {
        alert("Por favor, completa todos los campos obligatorios.");
        return;
    }

    const formatoCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formatoCorreo.test(correo)) {
        alert("Introduce un correo electrónico válido.");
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
            remitente_email: correo,
            equipo_codigo: equipoCodigo,
            titulo: titulo,
            descripcion: descripcion,
            respuesta_soporte: "",
            notas_internas: "",
            fecha_creacion: new Date().toISOString(),
            fecha_actualizacion: new Date().toISOString(),
            fecha_resolucion: null
        };

        // Añadir la nueva incidencia al almacenamiento
        incidencias.push(nuevaIncidencia);

        // Guardar los datos actualizados
        guardarIncidencias(incidencias);

        // Mostrar confirmación
        mostrarConfirmacion(nuevaIncidencia);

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

formularioConsulta.addEventListener("submit", function (event) {
    event.preventDefault();

    const entrada = document
        .getElementById("codigo-ticket")
        .value
        .trim()
        .toUpperCase();

    const resultado = document.getElementById("resultado-ticket");

    // Acepta "24", "0024", "POM-0024" o "POM0024"
    const soloDigitos = entrada.replace(/^POM-?/, "");

    if (!/^\d{1,4}$/.test(soloDigitos)) {
        resultado.textContent =
            "Introduce los 4 dígitos de tu código (por ejemplo, 0024).";
        return;
    }

    const codigoIntroducido = "POM-" + soloDigitos.padStart(4, "0");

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
        area.textContent = "Área: " + nombreArea(incidencia.area);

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
