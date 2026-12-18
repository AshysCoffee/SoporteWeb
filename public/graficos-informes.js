// ==========================================
// GRÁFICAS DE LA PESTAÑA «INFORMES» (panel de soporte)
// SVG propio, sin librerías externas. Cada gráfica tiene debajo su tabla
// (la que ya pinta informes.js), así que ningún dato depende solo del color
// o del ratón. Los nombres se insertan siempre con textContent.
// ==========================================

const SVG_NS = "http://www.w3.org/2000/svg";

// Colores validados (categóricos, sobre el papel #FFFCF7): pino y terracota
const COLOR_SERIE_1 = "#118266";   // Pino (blanco encima: 4,8:1)
const COLOR_SERIE_2 = "#c4532a";   // Terracota (blanco encima: 4,6:1)
const COLOR_REJILLA = "#E6D9C6";
const COLOR_BASE = "#B8A48F";
const COLOR_TEXTO = "#2B211A";
const COLOR_TEXTO_SUAVE = "#6E5C4D";

function elementoSVG(nombre, atributos) {
    const el = document.createElementNS(SVG_NS, nombre);
    Object.keys(atributos || {}).forEach(clave => el.setAttribute(clave, atributos[clave]));
    return el;
}

function textoSVG(texto, atributos) {
    const el = elementoSVG("text", Object.assign({ fill: COLOR_TEXTO_SUAVE, "font-size": 12 }, atributos));
    el.textContent = texto;
    return el;
}

// Rectángulo con las esquinas redondeadas solo en el extremo del dato
// (arriba en columnas, a la derecha en barras); recto junto a la línea base.
function barraRedondeada(x, y, ancho, alto, radio, extremo) {
    const r = Math.max(0, Math.min(radio, ancho / 2, alto / 2));
    let d;
    if (extremo === "arriba") {
        d = "M" + x + "," + (y + alto) + "V" + (y + r) + "Q" + x + "," + y + " " + (x + r) + "," + y +
            "H" + (x + ancho - r) + "Q" + (x + ancho) + "," + y + " " + (x + ancho) + "," + (y + r) +
            "V" + (y + alto) + "Z";
    } else if (extremo === "derecha") {
        d = "M" + x + "," + y + "H" + (x + ancho - r) + "Q" + (x + ancho) + "," + y + " " + (x + ancho) + "," + (y + r) +
            "V" + (y + alto - r) + "Q" + (x + ancho) + "," + (y + alto) + " " + (x + ancho - r) + "," + (y + alto) +
            "H" + x + "Z";
    } else {
        d = "M" + x + "," + y + "H" + (x + ancho) + "V" + (y + alto) + "H" + x + "Z";
    }
    return elementoSVG("path", { d: d });
}

// Máximo «redondo» del eje y su paso: 0, 2, 4, 6...
function escalaEje(maximo) {
    if (maximo <= 0) return { max: 1, paso: 1 };
    const pasos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
    const paso = pasos.find(p => maximo / p <= 5) || Math.ceil(maximo / 5);
    return { max: Math.ceil(maximo / paso) * paso, paso: paso };
}

// ---------- Tooltip compartido (ratón y teclado) ----------

function crearTooltip(contenedor) {
    const tip = document.createElement("div");
    tip.className = "grafico-tooltip";
    tip.setAttribute("role", "status");
    tip.hidden = true;
    contenedor.appendChild(tip);
    return tip;
}

// filas: [{ valor, etiqueta, color }]
function mostrarTooltip(tip, contenedor, marca, titulo, filas) {
    tip.replaceChildren();
    const cabecera = document.createElement("p");
    cabecera.className = "grafico-tooltip-titulo";
    cabecera.textContent = titulo;
    tip.appendChild(cabecera);
    filas.forEach(f => {
        const fila = document.createElement("p");
        fila.className = "grafico-tooltip-fila";
        if (f.color) {
            const clave = document.createElement("span");
            clave.className = "grafico-clave-linea";
            clave.style.backgroundColor = f.color;
            fila.appendChild(clave);
        }
        const valor = document.createElement("strong");
        valor.textContent = f.valor;
        const etiqueta = document.createElement("span");
        etiqueta.textContent = f.etiqueta;
        fila.append(valor, etiqueta);
        tip.appendChild(fila);
    });
    tip.hidden = false;

    const caja = contenedor.getBoundingClientRect();
    const m = marca.getBoundingClientRect();
    let x = m.left - caja.left + m.width / 2 - tip.offsetWidth / 2;
    x = Math.max(0, Math.min(x, caja.width - tip.offsetWidth));
    let y = m.top - caja.top - tip.offsetHeight - 8;
    if (y < 0) y = m.bottom - caja.top + 8;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
}

