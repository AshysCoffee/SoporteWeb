// ==========================================
// OPERATIVA DIARIA DEL SOPORTE (ALMACENAMIENTO PROVISIONAL)
//  1. Plantillas de problemas frecuentes (formulario guiado del portal)
//  2. Base de conocimiento (artículos creados a partir de incidencias)
//  3. Incidencias graves (un problema que afecta a muchos a la vez)
//  4. Altas y bajas de empleados (listas de tareas con responsable)
// Requiere usuarios.js y datos.js cargados antes.
// Cada bloque se siembra con datos de ejemplo la primera vez que se lee.
// ==========================================

const CLAVE_PLANTILLAS = "pompom_plantillas";
const CLAVE_AUTOSERVICIO = "pompom_autoservicio";
const CLAVE_ARTICULOS = "pompom_articulos";
const CLAVE_GRAVES = "pompom_incidencias_graves";
const CLAVE_PERSONAL = "pompom_altas_bajas";

// Las borra «Restaurar datos de demostración» y el cambio de versión de los datos
const CLAVES_OPERATIVA = [CLAVE_PLANTILLAS, CLAVE_AUTOSERVICIO, CLAVE_ARTICULOS, CLAVE_GRAVES, CLAVE_PERSONAL];

const ROLES_SOPORTE = ["tecnico", "responsable", "admin"];
const ROLES_GESTION = ["responsable", "admin"];
// Áreas en las que un cliente puede abrir incidencias
const AREAS_CLIENTE = ["software", "cuentas"];

function guardarLista(clave, lista) { localStorage.setItem(clave, JSON.stringify(lista)); }

// Lee una lista y, si nunca se ha guardado, la siembra con los ejemplos
function leerOSembrar(clave, sembrar) {
    if (localStorage.getItem(clave) === null) {
        const inicial = sembrar();
        guardarLista(clave, inicial);
        return inicial;
    }
    return leerLista(clave);
}

function usuarioPorId(id) {
    return obtenerUsuarios().find(u => u.id === id) || null;
}

function textoLimpio(valor, max) {
    return String(valor === null || valor === undefined ? "" : valor).trim().slice(0, max);
}

// Lista de líneas no vacías (para pasos y preguntas escritos en un textarea)
function lineasDe(texto, max) {
    return String(texto || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, max || 20);
}

function haceHoras(h) { return new Date(Date.now() - h * 3600000).toISOString(); }
function dentroDeDias(d) {
    const f = new Date(Date.now() + d * 86400000);
    return f.toISOString().slice(0, 10);
}

// ==========================================
// 1. PLANTILLAS DE PROBLEMAS FRECUENTES
// Cada plantilla rellena el área y la prioridad, hace preguntas concretas,
// propone pasos al usuario antes de enviar y da al técnico los pasos de diagnóstico.
// pregunta: { etiqueta, opciones: [] (vacío = texto libre), obligatoria }
// ==========================================

