// ==========================================
// CONFIGURACIÓN DEL ALMACENAMIENTO TEMPORAL
// ==========================================

const CLAVE_ALMACENAMIENTO = "pompom_incidencias";

function obtenerIncidencias() {
  try {
    const datos = localStorage.getItem(CLAVE_ALMACENAMIENTO);
    return datos ? JSON.parse(datos) : [];
  } catch (error) {
    console.error("Datos corruptos en localStorage:", error);
    return [];
  }
}

// Código secuencial: POM-0001, POM-0002...
function generarCodigo(incidencias) {
  const numeros = incidencias
    .map((item) => parseInt(item.codigo.replace("POM-", ""), 10))
    .filter((numero) => !isNaN(numero));

  const siguiente = numeros.length ? Math.max(...numeros) + 1 : 1;

  return "POM-" + String(siguiente).padStart(4, "0");
}

const NOMBRES_AREAS = {
  hardware: "Hardware y equipamiento",
  software: "Software y aplicaciones",
  redes: "Redes y conectividad",
  cuentas: "Cuentas y permisos",
  proveedores: "Avisos de proveedores",
};

function nombreArea(clave) {
  return NOMBRES_AREAS[clave] || clave;
}

const DESCRIPCIONES_AREAS = {
  hardware:
    "Ordenadores, monitores, impresoras, teclados, móviles y otros dispositivos físicos.",
  software:
    "Programas y aplicaciones que fallan, van lentos, no abren o necesitan instalación o actualización.",
  redes:
    "Wi-Fi, internet, VPN, acceso a carpetas compartidas o cortes de conexión.",
  cuentas:
    "Contraseñas, bloqueos de cuenta, altas y bajas, y permisos de acceso a sistemas.",
};

function mostrarConfirmacion(incidencia) {
  const contenedor = document.getElementById("confirmacion-ticket");
  contenedor.replaceChildren();

  const titulo = document.createElement("h3");
  titulo.textContent = "¡Solicitud registrada correctamente!";

  const codigo = document.createElement("p");
  codigo.className = "confirmacion-codigo";
  codigo.textContent = incidencia.codigo;

  const resumen = document.createElement("p");
  resumen.textContent = incidencia.titulo + " · " + nombreArea(incidencia.area);

  const aviso = document.createElement("p");
  aviso.textContent =
    "Te avisaremos en la campana de notificaciones cuando haya novedades.";

  const verla = document.createElement("a");
  verla.href = "?incidencia=" + encodeURIComponent(incidencia.codigo) + "#mis-incidencias";
  verla.className = "btn-enlace";
  verla.textContent = "Ver la incidencia";
  verla.addEventListener("click", function (event) {
    event.preventDefault();
    abrirIncidenciaPortal(incidencia.codigo);
  });

  const acciones = document.createElement("div");
  acciones.className = "form-acciones";
  acciones.append(botonCopiar, verla);

  contenedor.append(titulo, codigo, resumen, aviso, acciones);
  contenedor.hidden = false;
}

// Guardar las incidencias en localStorage
function guardarIncidencias(incidencias) {
  localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(incidencias));
}

// ==========================================
// USUARIO CON SESIÓN
// ==========================================

const usuarioActual = obtenerUsuarioSesion();

if (usuarioActual) {
  // Saludo personalizado según la hora
  const hora = new Date().getHours();

  const momento =
    hora < 12 ? "Buenos días" : hora < 20 ? "Buenas tardes" : "Buenas noches";

  const primerNombre = usuarioActual.nombre_completo.split(" ")[0];

  document.getElementById("saludo").textContent = momento + ", " + primerNombre;

  document.getElementById("frase-saludo").textContent =
    "Cuéntanos qué ocurre y sigue el estado de tus solicitudes desde aquí.";

  // «Enviando como...»
  const datosEnvio = [
    usuarioActual.nombre_completo,
    usuarioActual.sede,
    usuarioActual.seccion,
  ]
    .filter(Boolean)
    .join(" · ");

  document.getElementById("enviando-como").textContent =
    "Enviando como: " + datosEnvio;

  pintarMisEquipos();

  // Los clientes solo pueden usar algunas áreas
  if (usuarioActual.rol === "cliente") {
    const permitidas = ["software", "cuentas"];
    const selectorArea = document.getElementById("area");

    Array.from(selectorArea.options).forEach((opcion) => {
      if (opcion.value && !permitidas.includes(opcion.value)) {
        opcion.remove();
      }
    });
  }
}

// Cerrar sesión
document.getElementById("cerrar-sesion").addEventListener("click", function () {
  sessionStorage.removeItem(CLAVE_SESION);

  sessionStorage.setItem(
    "pompom_mensaje_login",
    "Has cerrado sesión correctamente.",
  );

  window.location.replace("login.html");
});

