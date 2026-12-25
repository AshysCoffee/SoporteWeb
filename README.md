# Soporte Técnico Pompom

Aplicación web de gestión de incidencias de soporte técnico (*helpdesk*). Los **empleados** de una empresa y los **clientes** de su software comunican incidencias y siguen su estado. El **equipo de soporte** (responsable y técnicos) las asigna, las resuelve y lleva el inventario de equipos. **Administración** gestiona usuarios, sedes y plazos de atención.

> **Versión de demostración.** El frontend funciona en el navegador con datos **ficticios** guardados en `localStorage`. La base de datos SQL Server ya está diseñada (carpeta [`database/`](database/)), pero la API todavía no existe. **No uses datos reales.** Consulta el [estado del proyecto](#estado-del-proyecto).

**Demo en línea:** [Soporte Técnico Pompom](https://ashyscoffee.github.io/SoporteWeb)

## Qué incluye

**Común a todas las pantallas**
- Barra superior con la navegación de cada rol, contadores, un **buscador** de incidencias, equipos y artículos (atajo `/`) y las **notificaciones** (asignaciones, respuestas, escalados, devoluciones, reaperturas, incidencias graves y tareas de altas y bajas).
- En los paneles de soporte, una columna de **vistas** con contador: *Sin asignar*, *Escaladas*, *SLA en riesgo*, *Reabiertas*...
- Diseño sobrio de herramienta de trabajo: un solo color de acento (azul tinta), estados con punto y texto, sin sombras ni animaciones.

**Portal del solicitante** (empleados y clientes)
- **Problemas en curso:** si hay una incidencia grave que afecta a tu sede, la ves al entrar y puedes pulsar *A mí también me afecta* en vez de abrir otra incidencia.
- **Problemas frecuentes:** tarjetas como *No puedo iniciar sesión* o *La impresora no imprime*. Cada una propone pasos para **probar antes de enviar**, enseña los artículos de ayuda y hace las preguntas que el técnico necesita. Si algo lo resuelve, se registra como resuelto sin incidencia.
- **Nueva incidencia:** equipo afectado de entre los tuyos, *¿cuánto te afecta?* en lugar de «prioridad», y código de seguimiento (`POM-0001`...).
- **Mis incidencias:** conversación con soporte y, cuando está resuelta, **¿Está solucionado?**: *Sí* la cierra (con valoración opcional); *No, sigue pasando* reabre la **misma** incidencia y vuelve a su técnico. Sin respuesta, se cierra sola a los 5 días.
- Nunca se muestran las notas ni los comentarios internos. Los clientes solo pueden abrir incidencias de *Software* y *Cuentas*.

**Bandeja del técnico**
- Lista a la izquierda y ficha a la derecha. Sin nada abierto, el **resumen del día**: lo que vence antes y sus tareas de altas y bajas.
- En la ficha: respuestas de la plantilla, **lista de comprobación** del problema frecuente, **artículos relacionados**, conversación con respuestas predefinidas, diagnóstico e historial.
- **Escalar a N2 o N3 exige una ficha de traspaso**: qué se ha probado, por qué se escala, a quién afecta y qué se adjunta. El nivel superior puede **devolver el escalado** explicando por qué.
- **Crear artículo** desde una incidencia resuelta.

**Panel de soporte** (responsable)
- **Cola de asignación** con técnico sugerido según especialidad, nivel y carga, y **supervisión** con filtros y CSV.
- **Incidencias graves:** declararlas (desde cero o desde una incidencia), publicar actualizaciones con fecha comprometida, vincular incidencias parecidas y resolverlas todas a la vez.
- **Equipo técnico** e **Informes:** gráficas con Chart.js y tablas por área, prioridad, técnico, equipo, calidad (reaperturas, confirmaciones, escalados devueltos) y problemas frecuentes (cuántos se resuelven sin incidencia).

**Base de conocimiento** (técnicos, responsable y administración)
- Artículos con síntoma, causa, solución y solución temporal, creados a partir de incidencias resueltas.
- Fecha de revisión: lo que no se revisa en 90 días aparece *por revisar*. Los marcados como visibles se ofrecen en el portal.

**Altas y bajas de empleados**
- La responsable o administración piden un alta o una baja y se crea la lista de tareas con responsable y fecha.
- En las bajas hay una tarea por cada equipo asignado (al marcarla, el equipo vuelve al almacén) y otra para desactivar la cuenta. La **baja urgente** pone todas las tareas para hoy.

**Inventario de equipos** (administración, responsable y técnicos)
- Alta y edición, filtros, incidencias abiertas de cada equipo y exportación a CSV. Los equipos no se borran: quedan retirados.

**Administración**
- Solicitudes, usuarios, sedes, plazos (SLA) y **problemas frecuentes** (editor de las plantillas del portal, con su uso real).
- Avisos de proveedor y botón para restaurar los datos de demostración.

**Flujo de una incidencia:** 8 estados (*Nueva*, *Pendiente de asignación*, *Escalada*, *Asignada*, *En proceso*, *Pendiente del usuario*, *Resuelta* y *Cerrada*). Cada cambio queda en el historial.

**Calidad**
- HTML5, CSS3 y JavaScript sin frameworks. Única librería: [Chart.js](https://www.chartjs.org/) 4.4.1, servida desde `public/vendor/` (sin depender de internet). Fuentes incluidas: Atkinson Hyperlegible Next y Mono.
- Accesibilidad:
  - foco visible y navegación con teclado (`Esc` cierra ventanas y menús);
  - mensajes con `aria-live`;
  - cada gráfica lleva debajo su tabla de datos.
- Diseño adaptado al móvil.
- Los datos introducidos por usuarios se pintan con `textContent` o escapados. Los CSV se protegen contra la inyección de fórmulas.

## Cuentas de demostración

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| Administración | `admin@pompom.test` | `Pompom2026!` |
| Responsable de soporte | `marta.delgado@pompom.test` | `Responsable2026!` |
| Técnico N1 | `diego.salinas@pompom.test` | `Tecnico2026!` |
| Otros técnicos | `paula.ferrer@pompom.test` · `andres.molina@pompom.test` · `irene.castano@pompom.test` | `Tecnico2026!` |
| Empleada | `laura.gomez@pompom.test` | `Empleado2026!` |
| Empleada (otra sede) | `sofia.herrera@pompom.test` | `Sofia2026!` |
| Cliente | `carlos.ruiz@cliente-sol.test` | `Cliente2026!` |
| Cliente (otra empresa) | `javier.ortega@cliente-luna.test` | `ClienteLuna2026!` |
| Primer acceso (contraseña temporal) | `elena.navarro@pompom.test` | `Temporal2026!` |
| Cuenta desactivada | `marcos.vidal@pompom.test` | `Inactivo2026!` |

Las cuentas también aparecen en la pantalla de inicio de sesión, en el desplegable *Cuentas de demostración*. Todos los nombres, correos y empresas son inventados. Los dominios `.test` están reservados y no existen.

## Probar la demo

1. Entra como **Laura Gómez** y pulsa la tarjeta *La impresora no imprime*: verás los pasos para probar antes y las preguntas. Envía la incidencia.
2. Entra como **Marta Delgado** (responsable). La incidencia aparece en *Sin asignar*. Asígnala con el técnico que sugiere el sistema. Mira también *Incidencias graves*: hay una activa en Bilbao.
3. Entra como **Diego Salinas** (técnico). Ábrela, marca las comprobaciones, prueba *Escalar…* (te pedirá la ficha de traspaso) o resuélvela y pulsa *Crear artículo*.
4. Vuelve a entrar como Laura. En *Mis incidencias* contesta *¿Está solucionado?*: *Sí* la cierra; *No, sigue pasando* la reabre.
5. Como Marta, revisa **Informes**, **Conocimiento** (hay un artículo por revisar) y **Altas y bajas** (pide una baja y mira cómo se crean las tareas). Como **administración**, edita los **problemas frecuentes**.

Como los datos viven en el navegador, **cada visitante ve solo los suyos** y no se comparten entre dispositivos. Administración tiene el botón *Restaurar datos de demostración*.

## Ejecutar en local

Requisitos: [Node.js](https://nodejs.org/) (probado con la versión 26).

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. Por ahora el servidor solo sirve la carpeta `public/` y ofrece un endpoint de comprobación en `/api/salud`.

Alternativa sin Node: servir la carpeta `public/` con un servidor estático (por ejemplo, Live Server de VS Code). Los datos de demostración se cargan con `fetch`, así que **no funciona abriendo los HTML con doble clic**.

### Base de datos (opcional)

Los scripts de [`database/`](database/) crean la base en **SQL Server Express** sin borrar nada de lo que ya exista. Están pensados para ejecutarse más de una vez:

```bash
sqlcmd -S .\SQLEXPRESS -E -C -b -f 65001 -i database/01_crear_bd.sql
sqlcmd -S .\SQLEXPRESS -E -C -b -f 65001 -i database/02_tablas.sql
sqlcmd -S .\SQLEXPRESS -E -C -b -f 65001 -i database/03_datos_demo.sql   # solo desarrollo
sqlcmd -S .\SQLEXPRESS -E -C -b -f 65001 -i database/04_operativa.sql
```

`03_datos_demo.sql` se genera con `node database/generar_datos_demo.js` a partir de los mismos datos ficticios del frontend; las contraseñas se guardan con hash. El modelo completo (tablas, relaciones, decisiones y equivalencias con `localStorage`) está en [`database/README.md`](database/README.md).

## Estructura del proyecto

```text
SoporteWeb/
├── .env.example                  # Plantilla de variables de entorno (sin secretos)
├── package.json
├── server.js                     # Servidor Express mínimo
├── index.html                    # Redirige a public/login.html (GitHub Pages)
├── database/                     # Modelo SQL Server: scripts numerados y documentación
│   ├── 01_crear_bd.sql
│   ├── 02_tablas.sql
│   ├── 03_datos_demo.sql         # Generado; solo desarrollo
│   ├── 04_operativa.sql          # Plantillas, traspasos, graves, conocimiento, altas y bajas
│   ├── generar_datos_demo.js
│   └── README.md
├── BasesSoporteWeb/
│   └── routes_api.txt            # Rutas previstas de la API
└── public/                       # Aplicación web (frontend)
    ├── estilos.css               # Hoja de estilos única de la aplicación
    ├── login.html · login.js · login.css
    ├── index.html · script.js    # Portal del solicitante
    ├── admin.html · admin.js     # Administración
    ├── sedes.js · admin-plantillas.js   # Pestañas «Sedes» y «Problemas frecuentes»
    ├── responsable.html · responsable.js
    ├── informes.js · graficos-informes.js   # Informes y sus gráficas (Chart.js)
    ├── tecnico.html · tecnico.js
    ├── conocimiento.html · conocimiento.js  # Base de conocimiento
    ├── personal.html · personal.js          # Altas y bajas de empleados
    ├── inventario.html · inventario.js
    ├── shell.js                  # Barra superior, vistas, buscador y notificaciones
    ├── equipo-ui.js              # Piezas comunes de los paneles (fichas, comentarios, CSV...)
    ├── datos.js                  # Incidencias y reglas de negocio (provisional, localStorage)
    ├── operativa.js              # Plantillas, conocimiento, graves y altas/bajas (provisional)
    ├── usuarios.js · auth-guard.js   # Sesión, carga de datos y control de acceso por rol
    ├── pompom-mockdata.json      # Datos ficticios de demostración
    ├── vendor/                   # Chart.js y su licencia
    └── assets/ (images/logo.svg y favicon.svg, fonts/ con Atkinson Hyperlegible)
```

## Estado del proyecto

**Completado**
- Frontend con datos simulados para los cinco roles (administración, responsable, técnico, empleado y cliente).
- Asignación, escalado, SLA, comentarios e historial.
- Inventario, sedes, informes con gráficas y notificaciones.
- Operativa diaria: problemas frecuentes con autoservicio, confirmación y reapertura, escalado con ficha de traspaso, incidencias graves, base de conocimiento y altas y bajas.
- Modelo de base de datos en SQL Server con scripts que se pueden repetir y datos de prueba.

**En curso:** API REST con Node.js, Express y `mssql`, autenticación real y permisos por rol en el servidor.

**Limitaciones conocidas de esta demo**
- En los datos de demostración, las contraseñas están en claro. Es solo una simulación: la base de datos ya las guarda con hash.
- La sesión y los datos están en el navegador. Cualquiera puede modificarlos desde las herramientas de desarrollo. La seguridad real llegará con la API.
- Los datos no se comparten entre usuarios ni dispositivos.

## Hoja de ruta

1. API REST con autenticación, sesiones seguras y permisos por rol. Las rutas previstas están en [`BasesSoporteWeb/routes_api.txt`](BasesSoporteWeb/routes_api.txt).
2. Sustituir `localStorage` por llamadas `fetch` a la API. Las reglas de negocio pasarán al servidor.
3. Despliegue con la base de datos accesible desde el servidor.
4. Automatizaciones: avisos por correo, entrada de avisos de proveedor desde el correo y ayuda de IA con revisión humana.
5. Ampliaciones previstas sin rehacer tablas: adjuntos, calendario laboral para el SLA y respuestas predefinidas editables.

## Privacidad

El proyecto trata datos personales de empleados y clientes, así que se diseña según el RGPD:
- se piden los datos mínimos;
- las cuentas solo las crea administración;
- cada solicitante solo accede a sus incidencias;
- las notas internas no salen nunca del equipo de soporte;
- en la base de datos, las contraseñas se guardan con hash.

**No introduzcas datos reales en la demo.**

## Licencia y autoría

Autoría: Ashley L. León Espinoza - Curso Soporte TIC e Infraestructura Digital

Las fuentes [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) y [Atkinson Hyperlegible Mono](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Mono) se distribuyen con licencia SIL Open Font License; el texto de cada licencia está en `public/assets/fonts/`. [Chart.js](https://www.chartjs.org/) se distribuye con licencia MIT (`public/vendor/LICENSE-chartjs.md`).
