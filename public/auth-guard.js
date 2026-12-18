(function () {

    const scriptActual = document.currentScript;
    const rolesPermitidos = ((scriptActual && scriptActual.dataset && scriptActual.dataset.roles) || "")
        .split(",")
        .map(rol => rol.trim())
        .filter(Boolean);

    const paginaActual = window.location.pathname.split("/").pop() || "index.html";

    // paginaInicio() viene de usuarios.js y conoce la página de cada rol
    // (admin, responsable, técnico, empleado y cliente)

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

        const destino = paginaInicio(usuario);

        if (destino !== paginaActual) {
            window.location.replace(destino);
            return;
        }

        // Evita el bucle: ni siquiera su página de inicio le deja entrar
        // (suele ser un data-roles mal escrito en el HTML)
        console.error(
            "auth-guard: el rol «" + usuario.rol + "» no está en data-roles (" +
            rolesPermitidos.join(", ") + ") de " + paginaActual
        );

        sessionStorage.removeItem(CLAVE_SESION);
        sessionStorage.setItem(
            "pompom_mensaje_login",
            "No tienes permiso para acceder. Contacta con el administrador."
        );

        window.location.replace("login.html");
        return;
    }

    // Si la página se restaura desde la memoria del navegador (botón «atrás»),
    // se recarga para que el guard vuelva a comprobar la sesión
    window.addEventListener("pageshow", function (event) {
        if (event.persisted) {
            window.location.reload();
        }
    });

})();
