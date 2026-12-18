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
    "Puedes seguir su estado en «Mis incidencias».";

  const botonCopiar = document.createElement("button");
  botonCopiar.type = "button";
  botonCopiar.textContent = "Copiar código";

  botonCopiar.addEventListener("click", function () {
    navigator.clipboard
      .writeText(incidencia.codigo)
      .then(() => {
        botonCopiar.textContent = "¡Copiado!";
      })
      .catch(() => {
        botonCopiar.textContent = "No se pudo copiar";
      });
  });

  contenedor.append(titulo, codigo, resumen, aviso, botonCopiar);
  contenedor.hidden = false;
  contenedor.scrollIntoView({ behavior: "smooth", block: "center" });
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
  // Nombre en la cabecera
  document.getElementById("nombre-usuario").textContent =
    usuarioActual.nombre_completo;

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

// ==========================================
// MENÚ MÓVIL
// ==========================================

const botonMenu = document.getElementById("btn-menu");
const menuPrincipal = document.getElementById("menu-principal");

function cerrarMenu() {
  menuPrincipal.classList.remove("abierto");
  botonMenu.setAttribute("aria-expanded", "false");
  botonMenu.setAttribute("aria-label", "Abrir menú");
}

botonMenu.addEventListener("click", function () {
  const abierto = menuPrincipal.classList.toggle("abierto");

  botonMenu.setAttribute("aria-expanded", String(abierto));
  botonMenu.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
});

// Al pulsar un enlace del menú, se cierra
menuPrincipal.addEventListener("click", function (event) {
  if (event.target.closest("a")) {
    cerrarMenu();
  }
});

// Con Escape, se cierra
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    cerrarMenu();
  }
});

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

formularioIncidencia.addEventListener("submit", function (event) {
  event.preventDefault();

  const area = document.getElementById("area").value;
  const prioridad = document.getElementById("prioridad").value;
  const equipoElegido = document.getElementById("equipo_codigo").value;
  const titulo = document.getElementById("titulo").value.trim();
  const descripcion = document.getElementById("descripcion").value.trim();

  const usuario = obtenerUsuarioSesion();

  if (!usuario) {
    alert("Tu sesión ha caducado. Vuelve a iniciar sesión.");
    window.location.replace("login.html");
    return;
  }

  if (!area || !prioridad || !titulo || !descripcion) {
    alert("Por favor, completa todos los campos obligatorios.");
    return;
  }

  if (titulo.length > 150 || descripcion.length > 4000) {
    alert("El asunto admite 150 caracteres y la descripción 4000.");
    return;
  }

  // Solo equipos del inventario asignados a esta persona (o ninguno)
  const equipoValido = validarEquipoIncidencia(equipoElegido, usuario.id);
  if (!equipoValido.ok) {
    alert(equipoValido.error);
    pintarMisEquipos();
    return;
  }
  const equipoCodigo = equipoValido.codigo;

  // Validación en el momento del envío (el desplegable ya se limita,
  // pero no hay que fiarse solo de la interfaz)
  if (usuario.rol === "cliente" && !["software", "cuentas"].includes(area)) {
    alert("Tu tipo de cuenta no puede crear incidencias de esta área.");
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

    // Mostrar confirmación
    mostrarConfirmacion(nuevaIncidencia);

    // Actualizar la lista de mis incidencias
    mostrarMisIncidencias();

    // Limpiar el formulario
    formularioIncidencia.reset();
    pintarMisEquipos();
  } catch (error) {
    console.error("Error al guardar la incidencia:", error);
    alert("No se ha podido guardar la solicitud. Inténtalo de nuevo.");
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

function crearLinea(etiqueta, valor) {
  const linea = document.createElement("p");
  const negrita = document.createElement("strong");

  negrita.textContent = etiqueta + ": ";
  linea.append(negrita, valor);

  return linea;
}

function mostrarMisIncidencias() {
  const contenedor = document.getElementById("lista-mis-incidencias");
  const usuario = obtenerUsuarioSesion();

  contenedor.replaceChildren();

  if (!usuario) {
    return;
  }

  // Solo las incidencias del propio usuario, de la más reciente a la más antigua
  const propias = obtenerIncidencias()
    .filter((incidencia) => incidencia.usuario_id === usuario.id)
    .sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));

  if (propias.length === 0) {
    const vacio = document.createElement("p");
    vacio.textContent = "Todavía no has enviado ninguna solicitud.";
    contenedor.appendChild(vacio);
    return;
  }

  propias.forEach((incidencia) => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "tarjeta-incidencia";

    const cabecera = document.createElement("div");
    cabecera.className = "tarjeta-incidencia-cabecera";

    const titulo = document.createElement("h3");
    titulo.textContent = incidencia.codigo + " · " + incidencia.titulo;

    const estado = document.createElement("span");
    estado.className = "etiqueta-estado";
    estado.textContent = incidencia.estado;

    // Clases de los 8 estados, definidas en datos.js
    if (CLASES_ESTADO[incidencia.estado]) {
      estado.classList.add(CLASES_ESTADO[incidencia.estado]);
    }

    cabecera.append(titulo, estado);

    tarjeta.append(
      cabecera,
      crearLinea("Área", nombreArea(incidencia.area)),
      crearLinea("Prioridad", incidencia.prioridad),
      crearLinea("Enviada", formatearFecha(incidencia.fecha_creacion)),
    );

    // Fecha objetivo calculada con el SLA de su prioridad (no se muestra en las cerradas)
    if (!ESTADOS_FINALES.includes(incidencia.estado)) {
      const sla = slaResolucion(incidencia);
      if (sla.limite) {
        tarjeta.appendChild(crearLinea(
          "Resolución prevista antes del",
          formatearFecha(sla.limite.toISOString()) +
            (sla.clave === "vencido"
              ? " (el plazo objetivo ha pasado; seguimos trabajando en ella)"
              : ""),
        ));
      }
    }

    tarjeta.appendChild(crearLinea("Descripción", incidencia.descripcion));

    // Nunca se muestran las notas internas
    if (incidencia.respuesta_soporte) {
      const respuesta = crearLinea(
        "Respuesta del soporte",
        incidencia.respuesta_soporte,
      );
      respuesta.classList.add("respuesta-soporte");
      tarjeta.appendChild(respuesta);
    }

    if (incidencia.estado === "Pendiente del usuario") {
      const aviso = document.createElement("p");
      aviso.className = "aviso-espera-usuario";
      aviso.textContent =
        "El equipo de soporte necesita más información. Respóndele en la conversación de abajo.";
      tarjeta.appendChild(aviso);
    }

    tarjeta.appendChild(crearBloqueConversacion(incidencia, usuario));

    const bloqueValoracion = crearBloqueValoracion(incidencia);
    if (bloqueValoracion) {
      tarjeta.appendChild(bloqueValoracion);
    }

    contenedor.appendChild(tarjeta);
  });

}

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
// CARGA INICIAL DE MIS INCIDENCIAS
// ==========================================

mostrarMisIncidencias();
