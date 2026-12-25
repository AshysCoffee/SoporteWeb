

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

// Página de inicio de cada rol
const PAGINAS_INICIO = {
    admin: "admin.html",
    responsable: "responsable.html",
    tecnico: "tecnico.html",
    empleado: "index.html",
    cliente: "index.html"
};

function paginaInicio(usuario) {
    return (usuario && PAGINAS_INICIO[usuario.rol]) || "index.html";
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


let promesaInicializacionDemo = null;

// Versión de los datos de demostración. Si cambia (por ejemplo al añadir
// técnicos o nuevos estados), los datos guardados se sustituyen por los nuevos.
const VERSION_DATOS_DEMO = "5";
const CLAVE_VERSION_DEMO = "pompom_version_datos";

function inicializarDatosDemo() {
    if (promesaInicializacionDemo) {
        return promesaInicializacionDemo;
    }

    promesaInicializacionDemo = (async () => {
        const hayUsuarios = !!localStorage.getItem(CLAVE_USUARIOS);
        const hayIncidencias = !!localStorage.getItem("pompom_incidencias");
        const versionActual = localStorage.getItem(CLAVE_VERSION_DEMO);

        // Datos ya cargados y actualizados: no se toca nada
        if (hayUsuarios && hayIncidencias && versionActual === VERSION_DATOS_DEMO) {
            asegurarAdminInicial();
            return;
        }

        try {
            const respuesta = await fetch("pompom-mockdata.json");
            if (respuesta.ok) {
                const datos = await respuesta.json();
                if (Array.isArray(datos.usuarios) && datos.usuarios.length > 0) {
                    guardarUsuarios(datos.usuarios);
                }
                localStorage.setItem("pompom_incidencias", JSON.stringify(
                    Array.isArray(datos.incidencias) ? datos.incidencias : []
                ));
                localStorage.setItem("pompom_comentarios", JSON.stringify(
                    Array.isArray(datos.comentarios) ? datos.comentarios : []
                ));
                localStorage.setItem("pompom_historial", JSON.stringify(
                    Array.isArray(datos.historial) ? datos.historial : []
                ));
                localStorage.setItem("pompom_equipos", JSON.stringify(
                    Array.isArray(datos.equipos) ? datos.equipos : []
                ));
                localStorage.setItem("pompom_sedes", JSON.stringify(
                    Array.isArray(datos.sedes) ? datos.sedes : []
                ));
                // Los datos de la operativa (operativa.js) se vuelven a sembrar al leerlos
                ["pompom_plantillas", "pompom_autoservicio", "pompom_articulos",
                    "pompom_incidencias_graves", "pompom_altas_bajas"].forEach(c => localStorage.removeItem(c));
                localStorage.setItem(CLAVE_VERSION_DEMO, VERSION_DATOS_DEMO);
                return;
            }
        } catch (error) {
            console.warn("No se pudo cargar pompom-mockdata.json:", error);
        }

        asegurarAdminInicial();
    })();

    return promesaInicializacionDemo;
}

inicializarDatosDemo();