function activarTooltip(marca, tip, contenedor, titulo, filas) {
    marca.setAttribute("tabindex", "0");
    marca.setAttribute("role", "img");
    marca.setAttribute("aria-label", titulo + ": " + filas.map(f => f.valor + " " + f.etiqueta).join(", "));
    const mostrar = () => { marca.classList.add("activa"); mostrarTooltip(tip, contenedor, marca, titulo, filas); };
    const ocultar = () => { marca.classList.remove("activa"); tip.hidden = true; };
    marca.addEventListener("pointerenter", mostrar);
    marca.addEventListener("focus", mostrar);
    marca.addEventListener("pointerleave", ocultar);
    marca.addEventListener("blur", ocultar);
}

function crearTarjetaGrafico(titulo, subtitulo) {
    const tarjeta = document.createElement("figure");
    tarjeta.className = "grafico-tarjeta";
    const cabecera = document.createElement("figcaption");
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.className = "texto-suave";
    p.textContent = subtitulo;
    cabecera.append(h, p);
    const lienzo = document.createElement("div");
    lienzo.className = "grafico-lienzo";
    tarjeta.append(cabecera, lienzo);
    return { tarjeta: tarjeta, lienzo: lienzo };
}

// ---------- Columnas: incidencias creadas por semana ----------

function lunesDe(fecha) {
    const d = new Date(fecha);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
}

function semanasDe(lista) {
    if (!lista.length) return [];
    const fechas = lista.map(i => new Date(i.fecha_creacion)).filter(d => !isNaN(d));
    const inicio = lunesDe(new Date(Math.min.apply(null, fechas)));
    const fin = lunesDe(new Date(Math.max.apply(null, fechas)));
    const semanas = [];
    for (let d = new Date(inicio); d <= fin; d.setDate(d.getDate() + 7)) {
        semanas.push({ inicio: new Date(d), total: 0 });
    }
    fechas.forEach(f => {
        const s = semanas.find(x => x.inicio.getTime() === lunesDe(f).getTime());
        if (s) s.total++;
    });
    return semanas;
}

function fechaEje(d) {
    return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
}

function graficoSemanas(lista, ancho) {
    const { tarjeta, lienzo } = crearTarjetaGrafico("Incidencias creadas por semana",
        "Semanas de lunes a domingo del periodo elegido.");
    const semanas = semanasDe(lista);
    if (!semanas.length) {
        lienzo.appendChild(Object.assign(document.createElement("p"), { className: "texto-suave", textContent: "Sin datos en este periodo." }));
        return tarjeta;
    }

    const alto = 220, margen = { arriba: 20, derecha: 8, abajo: 28, izquierda: 32 };
    const zonaAncho = ancho - margen.izquierda - margen.derecha;
    const zonaAlto = alto - margen.arriba - margen.abajo;
    const escala = escalaEje(Math.max.apply(null, semanas.map(s => s.total)));
    const y = v => margen.arriba + zonaAlto - (v / escala.max) * zonaAlto;
    const banda = zonaAncho / semanas.length;
    const anchoBarra = Math.min(24, banda * 0.6);

    const svg = elementoSVG("svg", { width: ancho, height: alto, viewBox: "0 0 " + ancho + " " + alto, "aria-hidden": "false" });
    svg.setAttribute("aria-label", "Columnas: incidencias creadas por semana. Los datos están en la tabla «Por semana».");

    for (let v = 0; v <= escala.max; v += escala.paso) {
        svg.appendChild(elementoSVG("line", { x1: margen.izquierda, x2: ancho - margen.derecha, y1: y(v), y2: y(v),
            stroke: v === 0 ? COLOR_BASE : COLOR_REJILLA, "stroke-width": 1, "shape-rendering": "crispEdges" }));
        svg.appendChild(textoSVG(String(v), { x: margen.izquierda - 8, y: y(v) + 4, "text-anchor": "end", class: "cifras" }));
    }

    const tip = crearTooltip(lienzo);
    const cadaCuantas = Math.ceil(semanas.length / Math.max(1, Math.floor(zonaAncho / 64)));
    const maxTotal = Math.max.apply(null, semanas.map(s => s.total));

    semanas.forEach((s, i) => {
        const cx = margen.izquierda + banda * i + banda / 2;
        const grupo = elementoSVG("g", { class: "grafico-marca" });
        // Zona sensible más grande que la barra
        grupo.appendChild(elementoSVG("rect", { x: cx - banda / 2, y: margen.arriba, width: banda, height: zonaAlto, fill: "transparent" }));
        if (s.total > 0) {
            const barra = barraRedondeada(cx - anchoBarra / 2, y(s.total), anchoBarra, y(0) - y(s.total), 4, "arriba");
            barra.setAttribute("fill", COLOR_SERIE_1);
            grupo.appendChild(barra);
        }
        // Valor solo en la semana con más incidencias y en la última
        if (s.total > 0 && (s.total === maxTotal || i === semanas.length - 1)) {
            grupo.appendChild(textoSVG(String(s.total), { x: cx, y: y(s.total) - 6, "text-anchor": "middle", fill: COLOR_TEXTO, "font-weight": 700 }));
        }
        if (i % cadaCuantas === 0) {
            grupo.appendChild(textoSVG(fechaEje(s.inicio), { x: cx, y: alto - 8, "text-anchor": "middle" }));
        }
        svg.appendChild(grupo);
        const finSemana = new Date(s.inicio);
        finSemana.setDate(finSemana.getDate() + 6);
        activarTooltip(grupo, tip, lienzo, "Semana del " + fechaEje(s.inicio) + " al " + fechaEje(finSemana),
            [{ valor: String(s.total), etiqueta: s.total === 1 ? "incidencia creada" : "incidencias creadas", color: COLOR_SERIE_1 }]);
    });

    lienzo.insertBefore(svg, tip);
    return tarjeta;
}

