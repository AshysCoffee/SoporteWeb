// Orden inicial: códigos de mayor a menor
let ordenCodigo = "desc";

// Incidencias que muestra la tabla con los filtros actuales (para exportar)
let incidenciasVisibles = [];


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

const NOMBRES_TIPOS = {
    incidencia: "Incidencia de soporte",
    aviso_proveedor: "Aviso de proveedor"
};

// Código secuencial: POM-0001, POM-0002...
// (provisional: en el backend lo generará el servidor)
function generarCodigo(incidencias) {
    const numeros = incidencias
        .map(item => parseInt(item.codigo.replace("POM-", ""), 10))
        .filter(numero => !isNaN(numero));

    const siguiente = numeros.length ? Math.max(...numeros) + 1 : 1;

    return "POM-" + String(siguiente).padStart(4, "0");
}

function nombreArea(clave) {
    return NOMBRES_AREAS[clave] || clave;
}

// Devuelve el usuario solicitante de una incidencia
function solicitanteDe(incidencia) {

    const usuario = obtenerUsuarios().find(
        item => item.id === incidencia.usuario_id
    );

    return usuario || null;
}

function nombreSolicitante(incidencia) {

    if (incidencia.tipo === "aviso_proveedor") {
        return incidencia.proveedor_nombre
            ? "Proveedor: " + incidencia.proveedor_nombre
            : "Proveedor";
    }

    const usuario = solicitanteDe(incidencia);

    return usuario
        ? usuario.nombre_completo
        : (incidencia.remitente || "Usuario eliminado");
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
        incidencias.filter(item => ESTADOS_SIN_ASIGNAR.includes(item.estado)).length

    document.getElementById("total-proceso").textContent =
        incidencias.filter(item => ESTADOS_ACTIVOS.includes(item.estado)).length

    document.getElementById("total-resueltas").textContent =
        incidencias.filter(item => ESTADOS_FINALES.includes(item.estado)).length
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

    const slaSeleccionado = document
        .getElementById("filtro-sla")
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
    marcarTarjetaActiva(document.getElementById("resumen-tarjetas"), estadoSeleccionado);

    // Aplicar filtros

    const incidenciasFiltradas = incidencias
        .filter(incidencia => {

            const coincideEstado = estadoCoincide(incidencia.estado, estadoSeleccionado);

            const coincideArea =
                areaSeleccionada === "Todas" ||
                incidencia.area === areaSeleccionada;

            const coincideBusqueda =
                incidencia.codigo.toLowerCase().includes(textoBusqueda) ||
                incidencia.titulo.toLowerCase().includes(textoBusqueda) ||
                nombreSolicitante(incidencia).toLowerCase().includes(textoBusqueda);

            return coincideEstado && coincideArea && coincideBusqueda &&
                slaCoincide(incidencia, slaSeleccionado);
        })
        .sort((a, b) => {

            const numeroA = parseInt(a.codigo.replace("POM-", ""), 10);
            const numeroB = parseInt(b.codigo.replace("POM-", ""), 10);

            return ordenCodigo === "asc"
                ? numeroA - numeroB
                : numeroB - numeroA;
        });


    incidenciasVisibles = incidenciasFiltradas;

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
        const resguardo = document.createElement("span");
        resguardo.className = "codigo-ticket";
        resguardo.textContent = incidencia.codigo;
        codigo.appendChild(resguardo);

        const titulo = document.createElement("td");
        titulo.textContent = incidencia.titulo;

        const area = document.createElement("td");
        area.textContent = nombreArea(incidencia.area);

        const prioridad = document.createElement("td");
        const etiquetaPrioridad = document.createElement("span");
        etiquetaPrioridad.className = "badge-prioridad prioridad-" +
            String(incidencia.prioridad || "").toLowerCase();
        etiquetaPrioridad.textContent = incidencia.prioridad || "—";
        prioridad.appendChild(etiquetaPrioridad);

        // Estado (se cambia desde el detalle, para que quede en el historial)
        const celdaEstado = document.createElement("td");

        const etiquetaEstado = document.createElement("span");
        etiquetaEstado.className = "badge-estado " + (CLASES_ESTADO[incidencia.estado] || "");
        etiquetaEstado.textContent = incidencia.estado;
        celdaEstado.appendChild(etiquetaEstado);

        // badgeSLA solo inserta textos generados y escapados, no datos del usuario
        const celdaSLA = document.createElement("td");
        celdaSLA.innerHTML = badgeSLA(slaResolucion(incidencia));

        const remitente = document.createElement("td");
        remitente.textContent = nombreSolicitante(incidencia);

        const celdaAcciones = document.createElement("td");
        const botonDetalle = document.createElement("button");
        botonDetalle.type = "button";
        botonDetalle.className = "btn-ver-detalle";
        botonDetalle.dataset.codigo = incidencia.codigo;
        botonDetalle.textContent = "Ver detalle";
        botonDetalle.setAttribute("aria-label", "Ver detalle de " + incidencia.codigo);
        celdaAcciones.appendChild(botonDetalle);

        fila.append(codigo, titulo, area, prioridad, celdaEstado, celdaSLA, remitente, celdaAcciones);
        tabla.appendChild(fila);
    });
}

