// ==========================================
// USUARIOS (ALMACENAMIENTO PROVISIONAL)
// ==========================================

const CLAVE_USUARIOS = "pompom_usuarios";
const CLAVE_SESION = "pompom_sesion_usuario";

function obtenerUsuarios() {
    try {
        const datos = localStorage.getItem(CLAVE_USUARIOS);
        return datos ? JSON.parse(datos) : [];
    } catch (error) {
        console.error("Datos de usuarios corruptos:", error);
        return [];
    }
}

function guardarUsuarios(usuarios) {
    localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(usuarios));
}

function generarIdUsuario(usuarios) {
    return usuarios.length
        ? Math.max(...usuarios.map(usuario => usuario.id)) + 1
        : 1;
}

// Devuelve el usuario de la sesión actual (o null si no hay sesión válida)
function obtenerUsuarioSesion() {
    const id = parseInt(sessionStorage.getItem(CLAVE_SESION), 10);

    if (isNaN(id)) {
        return null;
    }

    return obtenerUsuarios().find(
        usuario => usuario.id === id && usuario.activo
    ) || null;
}

// Crea un administrador de pruebas si todavía no existe ninguno
function asegurarAdminInicial() {
    const usuarios = obtenerUsuarios();

    if (usuarios.some(usuario => usuario.rol === "admin")) {
        return;
    }

    const ahora = new Date().toISOString();

    usuarios.push({
        id: generarIdUsuario(usuarios),
        nombre_completo: "Administrador",
        email_empresa: "admin@pompom.test",
        telefono_empresa: "",
        empresa: "Pompom",
        sede: "",
        seccion: "",
        equipo_codigo: "",
        rol: "admin",
        activo: true,
        password_provisional: "Pompom2026!",
        debe_cambiar_password: false,
        fecha_creacion: ahora,
        fecha_actualizacion: ahora,
        ultimo_acceso: null
    });

    guardarUsuarios(usuarios);
}

asegurarAdminInicial();