function sembrarPlantillas() {
    const p = (etiqueta, opciones, obligatoria) => ({ etiqueta: etiqueta, opciones: opciones || [], obligatoria: !!obligatoria });
    return [
        {
            id: 1, titulo: "No puedo iniciar sesión", area: "cuentas", prioridad: "Alta", solo_empleados: false, activa: true,
            resumen: "Contraseña olvidada, cuenta bloqueada o el código de verificación no llega.",
            preguntas: [
                p("¿Dónde no puedes entrar?", ["Ordenador (Windows)", "Correo", "ERP", "VPN", "Otra aplicación"], true),
                p("¿Qué mensaje aparece?", [], true),
                p("¿Has cambiado la contraseña hace poco?", ["Sí", "No", "No lo sé"], false)
            ],
            pasos_usuario: [
                "Comprueba que la tecla Bloq Mayús no está activada.",
                "Si te has equivocado varias veces, espera 15 minutos: la cuenta se desbloquea sola.",
                "Si el código llega al móvil, comprueba que el móvil tiene la fecha y la hora correctas."
            ],
            pasos_diagnostico: [
                "Comprobar en el directorio si la cuenta está bloqueada, caducada o desactivada.",
                "Verificar la identidad del usuario antes de tocar la contraseña.",
                "Restablecer una contraseña temporal y obligar a cambiarla.",
                "Revisar dispositivos que sigan usando la contraseña antigua (móvil, correo)."
            ]
        },
        {
            id: 2, titulo: "La impresora no imprime", area: "hardware", prioridad: "Media", solo_empleados: true, activa: true,
            resumen: "No sale nada, sale en blanco o con manchas, o hay un atasco.",
            preguntas: [
                p("¿Qué impresora es? (planta, zona o código)", [], true),
                p("¿Qué ocurre?", ["No sale nada", "Sale en blanco o con manchas", "Atasco de papel", "Muestra un error"], true),
                p("¿Les pasa también a otros compañeros?", ["Sí", "No", "No lo sé"], true)
            ],
            pasos_usuario: [
                "Comprueba que tiene papel y que no hay hojas atascadas.",
                "Apágala, espera 30 segundos y vuelve a encenderla.",
                "Al imprimir, comprueba que has elegido la impresora correcta."
            ],
            pasos_diagnostico: [
                "Revisar la cola de impresión en el servidor y vaciar trabajos atascados.",
                "Comprobar que la impresora responde en la red (ping a su IP).",
                "Revisar consumibles y el estado del controlador en el equipo del usuario.",
                "Si afecta a varios usuarios, valorar declarar una incidencia grave."
            ]
        },
        {
            id: 3, titulo: "La VPN no conecta", area: "redes", prioridad: "Alta", solo_empleados: true, activa: true,
            resumen: "No conecta, se desconecta cada poco o va muy lenta.",
            preguntas: [
                p("¿Desde dónde trabajas?", ["Desde casa", "Desde otra sede", "Desde un cliente", "Otro sitio"], true),
                p("¿Tienes internet sin la VPN?", ["Sí", "No"], true),
                p("¿Qué mensaje aparece?", [], false)
            ],
            pasos_usuario: [
                "Comprueba que tienes internet abriendo una página web sin la VPN.",
                "Cierra del todo el programa de la VPN y vuelve a abrirlo.",
                "Si estás en casa, reinicia el router."
            ],
            pasos_diagnostico: [
                "Mirar si hay una incidencia grave activa de la VPN.",
                "Revisar los registros de autenticación del concentrador VPN.",
                "Comprobar la caducidad del certificado y la versión del cliente.",
                "Probar la conexión con otro usuario desde la misma red."
            ]
        },
        {
            id: 4, titulo: "El equipo va muy lento", area: "hardware", prioridad: "Media", solo_empleados: true, activa: true,
            resumen: "Tarda en arrancar, se queda pensando o se bloquea.",
            preguntas: [
                p("¿Desde cuándo pasa?", ["Desde hoy", "Desde esta semana", "Desde hace más tiempo"], true),
                p("¿Va lento todo o un programa concreto?", [], true),
                p("¿Se ha instalado alguna actualización hace poco?", ["Sí", "No", "No lo sé"], false)
            ],
            pasos_usuario: [
                "Reinicia el equipo (no basta con bloquearlo o cerrar la tapa).",
                "Cierra los programas y pestañas del navegador que no uses.",
                "Comprueba que te queda espacio libre en el disco."
            ],
            pasos_diagnostico: [
                "Revisar el uso de procesador, memoria y disco en el administrador de tareas.",
                "Comprobar actualizaciones pendientes o a medio instalar.",
                "Comprobar si el antivirus está haciendo un análisis completo.",
                "Revisar el estado del disco (SMART) y el historial de incidencias del equipo."
            ]
        },
        {
            id: 5, titulo: "Pedir acceso a una carpeta o aplicación", area: "cuentas", prioridad: "Baja", solo_empleados: false, activa: true,
            resumen: "Permisos nuevos sobre carpetas compartidas, aplicaciones o buzones.",
            preguntas: [
                p("¿A qué carpeta o aplicación necesitas acceder?", [], true),
                p("¿Qué permiso necesitas?", ["Solo lectura", "Lectura y escritura", "Administrador"], true),
                p("¿Quién lo autoriza? (tu responsable)", [], true)
            ],
            pasos_usuario: [],
            pasos_diagnostico: [
                "Confirmar la autorización con el responsable del recurso.",
                "Añadir al usuario al grupo de permisos correspondiente.",
                "Pedir al usuario que cierre sesión y compruebe el acceso."
            ]
        },
        {
            id: 6, titulo: "Pedir material o un equipo", area: "hardware", prioridad: "Baja", solo_empleados: true, activa: true,
            resumen: "Ratón, teclado, monitor, auriculares o un equipo nuevo.",
            preguntas: [
                p("¿Qué necesitas?", ["Ratón o teclado", "Monitor", "Auriculares", "Portátil", "Otro"], true),
                p("¿Para qué lo necesitas?", [], true)
            ],
            pasos_usuario: [],
            pasos_diagnostico: [
                "Comprobar si hay unidades en almacén en el inventario.",
                "Confirmar la petición con el responsable del solicitante.",
                "Registrar la entrega en el inventario a nombre del solicitante."
            ]
        },
        {
            id: 7, titulo: "Una aplicación da error o no abre", area: "software", prioridad: "Media", solo_empleados: false, activa: true,
            resumen: "Errores, cierres inesperados o una aplicación que no arranca.",
            preguntas: [
                p("¿Qué aplicación es?", [], true),
                p("¿Qué mensaje aparece?", [], true),
                p("¿Puedes seguir trabajando?", ["Sí", "Con dificultad", "No"], true)
            ],
            pasos_usuario: [
                "Cierra la aplicación del todo y vuelve a abrirla.",
                "Reinicia el equipo.",
                "Si es una aplicación web, prueba con otro navegador."
            ],
            pasos_diagnostico: [
                "Reproducir el error y anotar la versión de la aplicación.",
                "Revisar los registros de la aplicación y del sistema.",
                "Comprobar si les ocurre a otros usuarios (posible incidencia grave).",
                "Reparar o reinstalar la aplicación si el fallo es local."
            ]
        }
    ];
}

function obtenerPlantillas(incluirInactivas) {
    return leerOSembrar(CLAVE_PLANTILLAS, sembrarPlantillas)
        .filter(p => incluirInactivas || p.activa);
}

function buscarPlantilla(id) {
    return leerOSembrar(CLAVE_PLANTILLAS, sembrarPlantillas).find(p => p.id === Number(id)) || null;
}

// Las que puede usar una persona: los clientes solo ven software y cuentas
function plantillasParaUsuario(usuario) {
    const esCliente = usuario && usuario.rol === "cliente";
    return obtenerPlantillas(false).filter(p =>
        !esCliente || (AREAS_CLIENTE.includes(p.area) && !p.solo_empleados));
}

// Preguntas escritas una por línea. «*» delante = obligatoria;
// «| a; b; c» detrás = opciones. Ej.: «* ¿Qué ocurre? | No sale nada; Atasco»
function preguntasDesdeTexto(texto) {
    return lineasDe(texto, 8).map(linea => {
        const obligatoria = linea.startsWith("*");
        const sinMarca = obligatoria ? linea.slice(1).trim() : linea;
        const partes = sinMarca.split("|");
        return {
            etiqueta: partes[0].trim().slice(0, 120),
            opciones: partes[1] ? partes[1].split(";").map(o => o.trim().slice(0, 60)).filter(Boolean).slice(0, 8) : [],
            obligatoria: obligatoria
        };
    }).filter(p => p.etiqueta);
}

function preguntasATexto(preguntas) {
    return (preguntas || []).map(p =>
        (p.obligatoria ? "* " : "") + p.etiqueta + (p.opciones.length ? " | " + p.opciones.join("; ") : "")
    ).join("\n");
}