function mostrarMensajeModal(texto, esError = false) {
    const mensaje = document.getElementById("modal-mensaje");

    if (!mensaje) {
        return;
    }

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
        NOMBRES_TIPOS[incidencia.tipo] || incidencia.tipo || "—";

    document.getElementById("modal-area").textContent =
        nombreArea(incidencia.area) || "—";

    document.getElementById("modal-prioridad").textContent =
        incidencia.prioridad || "—";

    document.getElementById("modal-estado").textContent =
        incidencia.estado || "—";

    document.getElementById("modal-tecnico").textContent =
        incidencia.tecnico_asignado_id
            ? nombreUsuarioPorId(incidencia.tecnico_asignado_id)
            : "Sin asignar";

    document.getElementById("modal-nivel").textContent =
        incidencia.nivel_soporte || "—";

    document.getElementById("modal-sla-asignacion").innerHTML =
        badgeSLA(slaAsignacion(incidencia), "asignación");
    document.getElementById("modal-sla-resolucion").innerHTML =
        badgeSLA(slaResolucion(incidencia), "resolución");

    // Selector de estado con el estado actual marcado
    const selectorEstado = document.getElementById("modal-nuevo-estado");
    selectorEstado.replaceChildren();
    ESTADOS.forEach(estado => {
        const opcion = document.createElement("option");
        opcion.value = estado;
        opcion.textContent = estado === incidencia.estado ? estado + " (actual)" : estado;
        selectorEstado.appendChild(opcion);
    });
    selectorEstado.value = incidencia.estado;

    renderComentarios(document.getElementById("modal-comentarios"), incidencia.codigo, true);
    renderHistorial(document.getElementById("modal-historial"), incidencia.codigo);

    const solicitante = solicitanteDe(incidencia);

    if (incidencia.tipo === "aviso_proveedor") {

        document.getElementById("modal-remitente").textContent =
            "Proveedor: " + (incidencia.proveedor_nombre || "—") +
            " · " + (incidencia.proveedor_contacto || "—");

    } else {

        document.getElementById("modal-remitente").textContent = solicitante
            ? solicitante.nombre_completo + " · " +
            solicitante.email_empresa + " · " +
            solicitante.telefono_empresa
            : nombreSolicitante(incidencia);
    }

    const ubicacion = solicitante
        ? [solicitante.empresa, solicitante.sede, solicitante.seccion]
            .filter(Boolean)
            .join(" / ")
        : "";

    // Datos del equipo tomados del inventario
    document.getElementById("modal-equipo").textContent =
        descripcionEquipo(incidencia.equipo_codigo) +
        (ubicacion ? " · " + ubicacion : "");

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
    // Abrir el modal (si ya está abierto, solo se refresca su contenido)
    if (!modalIncidencia.open) {
        modalIncidencia.showModal();
    }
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
    function () {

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

        if ((incidencia.respuesta_soporte || "") === respuesta &&
            (incidencia.notas_internas || "") === notas) {
            mostrarMensajeModal("No hay cambios que guardar.");
            return;
        }

        // Actualizar los datos (modificarIncidencia fija fecha_actualizacion)
        modificarIncidencia(codigo, {
            respuesta_soporte: respuesta,
            notas_internas: notas
        });

        const sesion = obtenerUsuarioSesion();
        registrarHistorial(codigo, sesion ? sesion.id : null, "edicion",
            "Respuesta o notas internas actualizadas (administración).", null, null);

        renderHistorial(document.getElementById("modal-historial"), codigo);
        mostrarMensajeModal("Cambios guardados correctamente.");
    }
);