// ==========================================
// VISTAS DEL PORTAL (Inicio, Nueva incidencia, Mis incidencias)
// Solo se ve una cada vez; la elige el # de la dirección.
// ==========================================

const VISTAS_PORTAL = {
  "#inicio": "Inicio",
  "#nueva-incidencia": "Nueva incidencia",
  "#mis-incidencias": "Mis incidencias",
};

function vistaActual() {
  return VISTAS_PORTAL[window.location.hash] ? window.location.hash : "#inicio";
}

function mostrarVista() {
  const vista = vistaActual();

  document.querySelectorAll(".vista-portal").forEach((seccion) => {
    seccion.hidden = "#" + seccion.id !== vista;
  });

  document.getElementById("titulo-vista").textContent = VISTAS_PORTAL[vista];
  document.title = VISTAS_PORTAL[vista] + " | Soporte Técnico Pompom";

  if (vista === "#inicio") {
    pintarInicio();
  }

  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", mostrarVista);

// ==========================================
// INICIO: RESUMEN Y ÚLTIMAS INCIDENCIAS
// ==========================================

// Qué incidencias entran en cada filtro de «Mis incidencias»
const FILTROS_LISTA = {
  abiertas: (i) => !ESTADOS_FINALES.includes(i.estado),
  espera: (i) => i.estado === "Pendiente del usuario",
  "en-curso": (i) => ESTADOS_ACTIVOS.includes(i.estado),
  resueltas: (i) => ESTADOS_FINALES.includes(i.estado),
  todas: () => true,
};

function misIncidencias() {
  const usuario = obtenerUsuarioSesion();
  if (!usuario) {
    return [];
  }
  return obtenerIncidencias()
    .filter((incidencia) => incidencia.usuario_id === usuario.id)
    .sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));
}

function crearEtiquetaEstado(estado) {
  const etiqueta = document.createElement("span");
  etiqueta.className = "etiqueta-estado";
  etiqueta.textContent = estado;

  // Clases de los 8 estados, definidas en datos.js
  if (CLASES_ESTADO[estado]) {
    etiqueta.classList.add(CLASES_ESTADO[estado]);
  }
  return etiqueta;
}

function crearEtiquetaPrioridad(prioridad) {
  const etiqueta = document.createElement("span");
  etiqueta.className = "etiqueta-prioridad prioridad-" + String(prioridad).toLowerCase();
  etiqueta.textContent = prioridad;
  return etiqueta;
}

// ---------- Seguimiento por pasos (como el de un envío) ----------

const PASOS_SEGUIMIENTO = ["Enviada", "Asignada", "En curso", "Resuelta"];

// Devuelve el índice del paso alcanzado (0-3)
function pasoDeIncidencia(incidencia) {
  if (ESTADOS_FINALES.includes(incidencia.estado)) return 3;
  if (incidencia.estado === "En proceso" || incidencia.estado === "Pendiente del usuario") return 2;
  if (incidencia.estado === "Asignada") return 1;
  return 0; // Nueva, pendiente de asignación o escalada: esperando técnico
}

function crearSeguimiento(incidencia) {
  const paso = pasoDeIncidencia(incidencia);
  // Va dentro del botón de la fila: solo se permiten <span>; se anuncia como una imagen con texto
  const lista = document.createElement("span");
  lista.className = "seguimiento";
  lista.setAttribute("role", "img");
  lista.setAttribute("aria-label", "Progreso: paso " + (paso + 1) + " de 4, " +
    PASOS_SEGUIMIENTO[paso].toLowerCase() +
    (incidencia.estado === "Pendiente del usuario" ? ". Soporte espera tu respuesta" : ""));

  PASOS_SEGUIMIENTO.forEach((nombre, indice) => {
    const elemento = document.createElement("span");
    elemento.className = "paso";
    if (indice < paso) elemento.classList.add("hecho");
    if (indice === paso) {
      elemento.classList.add(indice === 3 ? "hecho" : "actual");
      if (incidencia.estado === "Pendiente del usuario") elemento.classList.add("te-toca");
    }
    elemento.textContent = nombre;
    lista.appendChild(elemento);
  });
  return lista;
}

// Frase de inicio según cómo van las cosas: anima a volver a revisar
function fraseDeInicio(propias) {
  const espera = propias.filter(FILTROS_LISTA.espera).length;
  const abiertas = propias.filter(FILTROS_LISTA.abiertas).length;
  const resueltas = propias.filter(FILTROS_LISTA.resueltas).length;
  if (espera === 1) return "Soporte te ha escrito en 1 incidencia. Contéstale y seguimos avanzando.";
  if (espera > 1) return "Soporte te ha escrito en " + espera + " incidencias. Contéstales y seguimos avanzando.";
  if (abiertas === 1) return "Tu incidencia abierta está en marcha. Te avisaremos en la campana con cada novedad.";
  if (abiertas > 1) return "Tus " + abiertas + " incidencias abiertas están en marcha. Te avisaremos en la campana con cada novedad.";
  if (resueltas > 0) return "Todo al día: " + resueltas + (resueltas === 1 ? " incidencia resuelta" : " incidencias resueltas") + ". Si algo vuelve a fallar, cuéntanoslo.";
  return "Cuéntanos qué ocurre y sigue el estado de tus solicitudes desde aquí.";
}