// ---------- Barras apiladas: abiertas y resueltas por área ----------

function graficoAreas(lista, ancho) {
    const { tarjeta, lienzo } = crearTarjetaGrafico("Incidencias por área",
        "Abiertas frente a resueltas o cerradas, en el periodo elegido.");
    const filas = Object.keys(NOMBRES_AREAS_DATOS)
        .map(area => {
            const deArea = lista.filter(i => i.area === area);
            const abiertas = deArea.filter(i => !ESTADOS_FINALES.includes(i.estado)).length;
            return { nombre: nombreAreaDatos(area), abiertas: abiertas, finalizadas: deArea.length - abiertas, total: deArea.length };
        })
        .filter(f => f.total > 0)
        .sort((a, b) => b.total - a.total);

    if (!filas.length) {
        lienzo.appendChild(Object.assign(document.createElement("p"), { className: "texto-suave", textContent: "Sin datos en este periodo." }));
        return tarjeta;
    }

    // Leyenda: dos series
    const leyenda = document.createElement("ul");
    leyenda.className = "grafico-leyenda";
    [["Abiertas", COLOR_SERIE_1], ["Resueltas o cerradas", COLOR_SERIE_2]].forEach(par => {
        const li = document.createElement("li");
        const muestra = document.createElement("span");
        muestra.className = "grafico-muestra";
        muestra.style.backgroundColor = par[1];
        li.append(muestra, document.createTextNode(par[0]));
        leyenda.appendChild(li);
    });
    lienzo.appendChild(leyenda);

    const etiquetaAncho = Math.min(190, ancho * 0.36);
    const altoFila = 34, grosor = 20, margenDerecho = 36;
    const alto = filas.length * altoFila + 4;
    const zonaAncho = ancho - etiquetaAncho - margenDerecho;
    const max = Math.max.apply(null, filas.map(f => f.total));
    const x = v => (v / max) * zonaAncho;

    const svg = elementoSVG("svg", { width: ancho, height: alto, viewBox: "0 0 " + ancho + " " + alto });
    svg.setAttribute("aria-label", "Barras apiladas: incidencias abiertas y resueltas por área. Los datos están en la tabla «Por área».");
    svg.appendChild(elementoSVG("line", { x1: etiquetaAncho, x2: etiquetaAncho, y1: 0, y2: alto, stroke: COLOR_BASE, "stroke-width": 1, "shape-rendering": "crispEdges" }));

    const tip = crearTooltip(lienzo);
    // Cabe el número dentro del segmento? (aprox. 7,5 px por cifra + aire)
    const cabe = (texto, anchoSegmento) => anchoSegmento >= texto.length * 7.5 + 12;

    filas.forEach((f, i) => {
        const yFila = i * altoFila + (altoFila - grosor) / 2;
        svg.appendChild(textoSVG(f.nombre, { x: etiquetaAncho - 10, y: yFila + grosor / 2 + 4, "text-anchor": "end", fill: COLOR_TEXTO }));

        const segmentos = [
            { valor: f.abiertas, color: COLOR_SERIE_1, etiqueta: "abiertas", texto: "#FFFFFF" },
            { valor: f.finalizadas, color: COLOR_SERIE_2, etiqueta: "resueltas o cerradas", texto: "#FFFFFF" }
        ].filter(s => s.valor > 0);

        let inicio = etiquetaAncho;
        segmentos.forEach((s, j) => {
            const ultimo = j === segmentos.length - 1;
            // Hueco de 2 px del color del fondo entre segmentos
            const anchoSeg = Math.max(1, x(s.valor) - (ultimo ? 0 : 2));
            const grupo = elementoSVG("g", { class: "grafico-marca" });
            grupo.appendChild(elementoSVG("rect", { x: inicio, y: i * altoFila, width: x(s.valor), height: altoFila, fill: "transparent" }));
            const barra = barraRedondeada(inicio, yFila, anchoSeg, grosor, 4, ultimo ? "derecha" : "ninguno");
            barra.setAttribute("fill", s.color);
            grupo.appendChild(barra);
            if (cabe(String(s.valor), anchoSeg)) {
                grupo.appendChild(textoSVG(String(s.valor), { x: inicio + 8, y: yFila + grosor / 2 + 4, fill: s.texto, "font-weight": 700 }));
            }
            svg.appendChild(grupo);
            activarTooltip(grupo, tip, lienzo, f.nombre, [
                { valor: String(f.abiertas), etiqueta: "abiertas", color: COLOR_SERIE_1 },
                { valor: String(f.finalizadas), etiqueta: "resueltas o cerradas", color: COLOR_SERIE_2 }
            ]);
            inicio += x(s.valor);
        });
        // Total al final de la barra
        svg.appendChild(textoSVG(String(f.total), { x: etiquetaAncho + x(f.total) + 8, y: yFila + grosor / 2 + 4, fill: COLOR_TEXTO, "font-weight": 700, class: "cifras" }));
    });

    lienzo.insertBefore(svg, tip);
    return tarjeta;
}

