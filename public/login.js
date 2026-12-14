
const USUARIO_ADMIN = "admin";
const CONTRASENA_ADMIN = "Pompom2026!";

const formularioLogin = document.getElementById("form-login");
const mensajeLogin = document.getElementById("mensaje-login");

const mensajeSesion = sessionStorage.getItem("pompom_mensaje_login");

if (mensajeSesion) {
    mensajeLogin.textContent = mensajeSesion;
    sessionStorage.removeItem("pompom_mensaje_login");
}

formularioLogin.addEventListener("submit", function(event) {
    event.preventDefault();

    const usuario = document.getElementById("usuario").value.trim();
    const contrasena = document.getElementById("contrasena").value;

    if (
        usuario === USUARIO_ADMIN &&
        contrasena === CONTRASENA_ADMIN
    ) {
        sessionStorage.setItem("pompom_sesion_admin", "activa");

        window.location.href = "admin.html";
    } else {
        mensajeLogin.textContent = "Usuario o contraseña incorrectos.";
    }
});