function pintarInicio() {
  const propias = misIncidencias();

  document.getElementById("res-abiertas").textContent = propias.filter(FILTROS_LISTA.abiertas).length;
  document.getElementById("res-espera").textContent = propias.filter(FILTROS_LISTA.espera).length;
  document.getElementById("res-curso").textContent = propias.filter(FILTROS_LISTA["en-curso"]).length;
  document.getElementById("res-resueltas").textContent = propias.filter(FILTROS_LISTA.resueltas).length;
  document.getElementById("frase-saludo").textContent = fraseDeInicio(propias);

  // Las 5 con movimiento más reciente
  const lista = document.getElementById("actividad-reciente");
  lista.replaceChildren();

  const recientes = propias
    .slice()
    .sort((a, b) =>
      new Date(b.fecha_actualizacion || b.fecha_creacion) -
      new Date(a.fecha_actualizacion || a.fecha_creacion))
    .slice(0, 5);

  if (!recientes.length) {
    const vacio = document.createElement("li");
    vacio.className = "lista-vacia";
    vacio.textContent = "Todavía no has enviado ninguna incidencia.";
    lista.appendChild(vacio);
  }

  recientes.forEach((incidencia) => {
    const elemento = document.createElement("li");
    const enlace = document.createElement("a");
    enlace.href = "?incidencia=" + encodeURIComponent(incidencia.codigo) + "#mis-incidencias";
    enlace.addEventListener("click", function (event) {
      event.preventDefault();
      abrirIncidenciaPortal(incidencia.codigo);
    });

    const textos = document.createElement("span");
    textos.className = "actividad-textos";
    const titulo = document.createElement("strong");
    titulo.textContent = incidencia.titulo;
    const meta = document.createElement("small");
    meta.textContent = incidencia.codigo + " · actualizada " +
      fechaRelativa(incidencia.fecha_actualizacion || incidencia.fecha_creacion);
    textos.append(titulo, meta);

    enlace.append(textos, crearEtiquetaEstado(incidencia.estado));
    elemento.appendChild(enlace);
    lista.appendChild(elemento);
  });

  // Plazos objetivo según la configuración de SLA
  const plazos = document.getElementById("plazos-sla");
  plazos.replaceChildren();
  const sla = obtenerSLA();
  PRIORIDADES.forEach((prioridad) => {
    const elemento = document.createElement("li");
    const horas = sla[prioridad].resolucion;
    const texto = document.createElement("span");
    texto.textContent = horas % 24 === 0
      ? horas / 24 + (horas === 24 ? " día" : " días")
      : horas + " horas";
    elemento.append(crearEtiquetaPrioridad(prioridad), texto);
    plazos.appendChild(elemento);
  });
}

// Tarjetas de resumen: llevan a «Mis incidencias» con ese filtro
document.getElementById("resumen-tarjetas").addEventListener("click", function (event) {
  const tarjeta = event.target.closest("[data-filtro]");
  if (!tarjeta) {
    return;
  }
  elegirFiltroLista(tarjeta.dataset.filtro);
  window.location.hash = "#mis-incidencias";
});

// ==========================================
// DESCRIPCIÓN DEL ÁREA SELECCIONADA
// ==========================================

const selectorArea = document.getElementById("area");
const descripcionArea = document.getElementById("descripcion-area");

function actualizarDescripcionArea() {
  descripcionArea.textContent =
    DESCRIPCIONES_AREAS[selectorArea.value] ||
    "Elige el área que mejor encaje con tu problema.";
}

selectorArea.addEventListener("change", actualizarDescripcionArea);

// Al limpiar el formulario tras enviar, vuelve el texto inicial
document
  .getElementById("form-incidencia")
  .addEventListener("reset", function () {
    setTimeout(actualizarDescripcionArea, 0);
  });

actualizarDescripcionArea();

// Desplegable con los equipos del inventario asignados a la persona.
// Si solo tiene uno, queda elegido.
function pintarMisEquipos() {
  const usuario = obtenerUsuarioSesion();
  const selector = document.getElementById("equipo_codigo");
  const equipos = usuario ? equiposDeUsuario(usuario.id) : [];
  selector.replaceChildren(new Option("Ninguno / no aparece en la lista", ""));
  equipos.forEach((equipo) => {
    selector.appendChild(new Option(
      equipo.codigo + " · " + equipo.tipo + " " + equipo.marca + " " + equipo.modelo,
      equipo.codigo
    ));
  });
  selector.value = equipos.length === 1 ? equipos[0].codigo : "";
}