// Crea (id null) o modifica una plantilla. Solo administración.
function guardarPlantilla(datos, id, actor) {
    if (!actor || actor.rol !== "admin") return { ok: false, error: "Solo administración puede editar las plantillas." };
    const titulo = textoLimpio(datos.titulo, 80);
    if (titulo.length < 4) return { ok: false, error: "Escribe un título (mínimo 4 caracteres)." };
    if (!NOMBRES_AREAS_DATOS[datos.area] || datos.area === "proveedores") return { ok: false, error: "Elige un área." };
    if (!PRIORIDADES.includes(datos.prioridad)) return { ok: false, error: "Elige una prioridad sugerida." };
    const lista = obtenerPlantillas(true);
    const repetida = lista.some(p => p.id !== id && p.titulo.toLocaleLowerCase("es") === titulo.toLocaleLowerCase("es"));
    if (repetida) return { ok: false, error: "Ya hay una plantilla con ese título." };

    const plantilla = {
        titulo: titulo,
        area: datos.area,
        prioridad: datos.prioridad,
        resumen: textoLimpio(datos.resumen, 160),
        solo_empleados: !!datos.solo_empleados,
        activa: datos.activa !== false,
        preguntas: Array.isArray(datos.preguntas) ? datos.preguntas : preguntasDesdeTexto(datos.preguntas),
        pasos_usuario: Array.isArray(datos.pasos_usuario) ? datos.pasos_usuario : lineasDe(datos.pasos_usuario, 6),
        pasos_diagnostico: Array.isArray(datos.pasos_diagnostico) ? datos.pasos_diagnostico : lineasDe(datos.pasos_diagnostico, 10)
    };
    if (id) {
        const indice = lista.findIndex(p => p.id === id);
        if (indice < 0) return { ok: false, error: "La plantilla ya no existe." };
        lista[indice] = Object.assign({}, lista[indice], plantilla);
        guardarLista(CLAVE_PLANTILLAS, lista);
        return { ok: true, plantilla: lista[indice] };
    }
    plantilla.id = siguienteId(lista);
    lista.push(plantilla);
    guardarLista(CLAVE_PLANTILLAS, lista);
    return { ok: true, plantilla: plantilla };
}

function cambiarEstadoPlantilla(id, activa, actor) {
    if (!actor || actor.rol !== "admin") return { ok: false, error: "Solo administración puede editar las plantillas." };
    const lista = obtenerPlantillas(true);
    const plantilla = lista.find(p => p.id === id);
    if (!plantilla) return { ok: false, error: "La plantilla ya no existe." };
    plantilla.activa = !!activa;
    guardarLista(CLAVE_PLANTILLAS, lista);
    return { ok: true };
}

// Cuántas incidencias se han creado con cada plantilla
function usoDePlantillas(incidencias) {
    const cuenta = {};
    (incidencias || obtenerIncidenciasDatos()).forEach(i => {
        if (i.plantilla_id) cuenta[i.plantilla_id] = (cuenta[i.plantilla_id] || 0) + 1;
    });
    return cuenta;
}

// ---------- Autoservicio ----------
// Registro de «Esto lo ha resuelto»: problemas que no llegaron a ser incidencia.

function obtenerAutoservicio() { return leerLista(CLAVE_AUTOSERVICIO); }

function registrarAutoservicio(plantillaId, usuarioId, articuloId) {
    const lista = obtenerAutoservicio();
    lista.push({
        id: siguienteId(lista),
        plantilla_id: plantillaId || null,
        articulo_id: articuloId || null,
        usuario_id: usuarioId,
        fecha: new Date().toISOString()
    });
    guardarLista(CLAVE_AUTOSERVICIO, lista);
    if (articuloId) valorarArticulo(articuloId, true);
}

// ==========================================
// 2. BASE DE CONOCIMIENTO
// Artículos con síntoma, causa, solución y solución temporal. Cada uno tiene
// una fecha de revisión para que no se quede obsoleto. Los marcados como
// visibles aparecen en el portal como ayuda antes de enviar una incidencia.
// ==========================================

const DIAS_REVISION_ARTICULO = 90;

function sembrarArticulos() {
    const base = { autor_id: 12, visible_solicitantes: false, consultas: 0, util: 0, activo: true };
    return [
        Object.assign({}, base, {
            id: 1, titulo: "Cuenta bloqueada tras varios intentos de acceso", area: "cuentas", plantilla_id: 1,
            sintoma: "El usuario no puede iniciar sesión y el sistema indica que la cuenta está bloqueada.",
            causa: "La directiva de seguridad bloquea la cuenta durante 15 minutos tras 5 intentos fallidos. Suele deberse a un móvil o un programa que sigue usando la contraseña antigua.",
            solucion: "Desbloquear la cuenta en el directorio, verificar la identidad del usuario y pedirle que actualice la contraseña en el móvil y en el correo.",
            solucion_temporal: "Esperar 15 minutos: el bloqueo se levanta solo.",
            visible_solicitantes: true, origen_codigo: "POM-0016", autor_id: 10,
            fecha_creacion: haceHoras(24 * 40), fecha_actualizacion: haceHoras(24 * 40), fecha_revision: dentroDeDias(50), consultas: 14, util: 9
        }),
        Object.assign({}, base, {
            id: 2, titulo: "Cola de impresión atascada en el servidor", area: "hardware", plantilla_id: 2,
            sintoma: "Nadie de una planta puede imprimir; los trabajos se quedan «en cola».",
            causa: "Un trabajo dañado bloquea la cola de impresión del servidor.",
            solucion: "En el servidor de impresión, detener el servicio de cola, vaciar la carpeta de trabajos y volver a iniciarlo. Avisar a los usuarios para que repitan la impresión.",
            solucion_temporal: "Imprimir en la impresora de otra planta.",
            origen_codigo: "", autor_id: 9,
            fecha_creacion: haceHoras(24 * 120), fecha_actualizacion: haceHoras(24 * 120), fecha_revision: dentroDeDias(-30), consultas: 6, util: 4
        }),
        Object.assign({}, base, {
            id: 3, titulo: "La VPN se desconecta cada pocos minutos", area: "redes", plantilla_id: 3,
            sintoma: "La VPN conecta pero se corta a los pocos minutos, sobre todo desde casa.",
            causa: "Versión antigua del cliente VPN o router doméstico con el ahorro de energía de la Wi-Fi activado.",
            solucion: "Actualizar el cliente VPN a la versión publicada por soporte. Si persiste, conectar el equipo por cable o desactivar el ahorro de energía del adaptador Wi-Fi.",
            solucion_temporal: "Conectar por cable mientras tanto.",
            visible_solicitantes: true, origen_codigo: "", autor_id: 11,
            fecha_creacion: haceHoras(24 * 20), fecha_actualizacion: haceHoras(24 * 20), fecha_revision: dentroDeDias(70), consultas: 11, util: 7
        }),
        Object.assign({}, base, {
            id: 4, titulo: "Sincronización con el ERP saturada en horas punta", area: "software", plantilla_id: 7,
            sintoma: "Los pedidos tardan en aparecer en el ERP o no llegan; ocurre varias veces al día.",
            causa: "La cola de mensajes del middleware se satura cuando coinciden muchas peticiones.",
            solucion: "Ampliar el tamaño de la cola en el servidor de aplicaciones y reiniciar el servicio de integración fuera del horario laboral.",
            solucion_temporal: "Reenviar los pedidos pendientes desde la pantalla de integración.",
            origen_codigo: "POM-0017", autor_id: 12,
            fecha_creacion: haceHoras(24 * 8), fecha_actualizacion: haceHoras(24 * 8), fecha_revision: dentroDeDias(82), consultas: 3, util: 1
        })
    ];
}