// ==========================================
// CAMBIAR ESTADO DE UNA INCIDENCIA
// (desde el detalle, para que quede registrado en el historial)
// ==========================================

document.getElementById("aplicar-estado-modal").addEventListener(
    "click",
    function () {

        const codigo = modalIncidencia.dataset.codigo;
        const nuevoEstado = document.getElementById("modal-nuevo-estado").value;
        const sesion = obtenerUsuarioSesion();

        const resultado = cambiarEstadoAdmin(codigo, nuevoEstado, sesion ? sesion.id : null);

        if (!resultado.ok) {
            mostrarMensajeModal(resultado.error, true);
            return;
        }

        if (resultado.sinCambios) {
            mostrarMensajeModal("La incidencia ya está en ese estado.");
            return;
        }

        // Refrescar tabla, contadores y el propio detalle
        mostrarIncidencias();
        abrirModalIncidencia(codigo);
        mostrarMensajeModal("Estado cambiado a «" + nuevoEstado + "».");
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

// Exportar lo que se ve en la tabla
document.getElementById("exportar-incidencias").addEventListener("click", function () {
    descargarCSV("incidencias", CABECERAS_CSV_INCIDENCIAS, incidenciasVisibles.map(filaCSVIncidencia));
});

// Filtrar por SLA
document.getElementById("filtro-sla").addEventListener(
    "change",
    mostrarIncidencias
);

// Tarjetas de resumen: muestran en la tabla exactamente las incidencias
// que cuentan, así que se limpian la búsqueda y el área
activarTarjetasFiltro(
    document.getElementById("resumen-tarjetas"),
    function (filtro) {
        document.getElementById("filtro-estado").value = filtro;
        document.getElementById("buscar-incidencia").value = "";
        document.getElementById("filtro-area").value = "Todas";
        document.getElementById("filtro-sla").value = "Todos";
        mostrarIncidencias();
        desplazarHasta(document.getElementById("tabla-incidencias").closest(".admin-listado"));
    }
);

// Ordenar por código
document.getElementById("ordenar-codigo").addEventListener(
    "click",
    function () {

        ordenCodigo = ordenCodigo === "desc" ? "asc" : "desc";

        this.textContent = ordenCodigo === "desc"
            ? "Código ↓"
            : "Código ↑";

        mostrarIncidencias();
    }
);


const botonCerrarSesion = document.getElementById("cerrar-sesion");

if (botonCerrarSesion) {
    botonCerrarSesion.addEventListener("click", function () {
        sessionStorage.removeItem(CLAVE_SESION);

        sessionStorage.setItem(
            "pompom_mensaje_login",
            "Has cerrado sesión correctamente."
        );

        window.location.replace("login.html");
    });
}

// ==========================================
// AVISOS DE PROVEEDOR
// ==========================================

const modalAviso = document.getElementById("modal-aviso");
const formularioAviso = document.getElementById("form-aviso");

function mostrarMensajeAviso(texto) {
    document.getElementById("mensaje-aviso").textContent = texto;
}

document.getElementById("nuevo-aviso").addEventListener(
    "click",
    function () {
        formularioAviso.reset();
        // Solo equipos del inventario que siguen en servicio
        const selectorEquipo = document.getElementById("aviso-equipo");
        selectorEquipo.replaceChildren(new Option("Ninguno", ""));
        obtenerEquipos()
            .filter(e => e.estado !== "Retirado")
            .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }))
            .forEach(e => selectorEquipo.appendChild(
                new Option(e.codigo + " · " + e.tipo + " " + e.marca + " " + e.modelo, e.codigo)));
        mostrarMensajeAviso("");
        modalAviso.showModal();
    }
);

document.getElementById("cerrar-modal-aviso").addEventListener(
    "click",
    function () {
        modalAviso.close();
    }
);