// ==========================================
// REGISTRO DE NUEVAS INCIDENCIAS
// ==========================================

const formularioIncidencia = document.getElementById("form-incidencia");
const mensajeFormulario = document.getElementById("mensaje-formulario");
const campoDescripcion = document.getElementById("descripcion");
const contadorDescripcion = document.getElementById("contador-descripcion");

// Avisos dentro de la página (sin ventanas emergentes)
function avisoFormulario(texto, campos) {
  mensajeFormulario.textContent = texto;
  mensajeFormulario.className = "mensaje-formulario" + (texto ? " error" : "");

  (campos || []).forEach((campo) => campo.setAttribute("aria-invalid", "true"));
  if (campos && campos.length) {
    campos[0].focus();
  }
}

function actualizarContador() {
  contadorDescripcion.textContent = campoDescripcion.value.length + " / 4000";
}

campoDescripcion.addEventListener("input", actualizarContador);

// Al corregir un campo, deja de marcarse como erróneo
formularioIncidencia.addEventListener("input", function (event) {
  event.target.removeAttribute("aria-invalid");
});
formularioIncidencia.addEventListener("change", function (event) {
  event.target.removeAttribute("aria-invalid");
});

formularioIncidencia.addEventListener("submit", function (event) {
  event.preventDefault();
  avisoFormulario("");

  const campoArea = document.getElementById("area");
  const campoPrioridad = document.getElementById("prioridad");
  const campoTitulo = document.getElementById("titulo");

  const area = campoArea.value;
  const prioridad = campoPrioridad.value;
  const equipoElegido = document.getElementById("equipo_codigo").value;
  const titulo = campoTitulo.value.trim();
  const descripcion = campoDescripcion.value.trim();

  const usuario = obtenerUsuarioSesion();

  if (!usuario) {
    sessionStorage.setItem("pompom_mensaje_login", "Tu sesión ha caducado. Vuelve a iniciar sesión.");
    window.location.replace("login.html");
    return;
  }

  const vacios = [
    [campoArea, area],
    [campoPrioridad, prioridad],
    [campoTitulo, titulo],
    [campoDescripcion, descripcion],
  ].filter((par) => !par[1]).map((par) => par[0]);

  if (vacios.length) {
    avisoFormulario("Completa los campos obligatorios marcados.", vacios);
    return;
  }

  if (titulo.length > 150 || descripcion.length > 4000) {
    avisoFormulario("El asunto admite 150 caracteres y la descripción 4000.",
      titulo.length > 150 ? [campoTitulo] : [campoDescripcion]);
    return;
  }

  // Solo equipos del inventario asignados a esta persona (o ninguno)
  const equipoValido = validarEquipoIncidencia(equipoElegido, usuario.id);
  if (!equipoValido.ok) {
    pintarMisEquipos();
    avisoFormulario(equipoValido.error, [document.getElementById("equipo_codigo")]);
    return;
  }
  const equipoCodigo = equipoValido.codigo;

  // Validación en el momento del envío (el desplegable ya se limita,
  // pero no hay que fiarse solo de la interfaz)
  if (usuario.rol === "cliente" && !["software", "cuentas"].includes(area)) {
    avisoFormulario("Tu tipo de cuenta no puede crear incidencias de esta área.", [campoArea]);
    return;
  }

  try {
    // Recuperar las incidencias existentes
    const incidencias = obtenerIncidencias();

    // Crear la nueva incidencia
    const nuevaIncidencia = {
      codigo: generarCodigo(incidencias),
      tipo: "incidencia",
      usuario_id: usuario.id,
      area: area,
      prioridad: prioridad,
      estado: "Nueva",
      nivel_soporte: "N1",
      tecnico_asignado_id: null,
      diagnostico: "",
      valoracion: null,
      equipo_codigo: equipoCodigo,
      titulo: titulo,
      descripcion: descripcion,
      respuesta_soporte: "",
      notas_internas: "",
      fecha_creacion: new Date().toISOString(),
      fecha_actualizacion: new Date().toISOString(),
      fecha_resolucion: null,
    };

    // Añadir la nueva incidencia al almacenamiento
    incidencias.push(nuevaIncidencia);

    // Guardar los datos actualizados
    guardarIncidencias(incidencias);

    registrarHistorial(nuevaIncidencia.codigo, usuario.id, "creacion", "Incidencia creada por " + usuario.nombre_completo + ".", null, "Nueva");

    // Mostrar confirmación encima del formulario
    mostrarConfirmacion(nuevaIncidencia);
    window.scrollTo(0, 0);

    // Actualizar la lista de mis incidencias
    mostrarMisIncidencias();

    // Limpiar el formulario
    formularioIncidencia.reset();
    actualizarContador();
    pintarMisEquipos();
  } catch (error) {
    console.error("Error al guardar la incidencia:", error);
    avisoFormulario("No se ha podido guardar la solicitud. Inténtalo de nuevo.");
  }
});