function obtenerArticulos(incluirArchivados) {
    return leerOSembrar(CLAVE_ARTICULOS, sembrarArticulos)
        .filter(a => incluirArchivados || a.activo !== false);
}

function buscarArticulo(id) {
    return leerOSembrar(CLAVE_ARTICULOS, sembrarArticulos).find(a => a.id === Number(id)) || null;
}

function articuloPorRevisar(articulo) {
    return !!articulo.fecha_revision && new Date(articulo.fecha_revision + "T23:59:59") < new Date();
}

// Palabras significativas de un texto (para buscar artículos parecidos)
const PALABRAS_VACIAS = new Set(("de la el en y a los las un una no se que por con para del al lo mi me es " +
    "su sus mas muy ya o u le les nos hay esta este esto ese esa pero como cuando desde tras sin sobre").split(" "));

function palabrasClave(texto) {
    return String(texto || "").toLowerCase()
        .normalize("NFD").replace(/[̀-ͯ]/g, "")
        .split(/[^a-z0-9ñ]+/)
        .filter(p => p.length > 2 && !PALABRAS_VACIAS.has(p));
}

// Artículos que pueden ayudar con una incidencia: misma plantilla, misma área
// y palabras en común con el título y la descripción
function articulosRelacionados(incidencia, limite) {
    const palabras = new Set(palabrasClave(incidencia.titulo + " " + incidencia.descripcion));
    return obtenerArticulos(false)
        .map(a => {
            let puntos = 0;
            if (incidencia.plantilla_id && a.plantilla_id === incidencia.plantilla_id) puntos += 5;
            if (a.area === incidencia.area) puntos += 2;
            palabrasClave(a.titulo + " " + a.sintoma).forEach(p => { if (palabras.has(p)) puntos += 1; });
            return { articulo: a, puntos: puntos };
        })
        .filter(r => r.puntos >= 3)
        .sort((x, y) => y.puntos - x.puntos)
        .slice(0, limite || 3)
        .map(r => r.articulo);
}

// Artículos visibles para el portal según la plantilla o el área elegidas
function articulosParaSolicitante(plantillaId, area) {
    return obtenerArticulos(false).filter(a => a.visible_solicitantes &&
        ((plantillaId && a.plantilla_id === Number(plantillaId)) || (!plantillaId && area && a.area === area)));
}

// Borrador de artículo a partir de una incidencia resuelta
function borradorArticuloDesdeIncidencia(incidencia) {
    return {
        titulo: incidencia.titulo,
        area: incidencia.area === "proveedores" ? "software" : incidencia.area,
        plantilla_id: incidencia.plantilla_id || null,
        sintoma: incidencia.descripcion || "",
        causa: incidencia.diagnostico || "",
        solucion: incidencia.respuesta_soporte || "",
        solucion_temporal: "",
        origen_codigo: incidencia.codigo,
        visible_solicitantes: false
    };
}

// Crea (id null) o modifica un artículo. Cualquier persona del equipo de soporte.
function guardarArticulo(datos, id, actor) {
    if (!actor || !ROLES_SOPORTE.includes(actor.rol)) return { ok: false, error: "Solo el equipo de soporte puede editar artículos." };
    const titulo = textoLimpio(datos.titulo, 120);
    const sintoma = textoLimpio(datos.sintoma, 1500);
    const solucion = textoLimpio(datos.solucion, 3000);
    if (titulo.length < 6) return { ok: false, error: "Escribe un título que describa el problema (mínimo 6 caracteres)." };
    if (!NOMBRES_AREAS_DATOS[datos.area] || datos.area === "proveedores") return { ok: false, error: "Elige un área." };
    if (sintoma.length < 10) return { ok: false, error: "Describe el síntoma: lo que ve el usuario (mínimo 10 caracteres)." };
    if (solucion.length < 10) return { ok: false, error: "Escribe la solución paso a paso (mínimo 10 caracteres)." };
    const plantillaId = datos.plantilla_id ? Number(datos.plantilla_id) : null;
    if (plantillaId && !buscarPlantilla(plantillaId)) return { ok: false, error: "La plantilla elegida no existe." };

    const ahora = new Date().toISOString();
    const campos = {
        titulo: titulo,
        area: datos.area,
        plantilla_id: plantillaId,
        sintoma: sintoma,
        causa: textoLimpio(datos.causa, 1500),
        solucion: solucion,
        solucion_temporal: textoLimpio(datos.solucion_temporal, 800),
        visible_solicitantes: !!datos.visible_solicitantes,
        fecha_actualizacion: ahora,
        // Al guardar se da por revisado
        fecha_revision: dentroDeDias(DIAS_REVISION_ARTICULO),
        revisado_por: actor.id
    };
    const lista = obtenerArticulos(true);
    if (id) {
        const indice = lista.findIndex(a => a.id === id);
        if (indice < 0) return { ok: false, error: "El artículo ya no existe." };
        lista[indice] = Object.assign({}, lista[indice], campos);
        guardarLista(CLAVE_ARTICULOS, lista);
        return { ok: true, articulo: lista[indice] };
    }
    const articulo = Object.assign(campos, {
        id: siguienteId(lista),
        origen_codigo: textoLimpio(datos.origen_codigo, 20),
        autor_id: actor.id,
        fecha_creacion: ahora,
        consultas: 0,
        util: 0,
        activo: true
    });
    lista.push(articulo);
    guardarLista(CLAVE_ARTICULOS, lista);
    if (articulo.origen_codigo && buscarIncidencia(articulo.origen_codigo)) {
        registrarHistorial(articulo.origen_codigo, actor.id, "articulo",
            "Se crea el artículo de conocimiento «" + articulo.titulo + "» a partir de esta incidencia.", null, null);
    }
    return { ok: true, articulo: articulo };
}

