// ==========================================
// SEDES (pestaña «Sedes» del panel de administración)
// Tabla de sedes, alta, cambio de nombre y activación o desactivación.
// La lógica y las reglas (nombre único, al menos una sede activa, solo
// administración) están en datos.js: crearSede, renombrarSede,
// cambiarEstadoSede, usoDeSede y obtenerCatalogoSedes.
// Requiere usuarios.js, datos.js, equipo-ui.js y admin.js cargados antes
// (usa crearCelda y mostrarUsuarios de admin.js).
// ==========================================

const modalSede = document.getElementById("modal-sede");
const formularioSede = document.getElementById("form-sede");

function mostrarMensajeSedes(texto) {
    document.getElementById("mensaje-sedes").textContent = texto;
}

function textoUso(uso) {
    return uso.usuarios + " usuario" + (uso.usuarios === 1 ? "" : "s") +
        " y " + uso.equipos + " equipo" + (uso.equipos === 1 ? "" : "s");
}

function mostrarSedes() {
    const tabla = document.getElementById("tabla-sedes");
    tabla.replaceChildren();

    obtenerCatalogoSedes()
        .slice()
        .sort((a, b) => (b.activa - a.activa) || a.nombre.localeCompare(b.nombre, "es"))
        .forEach(sede => {
            const uso = usoDeSede(sede.nombre);
            const fila = document.createElement("tr");
            if (!sede.activa) fila.className = "fila-sede-inactiva";

            const celdaEstado = document.createElement("td");
            const etiqueta = document.createElement("span");
            etiqueta.className = "estado-sede " + (sede.activa ? "activa" : "desactivada");
            etiqueta.textContent = sede.activa ? "Activa" : "Desactivada";
            celdaEstado.appendChild(etiqueta);

            const celdaAcciones = document.createElement("td");
            const renombrar = document.createElement("button");
            renombrar.type = "button";
            renombrar.className = "btn-secundario";
            renombrar.textContent = "Renombrar";
            renombrar.dataset.accion = "renombrar";
            renombrar.dataset.id = sede.id;
            renombrar.setAttribute("aria-label", "Renombrar la sede " + sede.nombre);

            const alternar = document.createElement("button");
            alternar.type = "button";
            alternar.className = "btn-secundario";
            alternar.textContent = sede.activa ? "Desactivar" : "Activar";
            alternar.dataset.accion = "alternar";
            alternar.dataset.id = sede.id;
            alternar.setAttribute("aria-label", alternar.textContent + " la sede " + sede.nombre);

            celdaAcciones.append(renombrar, alternar);
            fila.append(
                crearCelda(sede.nombre),
                crearCelda(String(uso.usuarios)),
                crearCelda(String(uso.equipos)),
                celdaEstado,
                celdaAcciones
            );
            tabla.appendChild(fila);
        });
}

// id = null para crear una sede nueva
function abrirModalSede(id) {
    formularioSede.reset();
    document.getElementById("mensaje-sede").textContent = "";
    const sede = id === null ? null : obtenerCatalogoSedes().find(s => s.id === id);
    modalSede.dataset.id = sede ? String(sede.id) : "";
    document.getElementById("modal-sede-titulo").textContent = sede ? "Renombrar sede" : "Nueva sede";
    document.getElementById("modal-sede-ayuda").textContent = sede
        ? "Se actualizarán también " + textoUso(usoDeSede(sede.nombre)) + "."
        : "La sede quedará activa y disponible para usuarios y equipos.";
    document.getElementById("sede-nombre").value = sede ? sede.nombre : "";
    modalSede.showModal();
}

formularioSede.addEventListener("submit", function (event) {
    event.preventDefault();
    const nombre = document.getElementById("sede-nombre").value;
    const id = modalSede.dataset.id ? Number(modalSede.dataset.id) : null;
    const anterior = id === null ? null : (obtenerCatalogoSedes().find(s => s.id === id) || {}).nombre;
    const resultado = id === null
        ? crearSede(nombre, obtenerUsuarioSesion())
        : renombrarSede(id, nombre, obtenerUsuarioSesion());
    if (!resultado.ok) {
        document.getElementById("mensaje-sede").textContent = resultado.error;
        return;
    }
    modalSede.close();
    mostrarMensajeSedes(id === null
        ? "Sede «" + resultado.sede.nombre + "» creada."
        : resultado.sinCambios
            ? "El nombre no ha cambiado."
            : "«" + anterior + "» ahora se llama «" + resultado.sede.nombre + "».");
    mostrarSedes();
    mostrarUsuarios();
});

document.getElementById("nueva-sede").addEventListener("click", () => abrirModalSede(null));
activarCierreModal(modalSede, document.getElementById("cerrar-modal-sede"));

document.getElementById("tabla-sedes").addEventListener("click", function (event) {
    const boton = event.target.closest("button[data-accion]");
    if (!boton) return;
    const id = Number(boton.dataset.id);
    if (boton.dataset.accion === "renombrar") {
        abrirModalSede(id);
        return;
    }
    const sede = obtenerCatalogoSedes().find(s => s.id === id);
    if (!sede) return;
    const resultado = cambiarEstadoSede(id, !sede.activa, obtenerUsuarioSesion());
    if (!resultado.ok) {
        mostrarMensajeSedes(resultado.error);
        return;
    }
    const uso = usoDeSede(sede.nombre);
    mostrarMensajeSedes(resultado.sede.activa
        ? "Sede «" + sede.nombre + "» activada."
        : "Sede «" + sede.nombre + "» desactivada." +
            (uso.usuarios || uso.equipos ? " La conservan " + textoUso(uso) + "." : ""));
    mostrarSedes();
});

// Cargar la tabla al abrir la página
inicializarDatosDemo().then(mostrarSedes);