formularioAviso.addEventListener("submit", function (event) {

    event.preventDefault();

    const proveedor = document.getElementById("aviso-proveedor").value.trim();
    const contacto = document.getElementById("aviso-contacto").value.trim();
    const prioridad = document.getElementById("aviso-prioridad").value;
    const equipoElegido = validarEquipoIncidencia(document.getElementById("aviso-equipo").value);
    const titulo = document.getElementById("aviso-titulo").value.trim();
    const descripcion = document.getElementById("aviso-descripcion").value.trim();

    if (!proveedor || !contacto || !prioridad || !titulo || !descripcion) {
        mostrarMensajeAviso("Completa todos los campos obligatorios.");
        return;
    }

    if (!equipoElegido.ok) {
        mostrarMensajeAviso(equipoElegido.error);
        return;
    }
    const equipo = equipoElegido.codigo;

    const incidencias = obtenerIncidencias();
    const ahora = new Date().toISOString();

    incidencias.push({
        codigo: generarCodigo(incidencias),
        tipo: "aviso_proveedor",
        area: "proveedores",
        prioridad: prioridad,
        estado: "Nueva",
        nivel_soporte: "N1",
        tecnico_asignado_id: null,
        diagnostico: "",
        valoracion: null,
        usuario_id: null,
        proveedor_nombre: proveedor,
        proveedor_contacto: contacto,
        equipo_codigo: equipo,
        titulo: titulo,
        descripcion: descripcion,
        respuesta_soporte: "",
        notas_internas: "",
        fecha_creacion: ahora,
        fecha_actualizacion: ahora,
        fecha_resolucion: null
    });

    guardarIncidencias(incidencias);

    const sesionAviso = obtenerUsuarioSesion();
    registrarHistorial(
        incidencias[incidencias.length - 1].codigo,
        sesionAviso ? sesionAviso.id : null,
        "creacion",
        "Aviso de proveedor registrado por " + (sesionAviso ? sesionAviso.nombre_completo : "el administrador") + ".",
        null,
        "Nueva"
    );

    modalAviso.close();
    mostrarIncidencias();
});

// ==========================================
// USUARIOS
// ==========================================

const NOMBRES_ROLES = {
    empleado: "Empleado",
    cliente: "Cliente",
    admin: "Administrador",
    tecnico: "Técnico de soporte",
    responsable: "Responsable de soporte"
};

const modalUsuario = document.getElementById("modal-usuario");
const formularioUsuario = document.getElementById("form-usuario");

function crearCelda(texto) {
    const celda = document.createElement("td");
    celda.textContent = texto || "—";
    return celda;
}

function mostrarMensajeUsuario(texto) {
    document.getElementById("mensaje-usuario").textContent = texto;
}

function mostrarUsuarios() {

    const usuarios = obtenerUsuarios();
    const sesion = obtenerUsuarioSesion();
    const tabla = document.getElementById("tabla-usuarios");

    tabla.replaceChildren();

    usuarios.forEach(usuario => {

        const fila = document.createElement("tr");

        const lugar = [usuario.sede, usuario.seccion]
            .filter(Boolean)
            .join(" / ");

        // Estado
        const celdaEstado = document.createElement("td");
        const etiqueta = document.createElement("span");

        etiqueta.className = usuario.activo
            ? "etiqueta-activo"
            : "etiqueta-inactivo";

        etiqueta.textContent = usuario.activo ? "Activo" : "Desactivado";
        celdaEstado.appendChild(etiqueta);

        // Acciones
        const celdaAcciones = document.createElement("td");

        const botonEditar = document.createElement("button");
        botonEditar.type = "button";
        botonEditar.className = "btn-secundario";
        botonEditar.textContent = "Editar";
        botonEditar.dataset.accion = "editar";
        botonEditar.dataset.id = usuario.id;

        const botonEstado = document.createElement("button");
        botonEstado.type = "button";
        botonEstado.className = "btn-secundario";
        botonEstado.textContent = usuario.activo ? "Desactivar" : "Activar";
        botonEstado.dataset.accion = "alternar";
        botonEstado.dataset.id = usuario.id;

        // Un administrador no puede desactivar su propia cuenta
        if (sesion && sesion.id === usuario.id) {
            botonEstado.disabled = true;
            botonEstado.title = "No puedes desactivar tu propia cuenta.";
        }

        celdaAcciones.append(botonEditar, botonEstado);

        fila.append(
            crearCelda(usuario.nombre_completo),
            crearCelda(usuario.email_empresa),
            crearCelda(NOMBRES_ROLES[usuario.rol] || usuario.rol),
            crearCelda(lugar),
            celdaEstado,
            celdaAcciones
        );

        tabla.appendChild(fila);
    });
}

// ---------- Datos propios del técnico ----------

const bloqueTecnico = document.getElementById("datos-tecnico");
const selectorRol = document.getElementById("usuario-rol");