function marcarArticuloRevisado(id, actor) {
    if (!actor || !ROLES_SOPORTE.includes(actor.rol)) return { ok: false, error: "Solo el equipo de soporte puede revisar artículos." };
    const lista = obtenerArticulos(true);
    const articulo = lista.find(a => a.id === id);
    if (!articulo) return { ok: false, error: "El artículo ya no existe." };
    articulo.fecha_revision = dentroDeDias(DIAS_REVISION_ARTICULO);
    articulo.revisado_por = actor.id;
    guardarLista(CLAVE_ARTICULOS, lista);
    return { ok: true };
}

// Archivar: deja de ofrecerse, pero se conserva
function archivarArticulo(id, archivar, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) return { ok: false, error: "Solo la responsable o administración pueden archivar artículos." };
    const lista = obtenerArticulos(true);
    const articulo = lista.find(a => a.id === id);
    if (!articulo) return { ok: false, error: "El artículo ya no existe." };
    articulo.activo = !archivar;
    guardarLista(CLAVE_ARTICULOS, lista);
    return { ok: true };
}

function registrarConsultaArticulo(id) {
    const lista = obtenerArticulos(true);
    const articulo = lista.find(a => a.id === Number(id));
    if (!articulo) return;
    articulo.consultas = (articulo.consultas || 0) + 1;
    guardarLista(CLAVE_ARTICULOS, lista);
}

function valorarArticulo(id, util) {
    const lista = obtenerArticulos(true);
    const articulo = lista.find(a => a.id === Number(id));
    if (!articulo || !util) return;
    articulo.util = (articulo.util || 0) + 1;
    guardarLista(CLAVE_ARTICULOS, lista);
}

// ==========================================
// 3. INCIDENCIAS GRAVES
// Un problema que afecta a muchas personas (la VPN de una sede, el correo...).
// Se publica en el portal, la gente pulsa «A mí también me afecta» en vez de
// abrir otra incidencia, y al resolverla se cierran todas las vinculadas.
// ==========================================

function sembrarGraves() {
    return [{
        id: 1,
        codigo: "GRV-001",
        titulo: "La VPN se corta en la sede de Bilbao",
        area: "redes",
        sedes: ["Bilbao"],
        descripcion: "Desde esta mañana la VPN se desconecta cada pocos minutos para quienes trabajan desde la sede de Bilbao. Estamos revisando el equipo de red de la sede.",
        estado: "activa",
        fecha_inicio: haceHoras(3),
        fecha_resolucion: null,
        proxima_actualizacion: new Date(Date.now() + 40 * 60000).toISOString(),
        actualizaciones: [
            { fecha: haceHoras(3), autor_id: 8, texto: "Hemos detectado cortes de la VPN en la sede de Bilbao. Estamos revisándolo." },
            { fecha: haceHoras(1), autor_id: 11, texto: "El fallo está en el cortafuegos de la sede. Estamos aplicando un cambio de configuración." }
        ],
        afectados: [{ usuario_id: 6, fecha: haceHoras(2) }],
        incidencias: [],
        creada_por: 8,
        resolucion: ""
    }];
}

function obtenerGraves() { return leerOSembrar(CLAVE_GRAVES, sembrarGraves); }
function buscarGrave(id) { return obtenerGraves().find(g => g.id === Number(id)) || null; }
function gravesActivas() { return obtenerGraves().filter(g => g.estado === "activa"); }

// Las que ve una persona en el portal: las de su sede (o de todas las sedes);
// los clientes, solo las de las áreas que pueden usar
function gravesParaUsuario(usuario) {
    if (!usuario) return [];
    return gravesActivas().filter(g =>
        (!g.sedes.length || g.sedes.includes(usuario.sede)) &&
        (usuario.rol !== "cliente" || AREAS_CLIENTE.includes(g.area)));
}

// Grave activa a la que pertenece una incidencia (o null)
function graveDeIncidencia(codigo) {
    return obtenerGraves().find(g => g.incidencias.includes(codigo)) || null;
}

function guardarGrave(grave) {
    const lista = obtenerGraves();
    const indice = lista.findIndex(g => g.id === grave.id);
    if (indice < 0) lista.push(grave); else lista[indice] = grave;
    guardarLista(CLAVE_GRAVES, lista);
}

function minutosValidos(min) {
    const n = Number(min);
    return Number.isInteger(n) && n >= 15 && n <= 480 ? n : null;
}

// datos: { titulo, area, sedes [], descripcion, cadencia (min), codigo_origen }
function declararGrave(datos, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) {
        return { ok: false, error: "Solo la responsable o administración pueden declarar una incidencia grave." };
    }
    const titulo = textoLimpio(datos.titulo, 120);
    const descripcion = textoLimpio(datos.descripcion, 1000);
    if (titulo.length < 8) return { ok: false, error: "Escribe un título claro (mínimo 8 caracteres)." };
    if (!NOMBRES_AREAS_DATOS[datos.area] || datos.area === "proveedores") return { ok: false, error: "Elige el área afectada." };
    if (descripcion.length < 20) {
        return { ok: false, error: "Explica qué pasa para quien lo lea en el portal (mínimo 20 caracteres)." };
    }
    const cadencia = minutosValidos(datos.cadencia);
    if (!cadencia) return { ok: false, error: "La próxima actualización debe estar entre 15 y 480 minutos." };
    const sedes = (datos.sedes || []).filter(s => obtenerSedes(true).includes(s));

    const lista = obtenerGraves();
    const ahora = new Date();
    const id = siguienteId(lista);
    const grave = {
        id: id,
        codigo: "GRV-" + String(id).padStart(3, "0"),
        titulo: titulo,
        area: datos.area,
        sedes: sedes,
        descripcion: descripcion,
        estado: "activa",
        fecha_inicio: ahora.toISOString(),
        fecha_resolucion: null,
        proxima_actualizacion: new Date(ahora.getTime() + cadencia * 60000).toISOString(),
        actualizaciones: [{ fecha: ahora.toISOString(), autor_id: actor.id, texto: descripcion }],
        afectados: [],
        incidencias: [],
        creada_por: actor.id,
        resolucion: ""
    };
    lista.push(grave);
    guardarLista(CLAVE_GRAVES, lista);
    if (datos.codigo_origen) vincularIncidenciaGrave(grave.id, datos.codigo_origen, actor);
    return { ok: true, grave: buscarGrave(grave.id) };
}

