// ==========================================
// INFORMES (panel de soporte)
// Estadísticas calculadas con los datos reales del sistema, filtrables por
// fecha de creación y exportables a CSV. Requiere datos.js y equipo-ui.js.
// ==========================================

const campoDesde = document.getElementById("inf-desde");
const campoHasta = document.getElementById("inf-hasta");
const contenedorInformes = document.getElementById("informes");

// Datos de cada bloque, para exportarlos tal como se ven
const bloquesInforme = {};

// ---------- Cálculos ----------

function porcentaje(parte, total) {
    if (!total) return "—";
    return Math.round((parte / total) * 100) + " % (" + parte + " de " + total + ")";
}

function decimal(valor) {
    return valor.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Tiempo medio entre creación y resolución de las incidencias finalizadas
function tiempoMedioResolucion(lista) {
    const tiempos = lista
        .filter(i => ESTADOS_FINALES.includes(i.estado) && i.fecha_resolucion)
        .map(i => new Date(i.fecha_resolucion) - new Date(i.fecha_creacion))
        .filter(ms => ms >= 0);
    if (!tiempos.length) return "—";
    return duracionTexto(tiempos.reduce((a, b) => a + b, 0) / tiempos.length);
}

// Cumplimiento de un SLA entre las incidencias cuyo plazo ya se ha decidido
function cumplimiento(lista, calcular) {
    const claves = lista.map(i => calcular(i).clave);
    const cumplidos = claves.filter(c => c === "cumplido").length;
    const decididos = cumplidos + claves.filter(c => c === "incumplido").length;
    return porcentaje(cumplidos, decididos);
}

function satisfaccion(lista) {
    const notas = lista.filter(i => i.valoracion).map(i => i.valoracion.puntuacion);
    if (!notas.length) return "—";
    const media = notas.reduce((a, b) => a + b, 0) / notas.length;
    return decimal(media) + " / 5 (" + notas.length + (notas.length === 1 ? " valoración)" : " valoraciones)");
}

function abiertas(lista) {
    return lista.filter(i => !ESTADOS_FINALES.includes(i.estado)).length;
}

function finalizadas(lista) {
    return lista.filter(i => ESTADOS_FINALES.includes(i.estado)).length;
}

// Incidencias creadas dentro del periodo elegido (fechas locales, «hasta» incluido)
function incidenciasDelPeriodo() {
    const desde = campoDesde.value ? new Date(campoDesde.value + "T00:00:00") : null;
    const hasta = campoHasta.value ? new Date(campoHasta.value + "T00:00:00") : null;
    if (hasta) hasta.setDate(hasta.getDate() + 1);
    return obtenerIncidenciasDatos().filter(i => {
        const fecha = new Date(i.fecha_creacion);
        return (!desde || fecha >= desde) && (!hasta || fecha < hasta);
    });
}

// ---------- Bloques del informe ----------
// Cada bloque devuelve { titulo, descripcion, cabeceras, filas }

function bloqueIndicadores(lista) {
    const conSLA = lista.filter(tieneSLA);
    return {
        titulo: "Indicadores generales",
        cabeceras: ["Indicador", "Valor"],
        filas: [
            ["Incidencias registradas", lista.length],
            ["Avisos de proveedor incluidos", lista.filter(i => i.tipo === "aviso_proveedor").length],
            ["Abiertas", abiertas(lista)],
            ["Resueltas o cerradas", finalizadas(lista)],
            ["Tiempo medio de resolución", tiempoMedioResolucion(lista)],
            ["SLA de asignación cumplido", cumplimiento(conSLA, slaAsignacion)],
            ["SLA de resolución cumplido", cumplimiento(conSLA, slaResolucion)],
            ["Abiertas con SLA vencido", conSLA.filter(i => slaResolucion(i).clave === "vencido").length],
            ["Reabiertas por el solicitante", porcentaje(lista.filter(i => i.reaperturas > 0).length, lista.length)],
            ["Satisfacción media", satisfaccion(lista)]
        ]
    };
}

function bloquePorArea(lista) {
    return {
        titulo: "Por área",
        cabeceras: ["Área", "Total", "Abiertas", "Resueltas o cerradas", "Tiempo medio de resolución", "SLA de resolución cumplido"],
        filas: Object.keys(NOMBRES_AREAS_DATOS)
            .map(area => {
                const deArea = lista.filter(i => i.area === area);
                return [nombreAreaDatos(area), deArea.length, abiertas(deArea), finalizadas(deArea),
                    tiempoMedioResolucion(deArea), cumplimiento(deArea.filter(tieneSLA), slaResolucion)];
            })
            .filter(fila => fila[1] > 0)
    };
}

function bloquePorPrioridad(lista) {
    return {
        titulo: "Por prioridad",
        cabeceras: ["Prioridad", "Total", "Abiertas", "Tiempo medio de resolución", "SLA de resolución cumplido", "Abiertas con SLA vencido"],
        filas: PRIORIDADES.map(prioridad => {
            const dePrioridad = lista.filter(i => i.prioridad === prioridad);
            const conSLA = dePrioridad.filter(tieneSLA);
            return [prioridad, dePrioridad.length, abiertas(dePrioridad), tiempoMedioResolucion(dePrioridad),
                cumplimiento(conSLA, slaResolucion), conSLA.filter(i => slaResolucion(i).clave === "vencido").length];
        })
    };
}

function bloquePorTecnico(lista) {
    return {
        titulo: "Por técnico",
        descripcion: "La carga actual no depende del periodo. Resueltas, tiempo y valoración se calculan con las incidencias del periodo que tiene asignadas.",
        cabeceras: ["Técnico", "Nivel", "Carga actual", "Asignadas en el periodo", "Resueltas o cerradas", "Tiempo medio de resolución", "Valoración media"],
        filas: obtenerTecnicos(false).map(t => {
            const suyas = lista.filter(i => i.tecnico_asignado_id === t.id);
            return [t.nombre_completo + (t.activo ? "" : " (inactivo)"), t.nivel_soporte || "—",
                cargaDeTecnico(t.id) + " / " + (t.max_tickets || 0), suyas.length, finalizadas(suyas),
                tiempoMedioResolucion(suyas), satisfaccion(suyas)];
        })
    };
}

function bloqueEquipos(lista) {
    const cuenta = {};
    lista.forEach(i => {
        const codigo = normalizarCodigoEquipo(i.equipo_codigo);
        if (!codigo) return;
        cuenta[codigo] = cuenta[codigo] || [];
        cuenta[codigo].push(i);
    });
    return {
        titulo: "Equipos con más incidencias",
        descripcion: "Los 10 equipos con más incidencias del periodo.",
        cabeceras: ["Equipo", "Descripción", "Incidencias", "Abiertas"],
        filas: Object.keys(cuenta)
            .sort((a, b) => cuenta[b].length - cuenta[a].length || a.localeCompare(b, "es", { numeric: true }))
            .slice(0, 10)
            .map(codigo => [codigo, descripcionEquipo(codigo).split(" · ").slice(1).join(" · ") || "No está en el inventario",
                cuenta[codigo].length, abiertas(cuenta[codigo])])
    };
}

// Calidad de la resolución: ¿se cierran de verdad o en falso?
function bloqueCalidad(lista) {
    const resueltasAlgunaVez = lista.filter(i => ESTADOS_FINALES.includes(i.estado) || i.reaperturas > 0);
    const cerradas = lista.filter(i => i.estado === "Cerrada");
    return {
        titulo: "Calidad de la resolución",
        descripcion: "Una reapertura es una incidencia que se dio por resuelta y el solicitante dijo que seguía pasando.",
        cabeceras: ["Indicador", "Valor"],
        filas: [
            ["Resueltas alguna vez", resueltasAlgunaVez.length],
            ["Reabiertas al menos una vez", porcentaje(lista.filter(i => i.reaperturas > 0).length, resueltasAlgunaVez.length)],
            ["Reaperturas en total", lista.reduce((n, i) => n + (i.reaperturas || 0), 0)],
            ["Cerradas con confirmación del solicitante", porcentaje(cerradas.filter(i => i.confirmada_por_usuario || i.valoracion).length, cerradas.length)],
            ["Cerradas automáticamente (sin respuesta)", porcentaje(cerradas.filter(i => i.cierre_automatico).length, cerradas.length)],
            ["Esperando confirmación ahora", lista.filter(i => i.estado === "Resuelta").length],
            ["Escaladas", lista.filter(i => (i.traspasos || []).length).length],
            ["Escalados devueltos por no proceder", lista.reduce((n, i) => n + (i.traspasos || []).filter(t => t.devolucion).length, 0)]
        ]
    };
}

// Qué problemas se repiten: indica qué artículos de conocimiento hacen falta
function bloquePlantillas(lista) {
    const desde = campoDesde.value ? new Date(campoDesde.value + "T00:00:00") : null;
    const hasta = campoHasta.value ? new Date(campoHasta.value + "T00:00:00") : null;
    if (hasta) hasta.setDate(hasta.getDate() + 1);
    const autoservicio = obtenerAutoservicio().filter(a => {
        const f = new Date(a.fecha);
        return (!desde || f >= desde) && (!hasta || f < hasta);
    });
    const articulos = obtenerArticulos(false);
    const filas = obtenerPlantillas(true).map(p => {
        const deP = lista.filter(i => i.plantilla_id === p.id);
        const resueltasSolas = autoservicio.filter(a => a.plantilla_id === p.id).length;
        const conArticulo = articulos.filter(a => a.plantilla_id === p.id).length;
        return [p.titulo + (p.activa ? "" : " (desactivada)"), deP.length, resueltasSolas,
            porcentaje(deP.filter(i => i.reaperturas > 0).length, deP.length), conArticulo || "Ninguno"];
    }).filter(f => f[1] > 0 || f[2] > 0).sort((a, b) => b[1] - a[1]);
    filas.push(["Sin plantilla («Otro problema»)", lista.filter(i => !i.plantilla_id && i.tipo !== "aviso_proveedor").length,
        autoservicio.filter(a => !a.plantilla_id).length, "—", "—"]);
    return {
        titulo: "Problemas frecuentes",
        descripcion: "Incidencias por plantilla y problemas que el usuario resolvió solo con los pasos del portal («Esto lo ha resuelto»).",
        cabeceras: ["Plantilla", "Incidencias", "Resueltos sin incidencia", "Reabiertas", "Artículos"],
        filas: filas
    };
}

function bloquePorSemana(lista) {
    return {
        titulo: "Por semana",
        descripcion: "Incidencias creadas cada semana (de lunes a domingo). Es la tabla de la gráfica de columnas.",
        cabeceras: ["Semana del", "Incidencias creadas"],
        filas: semanasDe(lista).map(s => [formatearFecha(s.inicio.toISOString()), s.total])
    };
}

// ---------- Pintado ----------

function crearTablaInforme(bloque) {
    const tabla = document.createElement("table");
    tabla.className = "tabla-informe";

    const cabecera = document.createElement("thead");
    const filaCabecera = document.createElement("tr");
    bloque.cabeceras.forEach(texto => {
        const th = document.createElement("th");
        th.scope = "col";
        th.textContent = texto;
        filaCabecera.appendChild(th);
    });
    cabecera.appendChild(filaCabecera);

    const cuerpo = document.createElement("tbody");
    bloque.filas.forEach(fila => {
        const tr = document.createElement("tr");
        fila.forEach((valor, indice) => {
            const celda = document.createElement(indice === 0 ? "th" : "td");
            if (indice === 0) celda.scope = "row";
            celda.textContent = valor;
            tr.appendChild(celda);
        });
        cuerpo.appendChild(tr);
    });

    tabla.append(cabecera, cuerpo);
    return tabla;
}

function pintarInformes() {
    if (campoDesde.value && campoHasta.value && campoDesde.value > campoHasta.value) {
        document.getElementById("inf-periodo").textContent = "La fecha «desde» es posterior a «hasta».";
        contenedorInformes.replaceChildren();
        return;
    }

    const lista = incidenciasDelPeriodo();
    document.getElementById("inf-periodo").textContent =
        (campoDesde.value || campoHasta.value
            ? "Incidencias creadas " +
            (campoDesde.value ? "desde el " + formatearFecha(campoDesde.value + "T00:00:00") + " " : "") +
            (campoHasta.value ? "hasta el " + formatearFecha(campoHasta.value + "T00:00:00") + " " : "")
            : "Todo el periodo: ") +
        "(" + lista.length + " incidencias). Tiempos en horas naturales.";

    const bloques = {
        indicadores: bloqueIndicadores(lista),
        semanas: bloquePorSemana(lista),
        areas: bloquePorArea(lista),
        prioridades: bloquePorPrioridad(lista),
        tecnicos: bloquePorTecnico(lista),
        calidad: bloqueCalidad(lista),
        plantillas: bloquePlantillas(lista),
        equipos: bloqueEquipos(lista)
    };

    contenedorInformes.replaceChildren();

    Object.keys(bloques).forEach(clave => {
        const bloque = bloques[clave];
        bloquesInforme[clave] = bloque;

        const seccion = document.createElement("section");
        seccion.className = "bloque-informe";

        const cabecera = document.createElement("div");
        cabecera.className = "admin-cabecera-seccion";
        const titulo = document.createElement("h3");
        titulo.textContent = bloque.titulo;
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "btn-secundario";
        boton.dataset.exportar = clave;
        boton.textContent = "Exportar CSV";
        boton.setAttribute("aria-label", "Exportar «" + bloque.titulo + "» a CSV");
        cabecera.append(titulo, boton);
        seccion.appendChild(cabecera);

        if (bloque.descripcion) {
            const descripcion = document.createElement("p");
            descripcion.className = "texto-suave";
            descripcion.textContent = bloque.descripcion;
            seccion.appendChild(descripcion);
        }

        if (bloque.filas.length) {
            const envoltorio = document.createElement("div");
            envoltorio.className = "tabla-contenedor";
            envoltorio.appendChild(crearTablaInforme(bloque));
            seccion.appendChild(envoltorio);
        } else {
            const vacio = document.createElement("p");
            vacio.className = "texto-suave";
            vacio.textContent = "Sin datos en este periodo.";
            seccion.appendChild(vacio);
            boton.disabled = true;
        }

        contenedorInformes.appendChild(seccion);
    });

    // Cifras y gráficas encima de las tablas (graficos-informes.js)
    if (lista.length) {
        pintarGraficosInformes(contenedorInformes, lista, bloques.indicadores.filas);
    }
}

// ---------- Eventos ----------

contenedorInformes.addEventListener("click", function (event) {
    const boton = event.target.closest("button[data-exportar]");
    if (!boton) return;
    const bloque = bloquesInforme[boton.dataset.exportar];
    const nombre = "informe_" + boton.dataset.exportar +
        (campoDesde.value ? "_desde_" + campoDesde.value : "") +
        (campoHasta.value ? "_hasta_" + campoHasta.value : "");
    descargarCSV(nombre, bloque.cabeceras, bloque.filas);
});

campoDesde.addEventListener("change", pintarInformes);
campoHasta.addEventListener("change", pintarInformes);
document.getElementById("inf-todo").addEventListener("click", function () {
    campoDesde.value = "";
    campoHasta.value = "";
    pintarInformes();
});

// Se recalcula cada vez que se abre la vista «Informes» (responsable.js)