// ==========================================
// MIS INCIDENCIAS
// ==========================================

function formatearFecha(iso) {
  const fecha = new Date(iso);

  return isNaN(fecha.getTime())
    ? "No disponible"
    : fecha.toLocaleString("es-ES");
}

// Filtro y fichas abiertas se conservan al volver a pintar la lista
let filtroLista = "abiertas";
const fichasAbiertas = new Set();

function elegirFiltroLista(filtro) {
  filtroLista = FILTROS_LISTA[filtro] ? filtro : "abiertas";
  document.querySelectorAll("#filtro-mis-incidencias [data-filtro-lista]").forEach((boton) => {
    boton.setAttribute("aria-pressed", String(boton.dataset.filtroLista === filtroLista));
  });
  aplicarFiltroLista();
}

// Todas las fichas se pintan; el filtro y el buscador solo las ocultan
function aplicarFiltroLista() {
  const texto = document.getElementById("buscar-mis-incidencias").value.trim().toLowerCase();
  const porCodigo = {};
  misIncidencias().forEach((incidencia) => { porCodigo[incidencia.codigo] = incidencia; });

  let visibles = 0;
  document.querySelectorAll("#lista-mis-incidencias .tarjeta-incidencia").forEach((tarjeta) => {
    const incidencia = porCodigo[tarjeta.dataset.codigo];
    const coincide = !!incidencia && FILTROS_LISTA[filtroLista](incidencia) &&
      (!texto || incidencia.codigo.toLowerCase().includes(texto) ||
        incidencia.titulo.toLowerCase().includes(texto));
    tarjeta.hidden = !coincide;
    if (coincide) visibles++;
  });

  const vacio = document.getElementById("lista-sin-resultados");
  if (vacio) {
    vacio.hidden = visibles > 0;
  }
}

document.getElementById("filtro-mis-incidencias").addEventListener("click", function (event) {
  const boton = event.target.closest("[data-filtro-lista]");
  if (boton) {
    elegirFiltroLista(boton.dataset.filtroLista);
  }
});

document.getElementById("buscar-mis-incidencias").addEventListener("input", aplicarFiltroLista);

function crearPropiedad(lista, etiqueta, valor) {
  const termino = document.createElement("dt");
  termino.textContent = etiqueta;
  const definicion = document.createElement("dd");
  definicion.append(valor);
  lista.append(termino, definicion);
}

