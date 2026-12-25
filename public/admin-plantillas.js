// ==========================================
// ADMINISTRACIÓN: PLANTILLAS DE PROBLEMAS FRECUENTES
// Lista con su uso real y editor. Las funciones de datos están en operativa.js.
// ==========================================

(function () {
    const tabla = document.getElementById("tabla-plantillas");
    const modal = document.getElementById("modal-plantilla");
    const form = document.getElementById("form-plantilla");
    const mensajeLista = document.getElementById("mensaje-plantillas");
    const mensajeForm = document.getElementById("mensaje-plantilla");
    const campo = id => document.getElementById("pl-" + id);
    let idEditando = null;

    function pintarPlantillas() {
        const uso = usoDePlantillas();
        const resueltos = {};
        obtenerAutoservicio().forEach(r => {
            if (r.plantilla_id) resueltos[r.plantilla_id] = (resueltos[r.plantilla_id] || 0) + 1;
        });
        const lista = obtenerPlantillas(true)
            .sort((a, b) => (b.activa - a.activa) || (uso[b.id] || 0) - (uso[a.id] || 0));

        tabla.innerHTML = lista.length ? lista.map(p =>
            "<tr>" +
            '<th scope="row">' + escaparHTML(p.titulo) +
            (p.resumen ? '<span class="texto-suave" style="display:block;font-weight:400">' + escaparHTML(p.resumen) + "</span>" : "") +
            (p.solo_empleados ? '<span class="texto-suave" style="display:block;font-weight:400">Solo empleados</span>' : "") +
            "</th>" +
            "<td>" + escaparHTML(nombreAreaDatos(p.area).split(" y ")[0]) + "</td>" +
            "<td>" + escaparHTML(p.prioridad) + "</td>" +
            "<td>" + p.preguntas.length + "</td>" +
            "<td>" + (uso[p.id] || 0) + "</td>" +
            "<td>" + (resueltos[p.id] || 0) + "</td>" +
            "<td>" + (p.activa ? '<span class="etiqueta-activo">Activa</span>' : '<span class="etiqueta-inactivo">Desactivada</span>') + "</td>" +
            '<td><div class="fila-acciones">' +
            '<button type="button" class="btn-texto" data-editar="' + p.id + '">Editar</button>' +
            '<button type="button" class="btn-texto" data-activar="' + p.id + '" data-valor="' + (p.activa ? "0" : "1") + '">' +
            (p.activa ? "Desactivar" : "Activar") + "</button></div></td></tr>"
        ).join("") : '<tr><td colspan="8" class="texto-suave">No hay plantillas.</td></tr>';
    }

    function abrirEditor(plantilla) {
        idEditando = plantilla ? plantilla.id : null;
        form.reset();
        document.getElementById("plantilla-titulo-dialogo").textContent = plantilla ? "Editar plantilla" : "Nueva plantilla";
        if (plantilla) {
            campo("titulo").value = plantilla.titulo;
            campo("resumen").value = plantilla.resumen || "";
            campo("area").value = plantilla.area;
            campo("prioridad").value = plantilla.prioridad;
            campo("preguntas").value = preguntasATexto(plantilla.preguntas);
            campo("pasos-usuario").value = (plantilla.pasos_usuario || []).join("\n");
            campo("pasos-diagnostico").value = (plantilla.pasos_diagnostico || []).join("\n");
            campo("solo-empleados").checked = !!plantilla.solo_empleados;
        }
        mostrarAvisoForm(mensajeForm, "", "error");
        modal.showModal();
        campo("titulo").focus();
    }

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        const r = guardarPlantilla({
            titulo: campo("titulo").value,
            resumen: campo("resumen").value,
            area: campo("area").value,
            prioridad: campo("prioridad").value,
            preguntas: campo("preguntas").value,
            pasos_usuario: campo("pasos-usuario").value,
            pasos_diagnostico: campo("pasos-diagnostico").value,
            solo_empleados: campo("solo-empleados").checked,
            activa: idEditando ? buscarPlantilla(idEditando).activa : true
        }, idEditando, obtenerUsuarioSesion());
        if (!r.ok) { mostrarAvisoForm(mensajeForm, r.error, "error"); return; }
        modal.close();
        pintarPlantillas();
        mostrarAvisoForm(mensajeLista, idEditando ? "Plantilla actualizada." : "Plantilla creada: ya aparece en el portal.", "ok");
    });

    tabla.addEventListener("click", function (e) {
        const editar = e.target.closest("[data-editar]");
        const activar = e.target.closest("[data-activar]");
        if (editar) abrirEditor(buscarPlantilla(Number(editar.dataset.editar)));
        if (activar) {
            const r = cambiarEstadoPlantilla(Number(activar.dataset.activar), activar.dataset.valor === "1", obtenerUsuarioSesion());
            if (!r.ok) { mostrarAvisoForm(mensajeLista, r.error, "error"); return; }
            pintarPlantillas();
            mostrarAvisoForm(mensajeLista, activar.dataset.valor === "1"
                ? "Plantilla activada." : "Plantilla desactivada: deja de verse en el portal.", "ok");
        }
    });

    document.getElementById("nueva-plantilla").addEventListener("click", () => abrirEditor(null));
    activarCierreModal(modal, document.getElementById("plantilla-cerrar"), document.getElementById("plantilla-cancelar"));

    inicializarDatosDemo().then(pintarPlantillas);
})();