function casillasEspecialidad() {
    return Array.from(
        document.querySelectorAll('input[name="tecnico-especialidad"]')
    );
}

function actualizarBloqueTecnico() {
    bloqueTecnico.hidden = selectorRol.value !== "tecnico";
}

selectorRol.addEventListener("change", actualizarBloqueTecnico);

// Rellena el bloque con los datos del usuario o con valores por defecto
function rellenarDatosTecnico(usuario) {
    const u = usuario || {};
    document.getElementById("tecnico-nivel").value = u.nivel_soporte || "N1";
    document.getElementById("tecnico-max").value = u.max_tickets || 5;
    document.getElementById("tecnico-horario").value = u.horario || "";
    document.getElementById("tecnico-certificaciones").value =
        (u.certificaciones || []).join(", ");
    document.getElementById("tecnico-disponible").checked =
        u.disponible === undefined ? true : !!u.disponible;
    casillasEspecialidad().forEach(casilla => {
        casilla.checked = (u.especialidades || []).includes(casilla.value);
    });
}

// Devuelve { datos } o { error }
function leerDatosTecnico() {
    const especialidades = casillasEspecialidad()
        .filter(casilla => casilla.checked)
        .map(casilla => casilla.value);
    const max = parseInt(document.getElementById("tecnico-max").value, 10);

    if (!especialidades.length) {
        return { error: "Marca al menos una especialidad del técnico." };
    }
    if (!(max >= 1 && max <= 20)) {
        return { error: "El límite de incidencias simultáneas debe estar entre 1 y 20." };
    }

    return {
        datos: {
            nivel_soporte: document.getElementById("tecnico-nivel").value,
            max_tickets: max,
            especialidades: especialidades,
            horario: document.getElementById("tecnico-horario").value.trim(),
            certificaciones: document.getElementById("tecnico-certificaciones").value
                .split(",")
                .map(texto => texto.trim())
                .filter(Boolean),
            disponible: document.getElementById("tecnico-disponible").checked
        }
    };
}

// Equipos del inventario asignados a la persona (solo informativo)
function pintarEquiposUsuario(usuarioId) {
    const equipos = usuarioId === null ? [] : equiposDeUsuario(usuarioId);
    document.getElementById("usuario-equipos").textContent = equipos.length
        ? equipos.map(e => e.codigo + " (" + e.tipo + ")").join(", ")
        : "Ninguno";
}

// id = null para crear; un número para editar
function abrirModalUsuario(id) {

    formularioUsuario.reset();
    mostrarMensajeUsuario("");
    rellenarDatosTecnico(null);
    rellenarSelectorSedes(document.getElementById("usuario-sede"), "Selecciona una sede", "");
    pintarEquiposUsuario(null);

    const campoPassword = document.getElementById("usuario-password");
    const ayuda = document.getElementById("ayuda-password");
    const titulo = document.getElementById("modal-usuario-titulo");

    if (id === null) {

        modalUsuario.dataset.id = "";
        titulo.textContent = "Nuevo usuario";
        campoPassword.required = true;
        ayuda.textContent =
            "Mínimo 8 caracteres. El usuario deberá cambiarla en su primer acceso.";

    } else {

        const usuario = obtenerUsuarios().find(item => item.id === id);

        if (!usuario) {
            return;
        }

        modalUsuario.dataset.id = String(id);
        titulo.textContent = "Editar usuario";

        document.getElementById("usuario-nombre").value = usuario.nombre_completo;
        document.getElementById("usuario-email").value = usuario.email_empresa;
        document.getElementById("usuario-telefono").value = usuario.telefono_empresa;
        document.getElementById("usuario-empresa").value = usuario.empresa;
        rellenarSelectorSedes(document.getElementById("usuario-sede"), "Selecciona una sede", usuario.sede);
        document.getElementById("usuario-seccion").value = usuario.seccion;
        pintarEquiposUsuario(usuario.id);
        document.getElementById("usuario-rol").value = usuario.rol;
        rellenarDatosTecnico(usuario);

        campoPassword.required = false;
        ayuda.textContent =
            "Déjala vacía para no cambiarla. Si escribes una, será temporal y deberá cambiarse en el siguiente acceso.";
    }

    actualizarBloqueTecnico();
    modalUsuario.showModal();
}

// Botón «Nuevo usuario»
document.getElementById("nuevo-usuario").addEventListener(
    "click",
    function () {
        abrirModalUsuario(null);
    }
);