function publicarActualizacionGrave(id, texto, cadencia, actor) {
    if (!actor || !ROLES_SOPORTE.includes(actor.rol)) return { ok: false, error: "No tienes permiso para actualizar la incidencia grave." };
    const grave = buscarGrave(id);
    if (!grave || grave.estado !== "activa") return { ok: false, error: "La incidencia grave no está activa." };
    const limpio = textoLimpio(texto, 800);
    if (limpio.length < 10) return { ok: false, error: "Escribe la actualización (mínimo 10 caracteres)." };
    const minutos = minutosValidos(cadencia);
    if (!minutos) return { ok: false, error: "La próxima actualización debe estar entre 15 y 480 minutos." };
    grave.actualizaciones.push({ fecha: new Date().toISOString(), autor_id: actor.id, texto: limpio });
    grave.proxima_actualizacion = new Date(Date.now() + minutos * 60000).toISOString();
    guardarGrave(grave);
    return { ok: true };
}

function vincularIncidenciaGrave(id, codigo, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) return { ok: false, error: "No tienes permiso para vincular incidencias." };
    const grave = buscarGrave(id);
    const incidencia = buscarIncidencia(codigo);
    if (!grave || grave.estado !== "activa") return { ok: false, error: "La incidencia grave no está activa." };
    if (!incidencia) return { ok: false, error: "La incidencia " + codigo + " no existe." };
    if (ESTADOS_FINALES.includes(incidencia.estado)) return { ok: false, error: "La incidencia ya está resuelta o cerrada." };
    const otra = graveDeIncidencia(codigo);
    if (otra && otra.id !== grave.id) return { ok: false, error: "Ya está vinculada a " + otra.codigo + "." };
    if (grave.incidencias.includes(codigo)) return { ok: true, sinCambios: true };
    grave.incidencias.push(codigo);
    // Quien la abrió cuenta también como afectado
    if (incidencia.usuario_id && !grave.afectados.some(a => a.usuario_id === incidencia.usuario_id)) {
        grave.afectados.push({ usuario_id: incidencia.usuario_id, fecha: new Date().toISOString() });
    }
    guardarGrave(grave);
    registrarHistorial(codigo, actor.id, "grave",
        "Vinculada a la incidencia grave " + grave.codigo + " («" + grave.titulo + "»).", null, grave.codigo);
    return { ok: true };
}

function desvincularIncidenciaGrave(id, codigo, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) return { ok: false, error: "No tienes permiso para desvincular incidencias." };
    const grave = buscarGrave(id);
    if (!grave) return { ok: false, error: "La incidencia grave no existe." };
    grave.incidencias = grave.incidencias.filter(c => c !== codigo);
    guardarGrave(grave);
    registrarHistorial(codigo, actor.id, "grave", "Desvinculada de la incidencia grave " + grave.codigo + ".", grave.codigo, null);
    return { ok: true };
}

// Incidencias abiertas que probablemente son el mismo problema:
// misma área, de la sede afectada, creadas desde poco antes del inicio
function sugerenciasParaGrave(grave) {
    const desde = new Date(grave.fecha_inicio).getTime() - 6 * 3600000;
    return obtenerIncidenciasDatos().filter(i => {
        if (ESTADOS_FINALES.includes(i.estado) || grave.incidencias.includes(i.codigo)) return false;
        if (i.area !== grave.area || new Date(i.fecha_creacion).getTime() < desde) return false;
        if (graveDeIncidencia(i.codigo)) return false;
        const u = usuarioPorId(i.usuario_id);
        return !grave.sedes.length || (u && grave.sedes.includes(u.sede));
    });
}

// «A mí también me afecta» (o deja de afectarme). Devuelve { ok, afectado }
function alternarAfectado(id, usuario) {
    const grave = buscarGrave(id);
    if (!grave || grave.estado !== "activa") return { ok: false, error: "Este problema ya no está activo." };
    if (!usuario) return { ok: false, error: "Necesitas iniciar sesión." };
    const ya = grave.afectados.some(a => a.usuario_id === usuario.id);
    grave.afectados = ya
        ? grave.afectados.filter(a => a.usuario_id !== usuario.id)
        : grave.afectados.concat([{ usuario_id: usuario.id, fecha: new Date().toISOString() }]);
    guardarGrave(grave);
    return { ok: true, afectado: !ya };
}

// Resuelve la grave y todas sus incidencias vinculadas a la vez, con el mismo
// texto para los solicitantes. Cada solicitante podrá confirmar o reabrir la suya.
function resolverGrave(id, texto, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) return { ok: false, error: "No tienes permiso para resolver la incidencia grave." };
    const grave = buscarGrave(id);
    if (!grave || grave.estado !== "activa") return { ok: false, error: "La incidencia grave no está activa." };
    const resolucion = textoLimpio(texto, 1000);
    if (resolucion.length < 15) return { ok: false, error: "Explica qué se ha hecho (mínimo 15 caracteres): lo leerán todos los afectados." };

    const ahora = new Date().toISOString();
    let resueltas = 0;
    grave.incidencias.forEach(codigo => {
        const i = buscarIncidencia(codigo);
        if (!i || ESTADOS_FINALES.includes(i.estado)) return;
        modificarIncidencia(codigo, {
            estado: "Resuelta",
            fecha_resolucion: ahora,
            diagnostico: i.diagnostico || "Resuelta con la incidencia grave " + grave.codigo + ".",
            respuesta_soporte: resolucion
        });
        añadirComentario(codigo, actor.id, "publico", resolucion);
        registrarHistorial(codigo, actor.id, "estado",
            "Estado: " + i.estado + " → Resuelta (al resolver la incidencia grave " + grave.codigo + ").", i.estado, "Resuelta");
        resueltas++;
    });
    grave.estado = "resuelta";
    grave.fecha_resolucion = ahora;
    grave.resolucion = resolucion;
    grave.actualizaciones.push({ fecha: ahora, autor_id: actor.id, texto: "Resuelto: " + resolucion });
    guardarGrave(grave);
    return { ok: true, resueltas: resueltas };
}

