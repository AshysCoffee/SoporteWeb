
const sesionAdmin = sessionStorage.getItem("pompom_sesion_admin");

if (sesionAdmin !== "activa") {
    sessionStorage.setItem(
        "pompom_mensaje_login",
        "Tu sesión ha finalizado o necesitas iniciar sesión para acceder."
    );

    window.location.replace("login.html");
}
