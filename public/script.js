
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

const DESCRIPCIONES_AREAS = {
    hardware: "Ordenadores, monitores, impresoras, teclados, móviles y otros dispositivos físicos.",
    software: "Programas y aplicaciones que fallan, van lentos, no abren o necesitan instalación o actualización.",
    redes: "Wi-Fi, internet, VPN, acceso a carpetas compartidas o cortes de conexión.",
    cuentas: "Contraseñas, bloqueos de cuenta, altas y bajas, y permisos de acceso a sistemas."
};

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
// USUARIO CON SESIÓN
// ==========================================

const usuarioActual = obtenerUsuarioSesion();

if (usuarioActual) {

    // Nombre en la cabecera
    document.getElementById("nombre-usuario").textContent =
        usuarioActual.nombre_completo;

    // Saludo personalizado según la hora
    const hora = new Date().getHours();

    const momento = hora < 12
        ? "Buenos días"
        : hora < 20
            ? "Buenas tardes"
            : "Buenas noches";

    const primerNombre = usuarioActual.nombre_completo.split(" ")[0];

    document.getElementById("saludo").textContent =
        momento + ", " + primerNombre;

    document.getElementById("frase-saludo").textContent =
        "Cuéntanos qué ocurre y sigue el estado de tus solicitudes desde aquí.";

    // «Enviando como...»
    const datosEnvio = [
        usuarioActual.nombre_completo,
        usuarioActual.sede,
        usuarioActual.seccion
    ].filter(Boolean).join(" · ");

    document.getElementById("enviando-como").textContent =
        "Enviando como: " + datosEnvio;

    // Equipo precargado desde la cuenta
    document.getElementById("equipo_codigo").value =
        usuarioActual.equipo_codigo || "";

    // Los clientes solo pueden usar algunas áreas
    if (usuarioActual.rol === "cliente") {

        const permitidas = ["software", "cuentas"];
        const selectorArea = document.getElementById("area");

        Array.from(selectorArea.options).forEach(opcion => {
            if (opcion.value && !permitidas.includes(opcion.value)) {
                opcion.remove();
            }
        });
    }
}

// Cerrar sesión
document.getElementById("cerrar-sesion").addEventListener(
    "click",
    function () {
        sessionStorage.removeItem(CLAVE_SESION);

        sessionStorage.setItem(
            "pompom_mensaje_login",
            "Has cerrado sesión correctamente."
        );

        window.location.replace("login.html");
    }
);

// ==========================================
// DESCRIPCIÓN DEL ÁREA SELECCIONADA
// ==========================================

const selectorArea = document.getElementById("area");
const descripcionArea = document.getElementById("descripcion-area");

function actualizarDescripcionArea() {
    descripcionArea.textContent =
        DESCRIPCIONES_AREAS[selectorArea.value] ||
        "Elige el área que mejor encaje con tu problema.";
}

selectorArea.addEventListener("change", actualizarDescripcionArea);

// Al limpiar el formulario tras enviar, vuelve el texto inicial
document.getElementById("form-incidencia").addEventListener(
    "reset",
    function () {
        setTimeout(actualizarDescripcionArea, 0);
    }
);

actualizarDescripcionArea();



// ==========================================
// MENÚ MÓVIL
// ==========================================

const botonMenu = document.getElementById("btn-menu");
const menuPrincipal = document.getElementById("menu-principal");

function cerrarMenu() {
    menuPrincipal.classList.remove("abierto");
    botonMenu.setAttribute("aria-expanded", "false");
    botonMenu.setAttribute("aria-label", "Abrir menú");
}

botonMenu.addEventListener("click", function () {

    const abierto = menuPrincipal.classList.toggle("abierto");

    botonMenu.setAttribute("aria-expanded", String(abierto));
    botonMenu.setAttribute(
        "aria-label",
        abierto ? "Cerrar menú" : "Abrir menú"
    );
});

// Al pulsar un enlace del menú, se cierra
menuPrincipal.addEventListener("click", function (event) {
    if (event.target.closest("a")) {
        cerrarMenu();
    }
});

// Con Escape, se cierra
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        cerrarMenu();
    }
});


// ==========================================
// REGISTRO DE NUEVAS INCIDENCIAS
// ==========================================

const formularioIncidencia = document.getElementById("form-incidencia");