// ==========================================
// 4. ALTAS Y BAJAS DE EMPLEADOS
// Cada proceso es una lista de tareas con responsable y fecha. Las bajas
// incluyen recoger cada equipo asignado y una revisión a los 30 días.
// Solo pueden pedirlas la responsable o administración (no el propio empleado).
// tarea.accion: { tipo: "recoger_equipo", equipo } | { tipo: "desactivar_cuenta" }
// ==========================================

function sumarDiasFecha(fechaTexto, dias) {
    const f = new Date(fechaTexto + "T12:00:00");
    f.setDate(f.getDate() + dias);
    return f.toISOString().slice(0, 10);
}

// Persona por defecto para cada tipo de tarea
function responsablePorDefecto(rol, sede) {
    const activos = obtenerUsuarios().filter(u => u.activo && u.rol === rol);
    if (rol === "tecnico") {
        const n1 = activos.filter(u => u.nivel_soporte === "N1" && (u.especialidades || []).includes("hardware"));
        const deSede = n1.find(u => u.sede === sede);
        return (deSede || n1[0] || activos[0] || {}).id || null;
    }
    return (activos[0] || {}).id || null;
}

function tareasDeAlta(fecha, sede) {
    const admin = responsablePorDefecto("admin"), resp = responsablePorDefecto("responsable");
    const tec = responsablePorDefecto("tecnico", sede);
    return [
        ["Crear la cuenta de usuario y el correo", admin, -3],
        ["Asignar permisos y grupos según el puesto", admin, -2],
        ["Preparar un equipo del almacén y asignarlo en el inventario", tec, -2],
        ["Instalar las aplicaciones del puesto", tec, -1],
        ["Configurar la VPN y el doble factor", tec, -1],
        ["Entregar el equipo y explicar las normas básicas de seguridad", tec, 0],
        ["Comprobar con la persona que todo funciona", resp, 7]
    ].map(t => ({ texto: t[0], responsable_id: t[1], fecha_limite: sumarDiasFecha(fecha, t[2]), accion: null }));
}

function tareasDeBaja(fecha, usuario) {
    const admin = responsablePorDefecto("admin"), resp = responsablePorDefecto("responsable");
    const tec = responsablePorDefecto("tecnico", usuario && usuario.sede);
    const tareas = [
        { texto: "Desactivar la cuenta de usuario", responsable_id: admin, dias: 0,
            accion: usuario ? { tipo: "desactivar_cuenta" } : null },
        { texto: "Revocar accesos: VPN, aplicaciones y doble factor", responsable_id: admin, dias: 0 },
        { texto: "Transferir el correo y los archivos a su responsable", responsable_id: admin, dias: 1 },
        { texto: "Quitarle de grupos, listas de distribución y licencias", responsable_id: admin, dias: 2 }
    ];
    // Una tarea por cada equipo que tiene asignado
    (usuario ? equiposDeUsuario(usuario.id) : []).forEach(e => {
        tareas.push({
            texto: "Recoger " + e.codigo + " (" + [e.tipo, e.marca, e.modelo].filter(Boolean).join(" ") + ")",
            responsable_id: tec, dias: 0, accion: { tipo: "recoger_equipo", equipo: e.codigo }
        });
    });
    tareas.push({ texto: "Revisión a los 30 días: comprobar que no queda ningún acceso", responsable_id: resp, dias: 30 });
    return tareas.map(t => ({
        texto: t.texto, responsable_id: t.responsable_id,
        fecha_limite: sumarDiasFecha(fecha, t.dias), accion: t.accion || null
    }));
}

function sembrarProcesos() {
    const hoy = new Date().toISOString().slice(0, 10);
    const marcos = usuarioPorId(5);
    const lista = [];
    const crear = (id, datos, tareas, hechas) => {
        lista.push(Object.assign({
            id: id, estado: "abierto", notas: "", urgente: false, fecha_cierre: null,
            fecha_solicitud: haceHoras(24 * 3), solicitado_por: 8
        }, datos, {
            tareas: tareas.map((t, i) => Object.assign({ id: i + 1, hecha: i < hechas, hecha_por: i < hechas ? 1 : null,
                fecha_hecha: i < hechas ? haceHoras(24 * 2) : null }, t))
        }));
    };
    crear(1, {
        codigo: "BAJ-001", tipo: "baja", persona_nombre: marcos ? marcos.nombre_completo : "Marcos Vidal",
        usuario_id: marcos ? 5 : null, sede: marcos ? marcos.sede : "Sevilla", puesto: marcos ? marcos.seccion || "" : "",
        fecha_efectiva: sumarDiasFecha(hoy, -2)
    }, tareasDeBaja(sumarDiasFecha(hoy, -2), marcos), 2);
    crear(2, {
        codigo: "ALT-001", tipo: "alta", persona_nombre: "Nuria Campos", usuario_id: null, sede: "Valencia",
        puesto: "Administración y finanzas", fecha_efectiva: sumarDiasFecha(hoy, 4), solicitado_por: 8,
        notas: "Necesita acceso al ERP en modo consulta."
    }, tareasDeAlta(sumarDiasFecha(hoy, 4), "Valencia"), 1);
    return lista;
}

function obtenerProcesos() { return leerOSembrar(CLAVE_PERSONAL, sembrarProcesos); }
function buscarProceso(id) { return obtenerProcesos().find(p => p.id === Number(id)) || null; }

function guardarProceso(proceso) {
    const lista = obtenerProcesos();
    const indice = lista.findIndex(p => p.id === proceso.id);
    if (indice < 0) lista.push(proceso); else lista[indice] = proceso;
    guardarLista(CLAVE_PERSONAL, lista);
}

// Tareas pendientes asignadas a una persona: [{ proceso, tarea }]
function tareasPendientesDe(usuarioId) {
    const resultado = [];
    obtenerProcesos().forEach(p => {
        if (p.estado !== "abierto") return;
        p.tareas.forEach(t => { if (!t.hecha && t.responsable_id === usuarioId) resultado.push({ proceso: p, tarea: t }); });
    });
    return resultado;
}

function tareaVencida(tarea) {
    return !tarea.hecha && tarea.fecha_limite && new Date(tarea.fecha_limite + "T23:59:59") < new Date();
}