// Cerrar el modal de usuario
document.getElementById("cerrar-modal-usuario").addEventListener(
    "click",
    function () {
        modalUsuario.close();
    }
);

// Editar o activar/desactivar desde la tabla
document.getElementById("tabla-usuarios").addEventListener(
    "click",
    function (event) {

        const boton = event.target.closest("button[data-accion]");

        if (!boton) {
            return;
        }

        const id = parseInt(boton.dataset.id, 10);

        if (boton.dataset.accion === "editar") {
            abrirModalUsuario(id);
            return;
        }

        if (boton.dataset.accion === "alternar") {

            const usuarios = obtenerUsuarios();
            const usuario = usuarios.find(item => item.id === id);
            const sesion = obtenerUsuarioSesion();

            if (!usuario || (sesion && sesion.id === id)) {
                return;
            }

            // Un técnico con trabajo en curso no se puede desactivar:
            // sus incidencias se quedarían sin nadie que las atienda
            if (usuario.activo && usuario.rol === "tecnico") {
                const activas = incidenciasActivasDeTecnico(usuario.id).length;
                if (activas) {
                    alert(usuario.nombre_completo + " tiene " + activas +
                        " incidencia(s) en curso. Reasígnalas desde el panel de la responsable antes de desactivar la cuenta.");
                    return;
                }
            }

            usuario.activo = !usuario.activo;
            usuario.fecha_actualizacion = new Date().toISOString();

            guardarUsuarios(usuarios);
            mostrarUsuarios();
        }
    }
);

// Guardar (crear o editar)
formularioUsuario.addEventListener("submit", function (event) {

    event.preventDefault();

    const idEdicion = modalUsuario.dataset.id
        ? parseInt(modalUsuario.dataset.id, 10)
        : null;

    const datos = {
        nombre_completo: document.getElementById("usuario-nombre").value.trim(),
        email_empresa: document.getElementById("usuario-email").value.trim(),
        telefono_empresa: document.getElementById("usuario-telefono").value.trim(),
        empresa: document.getElementById("usuario-empresa").value.trim(),
        sede: document.getElementById("usuario-sede").value,
        seccion: document.getElementById("usuario-seccion").value.trim(),
        rol: document.getElementById("usuario-rol").value
    };

    const password = document.getElementById("usuario-password").value;

    const usuarios = obtenerUsuarios();
    const sesion = obtenerUsuarioSesion();

    // Correo único
    const correoRepetido = usuarios.some(
        item =>
            item.id !== idEdicion &&
            item.email_empresa.toLowerCase() === datos.email_empresa.toLowerCase()
    );

    if (correoRepetido) {
        mostrarMensajeUsuario("Ya existe un usuario con ese correo.");
        return;
    }

    // La sede sale del catálogo (se admite la que ya tenía la persona)
    const sedeAnterior = idEdicion !== null
        ? (usuarios.find(item => item.id === idEdicion) || {}).sede
        : null;
    if (!datos.sede || (!sedeValida(datos.sede) && datos.sede !== sedeAnterior)) {
        mostrarMensajeUsuario("Elige una sede de la lista.");
        return;
    }

    if (!/^\+?[\d\s-]{6,20}$/.test(datos.telefono_empresa)) {
        mostrarMensajeUsuario("Introduce un teléfono válido.");
        return;
    }

    if ((idEdicion === null || password) && password.length < 8) {
        mostrarMensajeUsuario(
            "La contraseña temporal debe tener al menos 8 caracteres."
        );
        return;
    }

    // Un administrador no puede quitarse a sí mismo el rol
    if (sesion && idEdicion === sesion.id && datos.rol !== "admin") {
        mostrarMensajeUsuario(
            "No puedes quitarte a ti mismo el rol de administrador."
        );
        return;
    }

    // Datos de técnico: obligatorios si el rol es técnico
    if (datos.rol === "tecnico") {
        const tecnico = leerDatosTecnico();
        if (tecnico.error) {
            mostrarMensajeUsuario(tecnico.error);
            return;
        }
        Object.assign(datos, tecnico.datos);
    }

    // Un técnico con incidencias en curso no puede cambiar de rol
    if (idEdicion !== null && datos.rol !== "tecnico") {
        const anterior = usuarios.find(item => item.id === idEdicion);
        if (anterior && anterior.rol === "tecnico") {
            const activas = incidenciasActivasDeTecnico(idEdicion).length;
            if (activas) {
                mostrarMensajeUsuario(
                    "Tiene " + activas + " incidencia(s) en curso. Reasígnalas antes de cambiarle el rol."
                );
                return;
            }
        }
    }

    const ahora = new Date().toISOString();

    if (idEdicion === null) {

        usuarios.push({
            id: generarIdUsuario(usuarios),
            ...datos,
            activo: true,
            password_provisional: password,
            debe_cambiar_password: true,
            fecha_creacion: ahora,
            fecha_actualizacion: ahora,
            ultimo_acceso: null
        });

    } else {

        const usuario = usuarios.find(item => item.id === idEdicion);

        if (!usuario) {
            mostrarMensajeUsuario("No se ha encontrado el usuario.");
            return;
        }

        Object.assign(usuario, datos);
        usuario.fecha_actualizacion = ahora;

        if (password) {
            usuario.password_provisional = password;
            usuario.debe_cambiar_password = true;
        }
    }

    guardarUsuarios(usuarios);

    modalUsuario.close();
    mostrarUsuarios();
});