formularioIncidencia.addEventListener("submit", function (event) {
    event.preventDefault();

    const area = document.getElementById("area").value;
    const prioridad = document.getElementById("prioridad").value;
    const equipoCodigo = document.getElementById("equipo_codigo").value.trim();
    const titulo = document.getElementById("titulo").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();

    const usuario = obtenerUsuarioSesion();

    if (!usuario) {
        alert("Tu sesión ha caducado. Vuelve a iniciar sesión.");
        window.location.replace("login.html");
        return;
    }

    if (!area || !prioridad || !titulo || !descripcion) {
        alert("Por favor, completa todos los campos obligatorios.");
        return;
    }

    // Validación en el momento del envío (el desplegable ya se limita,
    // pero no hay que fiarse solo de la interfaz)
    if (usuario.rol === "cliente" && !["software", "cuentas"].includes(area)) {
        alert("Tu tipo de cuenta no puede crear incidencias de esta área.");
        return;
    }

    try {
        // Recuperar las incidencias existentes
        const incidencias = obtenerIncidencias();

        // Crear la nueva incidencia
        const nuevaIncidencia = {
            codigo: generarCodigo(incidencias),
            tipo: "incidencia",
            usuario_id: usuario.id,
            area: area,
            prioridad: prioridad,
            estado: "Pendiente",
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

        // Actualizar la lista de mis incidencias
        mostrarMisIncidencias();

        // Limpiar el formulario
        formularioIncidencia.reset();

    } catch (error) {
        console.error("Error al guardar la incidencia:", error);
        alert("No se ha podido guardar la solicitud. Inténtalo de nuevo.");
    }
});


// ==========================================
// MIS INCIDENCIAS
// ==========================================

function formatearFecha(iso) {
    const fecha = new Date(iso);

    return isNaN(fecha.getTime())
        ? "No disponible"
        : fecha.toLocaleString("es-ES");
}

function crearLinea(etiqueta, valor) {
    const linea = document.createElement("p");
    const negrita = document.createElement("strong");

    negrita.textContent = etiqueta + ": ";
    linea.append(negrita, valor);

    return linea;
}

function mostrarMisIncidencias() {

    const contenedor = document.getElementById("lista-mis-incidencias");
    const usuario = obtenerUsuarioSesion();

    contenedor.replaceChildren();

    if (!usuario) {
        return;
    }

    // Solo las incidencias del propio usuario, de la más reciente a la más antigua
    const propias = obtenerIncidencias()
        .filter(incidencia => incidencia.usuario_id === usuario.id)
        .sort((a, b) =>
            new Date(b.fecha_creacion) - new Date(a.fecha_creacion)
        );

    if (propias.length === 0) {
        const vacio = document.createElement("p");
        vacio.textContent = "Todavía no has enviado ninguna solicitud.";
        contenedor.appendChild(vacio);
        return;
    }

    propias.forEach(incidencia => {

        const tarjeta = document.createElement("article");
        tarjeta.className = "tarjeta-incidencia";

        const cabecera = document.createElement("div");
        cabecera.className = "tarjeta-incidencia-cabecera";

        const titulo = document.createElement("h3");
        titulo.textContent = incidencia.codigo + " · " + incidencia.titulo;

        const estado = document.createElement("span");
        estado.className = "etiqueta-estado";
        estado.textContent = incidencia.estado;

        const clasesEstado = {
            "Pendiente": "estado-pendiente",
            "En proceso": "estado-proceso",
            "Resuelta": "estado-resuelta"
        };

        if (clasesEstado[incidencia.estado]) {
            estado.classList.add(clasesEstado[incidencia.estado]);
        }

        cabecera.append(titulo, estado);

        tarjeta.append(
            cabecera,
            crearLinea("Área", nombreArea(incidencia.area)),
            crearLinea("Prioridad", incidencia.prioridad),
            crearLinea("Enviada", formatearFecha(incidencia.fecha_creacion)),
            crearLinea("Descripción", incidencia.descripcion)
        );

        // Nunca se muestran las notas internas
        if (incidencia.respuesta_soporte) {
            const respuesta = crearLinea(
                "Respuesta del soporte",
                incidencia.respuesta_soporte
            );
            respuesta.classList.add("respuesta-soporte");
            tarjeta.appendChild(respuesta);
        }

        contenedor.appendChild(tarjeta);
    });
}


// ==========================================
// OBTENER TODAS LAS INCIDENCIAS REGISTRADAS
// ==========================================

mostrarMisIncidencias();

/*function mostrarTodasLasIncidencias() {
    const incidencias = obtenerIncidencias();

    console.log("Total de incidencias:", incidencias.length);
    console.table(incidencias);

    return incidencias;
}*/