function crearTarjetaIncidencia(incidencia, usuario) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta-incidencia";
  tarjeta.id = "tarjeta-" + incidencia.codigo;
  tarjeta.dataset.codigo = incidencia.codigo;
  const abierta = fichasAbiertas.has(incidencia.codigo);

  // Cabecera: una fila compacta que despliega el detalle
  const cabecera = document.createElement("h3");
  cabecera.className = "tarjeta-incidencia-cabecera";

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "tarjeta-conmutador";
  boton.setAttribute("aria-expanded", String(abierta));
  boton.setAttribute("aria-controls", "detalle-" + incidencia.codigo);

  const principal = document.createElement("span");
  principal.className = "tarjeta-principal";
  const titulo = document.createElement("span");
  titulo.className = "tarjeta-titulo";
  const codigo = document.createElement("span");
  codigo.className = "tarjeta-codigo codigo-ticket";
  codigo.textContent = incidencia.codigo;
  titulo.append(codigo, " " + incidencia.titulo);

  const meta = document.createElement("span");
  meta.className = "tarjeta-meta";
  meta.textContent = [
    nombreArea(incidencia.area),
    "enviada " + fechaRelativa(incidencia.fecha_creacion),
    incidencia.equipo_codigo || "",
  ].filter(Boolean).join(" · ");
  principal.append(titulo, meta, crearSeguimiento(incidencia));

  const etiquetas = document.createElement("span");
  etiquetas.className = "tarjeta-etiquetas";
  if (incidencia.estado === "Pendiente del usuario") {
    const pide = document.createElement("span");
    pide.className = "etiqueta-accion";
    pide.textContent = "Te necesitamos";
    etiquetas.appendChild(pide);
  }
  etiquetas.append(crearEtiquetaPrioridad(incidencia.prioridad), crearEtiquetaEstado(incidencia.estado));

  const flecha = document.createElement("span");
  flecha.className = "tarjeta-flecha";
  flecha.setAttribute("aria-hidden", "true");

  boton.append(principal, etiquetas, flecha);
  cabecera.appendChild(boton);

  // Detalle: conversación a la izquierda, datos a la derecha
  const detalle = document.createElement("div");
  detalle.className = "tarjeta-detalle";
  detalle.id = "detalle-" + incidencia.codigo;
  detalle.hidden = !abierta;

  const cuerpo = document.createElement("div");
  cuerpo.className = "detalle-principal";

  if (incidencia.estado === "Pendiente del usuario") {
    const aviso = document.createElement("p");
    aviso.className = "aviso-espera-usuario";
    aviso.textContent =
      "El equipo de soporte necesita más información. Respóndele en la conversación de abajo.";
    cuerpo.appendChild(aviso);
  }

  const bloqueDescripcion = document.createElement("div");
  bloqueDescripcion.className = "bloque-tarjeta";
  const tituloDescripcion = document.createElement("h4");
  tituloDescripcion.textContent = "Descripción";
  const textoDescripcion = document.createElement("p");
  textoDescripcion.className = "texto-largo";
  textoDescripcion.textContent = incidencia.descripcion;
  bloqueDescripcion.append(tituloDescripcion, textoDescripcion);
  cuerpo.appendChild(bloqueDescripcion);

  // Nunca se muestran las notas internas
  if (incidencia.respuesta_soporte) {
    const respuesta = document.createElement("div");
    respuesta.className = "bloque-tarjeta respuesta-soporte";
    const tituloRespuesta = document.createElement("h4");
    tituloRespuesta.textContent = "Respuesta del soporte";
    const textoRespuesta = document.createElement("p");
    textoRespuesta.className = "texto-largo";
    textoRespuesta.textContent = incidencia.respuesta_soporte;
    respuesta.append(tituloRespuesta, textoRespuesta);
    cuerpo.appendChild(respuesta);
  }

  cuerpo.appendChild(crearBloqueConversacion(incidencia, usuario));

  const bloqueValoracion = crearBloqueValoracion(incidencia);
  if (bloqueValoracion) {
    cuerpo.appendChild(bloqueValoracion);
  }

  const propiedades = document.createElement("dl");
  propiedades.className = "detalle-propiedades";
  crearPropiedad(propiedades, "Estado", crearEtiquetaEstado(incidencia.estado));
  crearPropiedad(propiedades, "Prioridad", crearEtiquetaPrioridad(incidencia.prioridad));
  crearPropiedad(propiedades, "Área", nombreArea(incidencia.area));
  crearPropiedad(propiedades, "Equipo", incidencia.equipo_codigo
    ? descripcionEquipo(incidencia.equipo_codigo) : "Sin equipo indicado");
  crearPropiedad(propiedades, "Técnico", incidencia.tecnico_asignado_id
    ? nombreUsuarioPorId(incidencia.tecnico_asignado_id) : "Pendiente de asignar");
  crearPropiedad(propiedades, "Enviada", formatearFecha(incidencia.fecha_creacion));
  if (incidencia.fecha_actualizacion) {
    crearPropiedad(propiedades, "Última actualización", formatearFecha(incidencia.fecha_actualizacion));
  }

  // Fecha objetivo calculada con el SLA de su prioridad (no se muestra en las cerradas)
  if (!ESTADOS_FINALES.includes(incidencia.estado)) {
    const sla = slaResolucion(incidencia);
    if (sla.limite) {
      crearPropiedad(propiedades, "Resolución prevista antes del",
        formatearFecha(sla.limite.toISOString()) +
          (sla.clave === "vencido"
            ? " (el plazo objetivo ha pasado; seguimos trabajando en ella)"
            : ""));
    }
  } else if (incidencia.fecha_resolucion) {
    crearPropiedad(propiedades, "Resuelta", formatearFecha(incidencia.fecha_resolucion));
  }

  detalle.append(cuerpo, propiedades);
  tarjeta.append(cabecera, detalle);
  return tarjeta;
}

function mostrarMisIncidencias() {
  const contenedor = document.getElementById("lista-mis-incidencias");
  const usuario = obtenerUsuarioSesion();

  contenedor.replaceChildren();

  if (!usuario) {
    return;
  }

  // Solo las incidencias del propio usuario, de la más reciente a la más antigua
  const propias = misIncidencias();

  if (propias.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "lista-vacia";
    vacio.textContent = "Todavía no has enviado ninguna solicitud.";
    contenedor.appendChild(vacio);
    return;
  }

  propias.forEach((incidencia) => {
    contenedor.appendChild(crearTarjetaIncidencia(incidencia, usuario));
  });

  const sinResultados = document.createElement("p");
  sinResultados.id = "lista-sin-resultados";
  sinResultados.className = "lista-vacia";
  sinResultados.textContent = "No hay incidencias con este filtro.";
  contenedor.appendChild(sinResultados);

  aplicarFiltroLista();
}

