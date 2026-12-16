const formularioLogin = document.getElementById("form-login");
const formularioCambio = document.getElementById("form-cambio");
const introLogin = document.getElementById("intro-login");
const mensajeLogin = document.getElementById("mensaje-login");
const mensajeCambio = document.getElementById("mensaje-cambio");

// Usuario que ha entrado con contraseña temporal y debe cambiarla
let usuarioPendiente = null;

const mensajeSesion = sessionStorage.getItem("pompom_mensaje_login");

if (mensajeSesion) {
    mensajeLogin.textContent = mensajeSesion;
    sessionStorage.removeItem("pompom_mensaje_login");
}

// Inicia la sesión y redirige según el rol
function entrarSegunRol(usuario) {
    const usuarios = obtenerUsuarios();
    const registro = usuarios.find(item => item.id === usuario.id);

    if (!registro) {
        mensajeLogin.textContent = "No se pudo iniciar la sesión del usuario.";
        return;
    }

    registro.ultimo_acceso = new Date().toISOString();
    guardarUsuarios(usuarios);

    sessionStorage.setItem(CLAVE_SESION, String(usuario.id));

    window.location.replace(
        usuario.rol === "admin" ? "admin.html" : "index.html"
    );
}

formularioLogin.addEventListener("submit", async function (event) {
    event.preventDefault();

    await inicializarDatosDemo();

    const correo = document
        .getElementById("usuario")
        .value
        .trim()
        .toLowerCase();

    const contrasena = document.getElementById("contrasena").value;

    const usuario = obtenerUsuarios().find(
        item => item.email_empresa.toLowerCase() === correo
    );

    // Mensaje genérico: no revela si el correo existe
    if (!usuario || usuario.password_provisional !== contrasena) {
        mensajeLogin.textContent = "Correo o contraseña incorrectos.";
        return;
    }

    if (!usuario.activo) {
        mensajeLogin.textContent =
            "Tu cuenta está desactivada. Contacta con el administrador.";
        return;
    }

    // Contraseña temporal: hay que cambiarla antes de entrar
    if (usuario.debe_cambiar_password) {
        usuarioPendiente = usuario;

        formularioLogin.hidden = true;
        introLogin.hidden = true;
        formularioCambio.hidden = false;

        document.getElementById("nueva-contrasena").focus();
        return;
    }

    entrarSegunRol(usuario);
});

formularioCambio.addEventListener("submit", function (event) {
    event.preventDefault();

    const nueva = document.getElementById("nueva-contrasena").value;
    const repetida = document.getElementById("repetir-contrasena").value;

    if (nueva.length < 8) {
        mensajeCambio.textContent =
            "La contraseña debe tener al menos 8 caracteres.";
        return;
    }

    if (nueva !== repetida) {
        mensajeCambio.textContent = "Las contraseñas no coinciden.";
        return;
    }

    if (nueva === usuarioPendiente.password_provisional) {
        mensajeCambio.textContent =
            "La nueva contraseña debe ser distinta de la temporal.";
        return;
    }

    const usuarios = obtenerUsuarios();
    const registro = usuarios.find(item => item.id === usuarioPendiente.id);

    registro.password_provisional = nueva;
    registro.debe_cambiar_password = false;
    registro.fecha_actualizacion = new Date().toISOString();

    guardarUsuarios(usuarios);

    entrarSegunRol(registro);
});


window.addEventListener("pageshow", function (event) {
    if (event.persisted && obtenerUsuarioSesion()) {
        window.location.reload();
    }
});