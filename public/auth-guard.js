const sesionAdmin = sessionStorage.getItem("pompom_sesion_admin");

if (sesionAdmin !== "activa") {
    sessionStorage.setItem(
        "pompom_mensaje_login",
        "Tu sesión ha finalizado o necesitas iniciar sesión para acceder."
    );

    window.location.replace("login.html");
}

(function () {

    const rolesPermitidos = (document.currentScript.dataset.roles || "")
        .split(",")
        .map(rol => rol.trim())
        .filter(Boolean);

    const usuario = obtenerUsuarioSesion();

    if (!usuario) {
        sessionStorage.setItem(
            "pompom_mensaje_login",
            "Tu sesión ha finalizado o necesitas iniciar sesión para acceder."
        );

        window.location.replace("login.html");
        return;
    }

    // Sesión válida pero sin permiso para esta página
    if (rolesPermitidos.length && !rolesPermitidos.includes(usuario.rol)) {
        window.location.replace(
            usuario.rol === "admin" ? "admin.html" : "index.html"
        );
    }

    // Si se vuelve con el botón «atrás» tras cerrar sesión, se revalida
    window.addEventListener("pageshow", function (event) {
        if (event.persisted && !obtenerUsuarioSesion()) {
            window.location.reload();
        }
    });

})();
