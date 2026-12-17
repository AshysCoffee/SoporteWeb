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
                nombreSolicitante(incidencia).toLowerCase().includes(textoBusqueda);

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

        selectorEstado.setAttribute(
            "aria-label",
            "Estado de la solicitud " + incidencia.codigo
        );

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
        remitente.textContent = nombreSolicitante(incidencia);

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
        botonDetalle.setAttribute(
            "aria-label",
            "Ver detalle de " + incidencia.codigo
        );

        celdaAcciones.appendChild(botonDetalle);
        fila.appendChild(celdaAcciones);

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

    document.getElementById("modal-remitente").textContent = solicitante
        ? solicitante.nombre_completo + " · " +
        solicitante.email_empresa + " · " +
        solicitante.telefono_empresa
        : nombreSolicitante(incidencia);

    const ubicacion = solicitante
        ? [solicitante.empresa, solicitante.sede, solicitante.seccion]
            .filter(Boolean)
            .join(" / ")
        : "";

    document.getElementById("modal-equipo").textContent =
        (incidencia.equipo_codigo || "No especificado") +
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
    const equipo = document.getElementById("aviso-equipo").value.trim();
    const titulo = document.getElementById("aviso-titulo").value.trim();
    const descripcion = document.getElementById("aviso-descripcion").value.trim();

    if (!proveedor || !contacto || !prioridad || !titulo || !descripcion) {
        mostrarMensajeAviso("Completa todos los campos obligatorios.");
        return;
    }

    const incidencias = obtenerIncidencias();
    const ahora = new Date().toISOString();

    incidencias.push({
        codigo: generarCodigo(incidencias),
        tipo: "aviso_proveedor",
        area: "proveedores",
        prioridad: prioridad,
        estado: "Pendiente",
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

    modalAviso.close();
    mostrarIncidencias();
});

// ==========================================
// USUARIOS
// ==========================================

const NOMBRES_ROLES = {
    empleado: "Empleado",
    cliente: "Cliente",
    admin: "Administrador"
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

// id = null para crear; un número para editar
function abrirModalUsuario(id) {

    formularioUsuario.reset();
    mostrarMensajeUsuario("");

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
        document.getElementById("usuario-sede").value = usuario.sede;
        document.getElementById("usuario-seccion").value = usuario.seccion;
        document.getElementById("usuario-equipo").value = usuario.equipo_codigo || "";
        document.getElementById("usuario-rol").value = usuario.rol;

        campoPassword.required = false;
        ayuda.textContent =
            "Déjala vacía para no cambiarla. Si escribes una, será temporal y deberá cambiarse en el siguiente acceso.";
    }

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
        sede: document.getElementById("usuario-sede").value.trim(),
        seccion: document.getElementById("usuario-seccion").value.trim(),
        equipo_codigo: document.getElementById("usuario-equipo").value.trim(),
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
        mostrarIncidencias();
        mostrarUsuarios();
    }
);


// ==========================================
// INICIALIZAR PANEL
// ==========================================

// Cargar las incidencias al abrir la página
inicializarDatosDemo().then(() => {
    mostrarIncidencias();
    mostrarUsuarios();
});