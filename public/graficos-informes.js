// ==========================================
// GRÁFICAS DE «INFORMES» (panel de soporte) CON CHART.JS
// Chart.js se sirve desde vendor/ (sin depender de internet). Sin animaciones
// y con un único acento. Cada gráfica tiene debajo su tabla (la pinta
// informes.js), así que ningún dato depende solo del color o del ratón.
// ==========================================

const COLOR_ACENTO = "#1F4E79";
const COLOR_ACENTO_CLARO = "#A9BCD0";
const COLOR_REJILLA = "#E3E3DF";
const COLOR_TEXTO_EJES = "#6B6B64";

// Gráficas pintadas, para destruirlas antes de volver a pintar
let graficosActivos = [];

if (window.Chart) {
    Chart.defaults.animation = false;
    Chart.defaults.font.family = '"Atkinson Hyperlegible Next", "Segoe UI", system-ui, sans-serif';
    Chart.defaults.font.size = 12;
    Chart.defaults.color = COLOR_TEXTO_EJES;
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.plugins.tooltip.backgroundColor = "#1A1A1A";
    Chart.defaults.plugins.tooltip.cornerRadius = 3;
    Chart.defaults.plugins.tooltip.padding = 8;
}

// ---------- Semanas ----------

function lunesDe(fecha) {
    const d = new Date(fecha);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
}

// [{ inicio, total, resueltas }] de la primera a la última semana con incidencias
function semanasDe(lista) {
    if (!lista.length) return [];
    const fechas = lista.map(i => new Date(i.fecha_creacion)).filter(d => !isNaN(d));
    const inicio = lunesDe(new Date(Math.min.apply(null, fechas)));
    const fin = lunesDe(new Date(Math.max.apply(null, fechas)));
    const semanas = [];
    for (let d = new Date(inicio); d <= fin; d.setDate(d.getDate() + 7)) {
        semanas.push({ inicio: new Date(d), total: 0, resueltas: 0 });
    }
    const buscar = f => semanas.find(x => x.inicio.getTime() === lunesDe(f).getTime());
    lista.forEach(i => {
        const s = buscar(new Date(i.fecha_creacion));
        if (s) s.total++;
        if (i.fecha_resolucion) {
            const r = buscar(new Date(i.fecha_resolucion));
            if (r) r.resueltas++;
        }
    });
    return semanas;
}

function fechaEje(d) {
    return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
}

// ---------- Piezas ----------

function crearFigura(titulo, subtitulo, descripcionAccesible) {
    const figura = document.createElement("figure");
    figura.className = "grafico-tarjeta";
    const pie = document.createElement("figcaption");
    const h = document.createElement("h3");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.className = "texto-suave";
    p.textContent = subtitulo;
    pie.append(h, p);
    const lienzo = document.createElement("div");
    lienzo.className = "grafico-lienzo";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", descripcionAccesible);
    lienzo.appendChild(canvas);
    figura.append(pie, lienzo);
    return { figura: figura, canvas: canvas };
}

const ESCALA_Y = {
    beginAtZero: true,
    ticks: { precision: 0 },
    grid: { color: COLOR_REJILLA },
    border: { display: false }
};
const ESCALA_SIN_REJILLA = { grid: { display: false }, border: { color: COLOR_REJILLA } };

function graficoSemanas(lista) {
    const { figura, canvas } = crearFigura("Incidencias por semana",
        "Creadas y resueltas cada semana (de lunes a domingo).",
        "Columnas: incidencias creadas y resueltas por semana. Los datos están en la tabla «Por semana».");
    const semanas = semanasDe(lista);
    figura._pintar = () => new Chart(canvas, {
        type: "bar",
        data: {
            labels: semanas.map(s => fechaEje(s.inicio)),
            datasets: [
                { label: "Creadas", data: semanas.map(s => s.total), backgroundColor: COLOR_ACENTO, maxBarThickness: 22 },
                { label: "Resueltas", data: semanas.map(s => s.resueltas), backgroundColor: COLOR_ACENTO_CLARO, maxBarThickness: 22 }
            ]
        },
        options: {
            maintainAspectRatio: false,
            plugins: {
                legend: { position: "bottom", align: "start" },
                tooltip: { callbacks: { title: items => "Semana del " + items[0].label } }
            },
            scales: { x: ESCALA_SIN_REJILLA, y: ESCALA_Y }
        }
    });
    return figura;
}

