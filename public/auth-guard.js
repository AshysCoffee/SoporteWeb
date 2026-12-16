(function () {

    const scriptActual = document.currentScript;
    const rolesPermitidos = ((scriptActual && scriptActual.dataset && scriptActual.dataset.roles) || "")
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

    // Si la página se restaura desde la memoria del navegador (botón «atrás»),
    // se recarga para que el guard vuelva a comprobar la sesión
    window.addEventListener("pageshow", function (event) {
        if (event.persisted) {
            window.location.reload();
        }
    });

})();