// ---------- Tarjetas de cifras ----------

function tarjetasCifras(filasIndicadores) {
    const valor = nombre => {
        const fila = filasIndicadores.find(f => f[0] === nombre);
        return fila ? String(fila[1]) : "—";
    };
    const cifras = [
        ["Incidencias registradas", valor("Incidencias registradas")],
        ["Abiertas", valor("Abiertas")],
        ["Tiempo medio de resolución", valor("Tiempo medio de resolución")],
        ["SLA de resolución cumplido", valor("SLA de resolución cumplido")],
        ["Satisfacción media", valor("Satisfacción media")]
    ];
    const contenedor = document.createElement("div");
    contenedor.className = "informe-cifras";
    cifras.forEach(c => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "informe-cifra";
        const etiqueta = document.createElement("span");
        etiqueta.className = "informe-cifra-etiqueta";
        etiqueta.textContent = c[0];
        // «100 % (3 de 3)» → cifra grande «100 %» y nota «3 de 3»
        const partes = c[1].match(/^(.*?)\s*\((.*)\)$/);
        const numero = document.createElement("span");
        numero.className = "informe-cifra-valor";
        numero.textContent = partes ? partes[1] : c[1];
        tarjeta.append(etiqueta, numero);
        if (partes) {
            const nota = document.createElement("span");
            nota.className = "informe-cifra-nota";
            nota.textContent = partes[2];
            tarjeta.appendChild(nota);
        }
        contenedor.appendChild(tarjeta);
    });
    return contenedor;
}

// Pinta cifras y gráficas al principio del contenedor de informes
function pintarGraficosInformes(contenedor, lista, filasIndicadores) {
    const bloque = document.createElement("div");
    bloque.className = "informe-graficos";
    bloque.appendChild(tarjetasCifras(filasIndicadores));

    const fila = document.createElement("div");
    fila.className = "informe-graficos-fila";
    bloque.appendChild(fila);
    contenedor.prepend(bloque);

    // Ancho real de cada tarjeta (dos columnas en pantallas anchas)
    const anchoFila = fila.clientWidth || 900;
    const anchoTarjeta = anchoFila >= 860 ? (anchoFila - 16) / 2 : anchoFila;
    const anchoGrafico = Math.max(280, Math.floor(anchoTarjeta - 34));
    fila.append(graficoSemanas(lista, anchoGrafico), graficoAreas(lista, anchoGrafico));
}