// datos: { tipo, persona_nombre, usuario_id (baja), sede, puesto, fecha_efectiva, urgente, notas }
function crearProceso(datos, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) {
        return { ok: false, error: "Solo la responsable o administración pueden pedir altas y bajas." };
    }
    if (!["alta", "baja"].includes(datos.tipo)) return { ok: false, error: "Elige si es un alta o una baja." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha_efectiva || "")) return { ok: false, error: "Indica la fecha de incorporación o de salida." };

    let usuario = null;
    let nombre = textoLimpio(datos.persona_nombre, 100);
    let sede = textoLimpio(datos.sede, 60);
    let puesto = textoLimpio(datos.puesto, 100);
    if (datos.tipo === "baja") {
        usuario = usuarioPorId(Number(datos.usuario_id));
        if (!usuario || !["empleado", "tecnico", "responsable"].includes(usuario.rol)) {
            return { ok: false, error: "Elige la persona que causa baja." };
        }
        const abierta = obtenerProcesos().some(p => p.tipo === "baja" && p.estado === "abierto" && p.usuario_id === usuario.id);
        if (abierta) return { ok: false, error: "Ya hay una baja abierta para " + usuario.nombre_completo + "." };
        nombre = usuario.nombre_completo;
        sede = usuario.sede || "";
        puesto = usuario.seccion || usuario.puesto || "";
    } else {
        if (nombre.length < 4) return { ok: false, error: "Escribe el nombre de la persona que se incorpora." };
        if (!sedeValida(sede)) return { ok: false, error: "Elige la sede de incorporación." };
    }

    const lista = obtenerProcesos();
    const id = siguienteId(lista);
    const delTipo = lista.filter(p => p.tipo === datos.tipo).length + 1;
    const tareas = datos.tipo === "alta" ? tareasDeAlta(datos.fecha_efectiva, sede) : tareasDeBaja(datos.fecha_efectiva, usuario);
    const proceso = {
        id: id,
        codigo: (datos.tipo === "alta" ? "ALT-" : "BAJ-") + String(delTipo).padStart(3, "0"),
        tipo: datos.tipo,
        persona_nombre: nombre,
        usuario_id: usuario ? usuario.id : null,
        sede: sede,
        puesto: puesto,
        fecha_efectiva: datos.fecha_efectiva,
        urgente: datos.tipo === "baja" && !!datos.urgente,
        notas: textoLimpio(datos.notas, 800),
        estado: "abierto",
        solicitado_por: actor.id,
        fecha_solicitud: new Date().toISOString(),
        fecha_cierre: null,
        tareas: tareas.map((t, i) => Object.assign({ id: i + 1, hecha: false, hecha_por: null, fecha_hecha: null }, t))
    };
    // Baja urgente (despido, por ejemplo): los accesos se cortan hoy mismo
    if (proceso.urgente) {
        const hoy = new Date().toISOString().slice(0, 10);
        proceso.tareas.forEach(t => { if (!t.texto.startsWith("Revisión")) t.fecha_limite = hoy; });
    }
    lista.push(proceso);
    guardarLista(CLAVE_PERSONAL, lista);
    return { ok: true, proceso: proceso };
}

function puedeTocarTarea(actor, tarea) {
    return actor && (ROLES_GESTION.includes(actor.rol) || tarea.responsable_id === actor.id);
}

// Marca o desmarca una tarea. Las acciones se aplican al marcarla:
// recoger un equipo lo deja en almacén y sin asignar; desactivar la cuenta la desactiva.
function marcarTareaProceso(procesoId, tareaId, hecha, actor) {
    const proceso = buscarProceso(procesoId);
    if (!proceso) return { ok: false, error: "El proceso ya no existe." };
    const tarea = proceso.tareas.find(t => t.id === tareaId);
    if (!tarea) return { ok: false, error: "La tarea ya no existe." };
    if (!puedeTocarTarea(actor, tarea)) return { ok: false, error: "Esta tarea está asignada a otra persona." };
    if (proceso.estado !== "abierto") return { ok: false, error: "El proceso ya está completado." };
    let aviso = "";

    if (hecha && tarea.accion && tarea.accion.tipo === "recoger_equipo") {
        const equipo = buscarEquipo(tarea.accion.equipo);
        if (equipo && equipo.estado !== "Retirado" && equipo.usuario_id === proceso.usuario_id) {
            const r = guardarEquipo(Object.assign({}, equipo, { estado: "En almacén", usuario_id: null }), equipo.codigo, actor);
            if (!r.ok) return r;
            aviso = equipo.codigo + " queda en almacén y sin asignar en el inventario.";
        }
    }
    if (hecha && tarea.accion && tarea.accion.tipo === "desactivar_cuenta") {
        if (actor.rol !== "admin") return { ok: false, error: "Solo administración puede desactivar la cuenta." };
        const usuarios = obtenerUsuarios();
        const persona = usuarios.find(u => u.id === proceso.usuario_id);
        if (persona && persona.activo) {
            persona.activo = false;
            persona.fecha_actualizacion = new Date().toISOString();
            guardarUsuarios(usuarios);
            aviso = "La cuenta de " + persona.nombre_completo + " queda desactivada.";
        }
    }

    tarea.hecha = !!hecha;
    tarea.hecha_por = hecha ? actor.id : null;
    tarea.fecha_hecha = hecha ? new Date().toISOString() : null;
    const completo = proceso.tareas.every(t => t.hecha);
    if (completo) {
        proceso.estado = "completado";
        proceso.fecha_cierre = new Date().toISOString();
    }
    guardarProceso(proceso);
    return { ok: true, aviso: aviso, completo: completo };
}

function reasignarTareaProceso(procesoId, tareaId, responsableId, actor) {
    if (!actor || !ROLES_GESTION.includes(actor.rol)) return { ok: false, error: "Solo la responsable o administración pueden reasignar tareas." };
    const proceso = buscarProceso(procesoId);
    const tarea = proceso && proceso.tareas.find(t => t.id === tareaId);
    if (!tarea) return { ok: false, error: "La tarea ya no existe." };
    const persona = usuarioPorId(Number(responsableId));
    if (!persona || !ROLES_SOPORTE.includes(persona.rol) || !persona.activo) return { ok: false, error: "Elige una persona del equipo." };
    tarea.responsable_id = persona.id;
    guardarProceso(proceso);
    return { ok: true };
}

// Personas del equipo a las que se pueden asignar tareas
function personasDelEquipo() {
    return obtenerUsuarios().filter(u => u.activo && ROLES_SOPORTE.includes(u.rol))
        .sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo, "es"));
}