function graficoAreas(lista) {
    const { figura, canvas } = crearFigura("Por área",
        "Abiertas frente a resueltas o cerradas.",
        "Barras apiladas: incidencias abiertas y resueltas por área. Los datos están en la tabla «Por área».");
    const filas = Object.keys(NOMBRES_AREAS_DATOS)
        .map(area => {
            const deArea = lista.filter(i => i.area === area);
            const abiertas = deArea.filter(i => !ESTADOS_FINALES.includes(i.estado)).length;
            return { nombre: nombreAreaDatos(area).split(" y ")[0], abiertas: abiertas, finalizadas: deArea.length - abiertas, total: deArea.length };
        })
        .filter(f => f.total > 0)
        .sort((a, b) => b.total - a.total);
    figura._pintar = () => new Chart(canvas, {
        type: "bar",
        data: {
            labels: filas.map(f => f.nombre),
            datasets: [
                { label: "Abiertas", data: filas.map(f => f.abiertas), backgroundColor: COLOR_ACENTO, maxBarThickness: 20 },
                { label: "Resueltas o cerradas", data: filas.map(f => f.finalizadas), backgroundColor: COLOR_ACENTO_CLARO, maxBarThickness: 20 }
            ]
        },
        options: {
            indexAxis: "y",
            maintainAspectRatio: false,
            plugins: { legend: { position: "bottom", align: "start" } },
            scales: {
                x: Object.assign({ stacked: true }, ESCALA_Y),
                y: Object.assign({ stacked: true }, ESCALA_SIN_REJILLA)
            }
        }
    });
    return figura;
}

// ---------- Cifras principales ----------

function tarjetasCifras(filasIndicadores) {
    const valor = nombre => {
        const fila = filasIndicadores.find(f => f[0] === nombre);
        return fila ? String(fila[1]) : "—";
    };
    const contenedor = document.createElement("div");
    contenedor.className = "informe-cifras";
    [
        "Incidencias registradas",
        "Tiempo medio de resolución",
        "SLA de resolución cumplido",
        "Reabiertas por el solicitante",
        "Satisfacción media"
    ].forEach(nombre => {
        const cifra = document.createElement("div");
        cifra.className = "informe-cifra";
        const etiqueta = document.createElement("span");
        etiqueta.className = "informe-cifra-etiqueta";
        etiqueta.textContent = nombre;
        // «100 % (3 de 3)» → cifra «100 %» y nota «3 de 3»
        const partes = valor(nombre).match(/^(.*?)\s*\((.*)\)$/);
        const numero = document.createElement("span");
        numero.className = "informe-cifra-valor";
        numero.textContent = partes ? partes[1] : valor(nombre);
        cifra.append(etiqueta, numero);
        if (partes) {
            const nota = document.createElement("span");
            nota.className = "informe-cifra-nota";
            nota.textContent = partes[2];
            cifra.appendChild(nota);
        }
        contenedor.appendChild(cifra);
    });
    return contenedor;
}

// Pinta cifras y gráficas al principio del contenedor de informes
function pintarGraficosInformes(contenedor, lista, filasIndicadores) {
    graficosActivos.forEach(g => g.destroy());
    graficosActivos = [];

    const bloque = document.createElement("div");
    bloque.className = "informe-graficos";
    bloque.appendChild(tarjetasCifras(filasIndicadores));

    if (window.Chart) {
        const fila = document.createElement("div");
        fila.className = "informe-graficos-fila";
        const figuras = [graficoSemanas(lista), graficoAreas(lista)];
        fila.append(...figuras);
        bloque.appendChild(fila);
        contenedor.prepend(bloque);
        // Se crean ya dentro de la página, para que Chart.js mida su tamaño
        figuras.forEach(f => graficosActivos.push(f._pintar()));
    } else {
        // Sin Chart.js quedan las cifras y las tablas, que contienen los mismos datos
        contenedor.prepend(bloque);
    }
}