// Desplegar y plegar el detalle de una incidencia
document.getElementById("lista-mis-incidencias").addEventListener("click", function (event) {
  const boton = event.target.closest(".tarjeta-conmutador");
  if (!boton) {
    return;
  }
  const tarjeta = boton.closest(".tarjeta-incidencia");
  const abrir = boton.getAttribute("aria-expanded") !== "true";
  boton.setAttribute("aria-expanded", String(abrir));
  tarjeta.querySelector(".tarjeta-detalle").hidden = !abrir;
  if (abrir) {
    fichasAbiertas.add(tarjeta.dataset.codigo);
  } else {
    fichasAbiertas.delete(tarjeta.dataset.codigo);
  }
});

// Abre una incidencia concreta (desde Inicio, el buscador o las notificaciones)
function abrirIncidenciaPortal(codigo) {
  const tarjeta = document.getElementById("tarjeta-" + codigo);
  if (!tarjeta) {
    return;
  }
  document.getElementById("buscar-mis-incidencias").value = "";
  if (tarjeta.hidden) {
    elegirFiltroLista("todas");
  }
  fichasAbiertas.add(codigo);
  tarjeta.querySelector(".tarjeta-conmutador").setAttribute("aria-expanded", "true");
  tarjeta.querySelector(".tarjeta-detalle").hidden = false;

  if (vistaActual() !== "#mis-incidencias") {
    window.location.hash = "#mis-incidencias";
  }
  setTimeout(() => {
    tarjeta.scrollIntoView({ block: "start" });
    tarjeta.querySelector(".tarjeta-conmutador").focus({ preventScroll: true });
  }, 0);
}

Pompom.abrirIncidencia = abrirIncidenciaPortal;

// Mensaje pendiente de mostrar en una tarjeta tras volver a pintar la lista
let mensajeTarjeta = null;

function crearMensajeTarjeta(codigo) {
  const mensaje = document.createElement("p");
  mensaje.className = "mensaje-tarjeta";
  mensaje.setAttribute("role", "status");

  if (mensajeTarjeta && mensajeTarjeta.codigo === codigo) {
    mensaje.textContent = mensajeTarjeta.texto;
    mensaje.classList.add(mensajeTarjeta.tipo);
    mensajeTarjeta = null;
  }

  return mensaje;
}

// Comentarios públicos (nunca los internos) y formulario de respuesta
function crearBloqueConversacion(incidencia, usuario) {
  const bloque = document.createElement("div");
  bloque.className = "bloque-tarjeta";

  const titulo = document.createElement("h4");
  titulo.textContent = "Conversación con soporte";
  bloque.appendChild(titulo);

  const comentarios = comentariosDe(incidencia.codigo, false);

  if (comentarios.length) {
    const lista = document.createElement("ul");
    lista.className = "lista-conversacion";

    comentarios.forEach((comentario) => {
      const propio = comentario.autor_id === usuario.id;
      const elemento = document.createElement("li");
      if (propio) {
        elemento.classList.add("propio");
      }

      const meta = document.createElement("span");
      meta.className = "meta-comentario";
      meta.textContent =
        (propio ? "Tú" : nombreUsuarioPorId(comentario.autor_id) + " (soporte)") +
        " · " + formatearFecha(comentario.fecha);

      const texto = document.createElement("p");
      texto.textContent = comentario.texto;

      elemento.append(meta, texto);
      lista.appendChild(elemento);
    });

    bloque.appendChild(lista);
  } else {
    const vacio = document.createElement("p");
    vacio.textContent = "Todavía no hay mensajes.";
    bloque.appendChild(vacio);
  }

  // Solo se puede escribir mientras la incidencia sigue abierta
  if (!ESTADOS_FINALES.includes(incidencia.estado)) {
    const formulario = document.createElement("form");
    formulario.className = "form-tarjeta form-comentario-usuario";
    formulario.dataset.codigo = incidencia.codigo;

    const grupo = document.createElement("div");
    grupo.className = "form-group";

    const idCampo = "comentario-" + incidencia.codigo;
    const etiqueta = document.createElement("label");
    etiqueta.htmlFor = idCampo;
    etiqueta.textContent = "Añadir un mensaje para soporte";

    const campo = document.createElement("textarea");
    campo.id = idCampo;
    campo.name = "texto";
    campo.rows = 3;
    campo.maxLength = 1000;
    campo.required = true;

    grupo.append(etiqueta, campo);

    const boton = document.createElement("button");
    boton.type = "submit";
    boton.textContent = "Enviar mensaje";

    formulario.append(grupo, boton, crearMensajeTarjeta(incidencia.codigo));
    bloque.appendChild(formulario);
  }

  return bloque;
}