// ==========================================
// RESTAURAR DATOS DE DEMOSTRACIÓN
// ==========================================

const modalRestaurar = document.getElementById("modal-restaurar");

function mostrarMensajeRestaurar(texto) {
    document.getElementById("mensaje-restaurar").textContent = texto;
}

document.getElementById("restaurar-demo").addEventListener(
    "click",
    function () {
        mostrarMensajeRestaurar("");
        modalRestaurar.showModal();
    }
);

["cerrar-modal-restaurar", "cancelar-restaurar"].forEach(id => {
    document.getElementById(id).addEventListener("click", function () {
        modalRestaurar.close();
    });
});

document.getElementById("confirmar-restaurar").addEventListener(
    "click",
    async function () {

        try {
            const respuesta = await fetch(
                "pompom-mockdata.json",
                { cache: "no-store" }
            );

            if (!respuesta.ok) {
                throw new Error("No se pudo leer el archivo de datos.");
            }

            const datos = await respuesta.json();

            if (!Array.isArray(datos.usuarios) || !Array.isArray(datos.incidencias)) {
                throw new Error("El archivo de datos no tiene el formato esperado.");
            }

            guardarUsuarios(datos.usuarios);
            guardarIncidencias(datos.incidencias);
            // Comentarios e historial van ligados a las incidencias:
            // se restauran también para no mezclar datos antiguos
            guardarComentarios(Array.isArray(datos.comentarios) ? datos.comentarios : []);
            guardarHistorial(Array.isArray(datos.historial) ? datos.historial : []);
            guardarEquipos(Array.isArray(datos.equipos) ? datos.equipos : []);
            localStorage.setItem(CLAVE_SEDES, JSON.stringify(Array.isArray(datos.sedes) ? datos.sedes : []));
            // Plantillas, artículos, incidencias graves y altas/bajas vuelven a sembrarse
            CLAVES_OPERATIVA.forEach(clave => localStorage.removeItem(clave));
            localStorage.setItem(CLAVE_VERSION_DEMO, VERSION_DATOS_DEMO);

        } catch (error) {
            console.error("Error al restaurar los datos:", error);
            mostrarMensajeRestaurar(
                "No se han podido restaurar los datos. Inténtalo de nuevo."
            );
            return;
        }

        // Si el administrador actual ya no existe, hay que volver a iniciar sesión
        if (!obtenerUsuarioSesion()) {
            sessionStorage.setItem(
                "pompom_mensaje_login",
                "Datos restaurados. Inicia sesión de nuevo."
            );
            window.location.replace("login.html");
            return;
        }

        modalRestaurar.close();
        if (modalIncidencia.open) {
            modalIncidencia.close();
        }
        mostrarIncidencias();
        mostrarUsuarios();
        mostrarSedes(); // sedes.js
    }
);


// ==========================================
// PLAZOS DE SERVICIO (SLA)
// ==========================================

const formularioSLA = document.getElementById("form-sla");

function mostrarMensajeSLA(texto, tipo) {
    const mensaje = document.getElementById("mensaje-sla");
    mensaje.textContent = texto;
    mensaje.className = tipo || "";
}

function pintarFormularioSLA(config) {
    const tabla = document.getElementById("tabla-sla");
    tabla.replaceChildren();

    PRIORIDADES.forEach(prioridad => {
        const fila = document.createElement("tr");

        const nombre = document.createElement("th");
        nombre.scope = "row";
        nombre.textContent = prioridad;
        fila.appendChild(nombre);

        ["asignacion", "resolucion"].forEach(tipo => {
            const celda = document.createElement("td");
            const campo = document.createElement("input");
            campo.type = "number";
            campo.min = "1";
            campo.max = "720";
            campo.step = "1";
            campo.required = true;
            campo.value = config[prioridad][tipo];
            campo.dataset.prioridad = prioridad;
            campo.dataset.tipo = tipo;
            campo.setAttribute("aria-label",
                (tipo === "asignacion" ? "Horas para asignar" : "Horas para resolver") +
                " una incidencia de prioridad " + prioridad.toLowerCase());
            celda.appendChild(campo);
            fila.appendChild(celda);
        });

        tabla.appendChild(fila);
    });
}

formularioSLA.addEventListener("submit", function (event) {
    event.preventDefault();

    const config = {};
    PRIORIDADES.forEach(prioridad => { config[prioridad] = {}; });
    formularioSLA.querySelectorAll("input[data-prioridad]").forEach(campo => {
        config[campo.dataset.prioridad][campo.dataset.tipo] = Number(campo.value);
    });

    const resultado = guardarSLA(config);
    if (!resultado.ok) {
        mostrarMensajeSLA(resultado.error, "error");
        return;
    }

    mostrarMensajeSLA("Plazos guardados. Se aplican a todas las incidencias.", "ok");
    mostrarIncidencias();
});

document.getElementById("sla-por-defecto").addEventListener("click", function () {
    pintarFormularioSLA(SLA_POR_DEFECTO);
    mostrarMensajeSLA("Valores por defecto cargados. Pulsa «Guardar plazos» para aplicarlos.", "");
});


// ==========================================
// PESTAÑAS DEL PANEL
// Cada pestaña tiene su dirección (admin.html#usuarios, #sedes...) para
// volver a ella al recargar o enlazarla desde otra pantalla.
// ==========================================

const PESTANAS_ADMIN = {
    solicitudes: "seccion-solicitudes",
    usuarios: "seccion-usuarios",
    sedes: "seccion-sedes",
    sla: "seccion-sla",
    plantillas: "seccion-plantillas"
};
const barraPestanas = document.querySelector(".barra-pestanas");

function pestanaDesdeDireccion() {
    return PESTANAS_ADMIN[window.location.hash.slice(1)] || PESTANAS_ADMIN.solicitudes;
}

let inicioPestanas = true;
const seleccionarPestanaAdmin = activarPestanas(document.getElementById("pestanas-admin"), function (panel) {
    if (inicioPestanas) return;
    const clave = Object.keys(PESTANAS_ADMIN).find(k => PESTANAS_ADMIN[k] === panel);
    history.replaceState(null, "", "#" + clave);
    // Si se había bajado, se vuelve al principio de la sección.
    // La barra es fija (sticky): su sitio real se calcula desde la sección,
    // descontando lo que ocupa la barra superior de la aplicación.
    const seccion = document.getElementById(panel);
    const fijaA = parseFloat(getComputedStyle(barraPestanas).top) || 0;
    const separacion = parseFloat(getComputedStyle(barraPestanas).marginBottom) || 0;
    const limite = seccion.getBoundingClientRect().top + window.scrollY -
        barraPestanas.offsetHeight - separacion - fijaA;
    if (window.scrollY > limite) window.scrollTo({ top: limite });
});
seleccionarPestanaAdmin(pestanaDesdeDireccion());
inicioPestanas = false;

window.addEventListener("hashchange", () => seleccionarPestanaAdmin(pestanaDesdeDireccion()));

// El buscador y las notificaciones de la barra superior abren aquí la ficha (shell.js)
Pompom.abrirIncidencia = function (codigo) {
    if (window.location.hash && window.location.hash !== "#solicitudes") {
        history.replaceState(null, "", "#solicitudes");
        seleccionarPestanaAdmin(PESTANAS_ADMIN.solicitudes);
    }
    abrirModalIncidencia(codigo);
};


// ==========================================
// INICIALIZAR PANEL
// ==========================================

// Cargar las incidencias al abrir la página
inicializarDatosDemo().then(() => {
    mostrarIncidencias();
    mostrarUsuarios();
    pintarFormularioSLA(obtenerSLA());
});