// Valoración: formulario si está resuelta, resumen si ya está valorada
function crearBloqueValoracion(incidencia) {
  if (incidencia.valoracion) {
    const bloque = document.createElement("div");
    bloque.className = "bloque-tarjeta";

    const titulo = document.createElement("h4");
    titulo.textContent = "Tu valoración";

    const nota = document.createElement("p");
    nota.textContent = incidencia.valoracion.puntuacion + " de 5" +
      (incidencia.valoracion.comentario ? " · " + incidencia.valoracion.comentario : "");

    bloque.append(titulo, nota);
    return bloque;
  }

  if (incidencia.estado !== "Resuelta") {
    return null;
  }

  const formulario = document.createElement("form");
  formulario.className = "bloque-tarjeta form-tarjeta form-valoracion";
  formulario.dataset.codigo = incidencia.codigo;

  const titulo = document.createElement("h4");
  titulo.textContent = "¿Qué tal ha ido?";

  const explicacion = document.createElement("p");
  explicacion.textContent =
    "Valora la atención recibida. Al enviar la valoración la incidencia se cierra.";

  const grupoNotas = document.createElement("fieldset");
  grupoNotas.className = "opciones-puntuacion";

  const leyenda = document.createElement("legend");
  leyenda.textContent = "Puntuación";
  grupoNotas.appendChild(leyenda);

  const textos = ["Muy mala", "Mala", "Correcta", "Buena", "Excelente"];
  textos.forEach((texto, indice) => {
    const etiqueta = document.createElement("label");
    const opcion = document.createElement("input");
    opcion.type = "radio";
    opcion.name = "puntuacion-" + incidencia.codigo;
    opcion.value = String(indice + 1);
    opcion.required = true;
    etiqueta.append(opcion, " " + (indice + 1) + " · " + texto);
    grupoNotas.appendChild(etiqueta);
  });

  const grupo = document.createElement("div");
  grupo.className = "form-group";

  const idCampo = "valoracion-" + incidencia.codigo;
  const etiqueta = document.createElement("label");
  etiqueta.htmlFor = idCampo;
  etiqueta.textContent = "Comentario (opcional)";

  const campo = document.createElement("textarea");
  campo.id = idCampo;
  campo.name = "comentario";
  campo.rows = 2;
  campo.maxLength = 500;

  grupo.append(etiqueta, campo);

  const boton = document.createElement("button");
  boton.type = "submit";
  boton.textContent = "Enviar valoración";

  formulario.append(titulo, explicacion, grupoNotas, grupo, boton,
    crearMensajeTarjeta(incidencia.codigo));
  return formulario;
}

// Un único escuchador para los formularios de todas las tarjetas
document
  .getElementById("lista-mis-incidencias")
  .addEventListener("submit", function (event) {
    const formulario = event.target;
    const codigo = formulario.dataset.codigo;
    const usuario = obtenerUsuarioSesion();

    if (!codigo || !usuario) {
      return;
    }

    event.preventDefault();

    let resultado = null;
    let textoOk = "";

    if (formulario.classList.contains("form-comentario-usuario")) {
      resultado = comentarioSolicitante(codigo, usuario.id, formulario.elements.texto.value);
      textoOk = "Mensaje enviado al equipo de soporte.";
    } else if (formulario.classList.contains("form-valoracion")) {
      const elegida = formulario.querySelector('input[type="radio"]:checked');
      resultado = valorarIncidencia(
        codigo,
        usuario.id,
        elegida ? elegida.value : "",
        formulario.elements.comentario.value,
      );
      textoOk = "¡Gracias por tu valoración! La incidencia queda cerrada.";
    } else {
      return;
    }

    if (!resultado.ok) {
      const mensaje = formulario.querySelector(".mensaje-tarjeta");
      mensaje.textContent = resultado.error;
      mensaje.className = "mensaje-tarjeta error";
      return;
    }

    mensajeTarjeta = { codigo: codigo, texto: textoOk, tipo: "ok" };
    mostrarMisIncidencias();

    // Tras valorar ya no hay formulario: el aviso se muestra en la lista
    if (mensajeTarjeta) {
      mensajeTarjeta = null;
      const contenedor = document.getElementById("lista-mis-incidencias");
      const aviso = document.createElement("p");
      aviso.className = "mensaje-tarjeta ok";
      aviso.setAttribute("role", "status");
      aviso.textContent = textoOk;
      contenedor.prepend(aviso);
    }
  });
// ==========================================
// CARGA INICIAL
// ==========================================

mostrarMisIncidencias();
mostrarVista();

// La primera vez los datos de demostración llegan después: se repinta
inicializarDatosDemo().then(() => {
  pintarMisEquipos();
  mostrarMisIncidencias();
  if (vistaActual() === "#inicio") {
    pintarInicio();
  }
});
