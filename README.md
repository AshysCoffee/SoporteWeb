# Soporte Técnico Pompom

Aplicación web de gestión de incidencias de soporte técnico (*helpdesk*). Los **empleados** de una empresa y los **clientes** de su software comunican incidencias y siguen su estado. El **equipo de soporte** (responsable y técnicos) las asigna, las resuelve y lleva el inventario de equipos. **Administración** gestiona usuarios, sedes y plazos de atención.

> **Versión de demostración.** El frontend funciona en el navegador con datos **ficticios** guardados en `localStorage`. La base de datos SQL Server ya está diseñada (carpeta [`database/`](database/)), pero la API todavía no existe. **No uses datos reales.** Consulta el [estado del proyecto](#estado-del-proyecto).

**Demo en línea:** [Soporte Técnico Pompom](https://ashyscoffee.github.io/SoporteWeb)

## Qué incluye

**Común a todas las pantallas**
- Menú lateral con iconos que cambia según el rol. Muestra contadores y vistas rápidas, por ejemplo *Sin asignar*, *Escaladas* o *SLA en riesgo*.
- Barra superior con:
  - un **buscador** de incidencias y equipos (atajo `/`), que solo ofrece lo que cada persona puede abrir;
  - una **campana de notificaciones** con las asignaciones, respuestas, escalados e incidencias nuevas.
- La ficha de cada incidencia se abre como un **panel lateral a dos columnas**: la conversación y el historial a la izquierda, los datos y las acciones a la derecha.

**Portal del solicitante** (empleados y clientes)
- **Inicio** con un resumen de tus incidencias, las últimas que tuvieron cambios y los plazos de resolución de cada prioridad.
- **Nueva incidencia:**
  - eliges el equipo afectado de entre los tuyos del inventario;
  - los errores aparecen en el propio formulario;
  - recibes un código de seguimiento (`POM-0001`...).
- **Mis incidencias:**
  - filtros (*Abiertas*, *Esperan tu respuesta*, *Resueltas*...) y fichas que se despliegan;
  - una conversación con soporte en forma de chat;
  - la valoración de la atención al quedar resuelta la incidencia.
- Nunca se muestran las notas ni los comentarios internos del equipo.
- Los clientes solo pueden abrir incidencias de *Software y aplicaciones* y de *Cuentas y permisos*.

**Panel de soporte** (responsable)
- **Cola de asignación** ordenada por escalado, prioridad y antigüedad. Sugiere el técnico adecuado según su especialidad, su nivel y su carga de trabajo.
- **Supervisión** de todas las incidencias, con filtros por estado, técnico, prioridad y SLA, y exportación a CSV.
- **Equipo técnico:** disponibilidad y carga de cada técnico.
- **Informes:**
  - cifras clave y gráficas (incidencias por semana y por área);
  - tablas por área, prioridad, técnico y equipo;
  - exportación de cada tabla a CSV.

**Panel del técnico**
- Sus incidencias, con el plazo (SLA) que queda en cada una.
- Diagnóstico, respuesta al solicitante y notas internas.
- Comentarios públicos o internos, con **respuestas predefinidas**.
- Cambio de estado, escalado a N2 o N3, y enlace de la incidencia con un equipo del inventario.

**Inventario de equipos** (administración, responsable y técnicos)
- Alta y edición de equipos, con filtros por tipo, estado, propiedad, sede y asignación.
- Cada equipo muestra sus incidencias abiertas. Se puede exportar a CSV.
- Solo administración y la responsable pueden retirar un equipo. Los equipos no se borran: quedan retirados.

**Administración**
- Pestañas de solicitudes, usuarios, sedes y plazos (SLA).
- Usuarios: altas, ediciones, desactivación y restablecimiento de la contraseña temporal.
- Sedes: crear, renombrar, desactivar y reactivar.
- Plazos de asignación y de resolución para cada prioridad.
- Avisos de proveedor y botón para restaurar los datos de demostración.

**Flujo de una incidencia:** 8 estados (*Nueva*, *Pendiente de asignación*, *Escalada*, *Asignada*, *En proceso*, *Pendiente del usuario*, *Resuelta* y *Cerrada*). Cada cambio queda en el historial.

**Calidad**
- Sin frameworks ni recursos externos: HTML5, CSS3 y JavaScript. Iconos SVG propios y fuentes incluidas en el proyecto (Fraunces para títulos, Atkinson Hyperlegible para el texto y los códigos de ticket).
- Accesibilidad:
  - foco visible y navegación con teclado (pestañas con flechas, `Esc` para cerrar);
  - mensajes con `aria-live`;
  - gráficas que también se pueden recorrer con el teclado y que llevan su tabla de datos debajo.
- Diseño adaptado al móvil (menú desplegable).
- Los datos introducidos por usuarios se pintan con `textContent`. Los CSV se protegen contra la inyección de fórmulas.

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

1. Entra como **Laura Gómez** y crea una incidencia desde *Nueva incidencia*.
2. Entra como **Marta Delgado** (responsable). La incidencia aparece en *Sin asignar* y en la campana. Asígnala con el técnico que sugiere el sistema.
3. Entra como **Diego Salinas** (técnico). Ábrela, cambia el estado y responde con una *respuesta predefinida*.
4. Vuelve a entrar como Laura. Verás la notificación y la respuesta en la conversación, pero no los comentarios internos. Cuando la incidencia esté resuelta, valórala.
5. Revisa como Marta la pestaña **Informes**, y como **administración** los usuarios, las sedes y los plazos (SLA).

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
│   ├── generar_datos_demo.js
│   └── README.md
├── BasesSoporteWeb/
│   └── routes_api.txt            # Rutas previstas de la API
└── public/                       # Aplicación web (frontend)
    ├── login.html · login.js · login.css
    ├── index.html · script.js    # Portal del solicitante
    ├── admin.html · admin.js     # Administración
    ├── sedes.js                  # Pestaña «Sedes» de administración
    ├── responsable.html · responsable.js
    ├── informes.js · graficos-informes.js   # Informes y sus gráficas SVG
    ├── tecnico.html · tecnico.js
    ├── inventario.html · inventario.js
    ├── shell.js                  # Menú lateral, buscador y notificaciones
    ├── equipo-ui.js              # Piezas comunes de los paneles (fichas, comentarios, CSV...)
    ├── datos.js                  # Datos y reglas de negocio (provisional, localStorage)
    ├── usuarios.js · auth-guard.js   # Sesión, carga de datos y control de acceso por rol
    ├── styles.css · admin.css · equipo.css · app.css
    ├── pompom-mockdata.json      # Datos ficticios de demostración
    └── assets/ (images/logo.svg, fonts/ con Fraunces y Atkinson Hyperlegible)
```

## Estado del proyecto

**Completado**
- Frontend con datos simulados para los cinco roles (administración, responsable, técnico, empleado y cliente).
- Asignación, escalado, SLA, comentarios e historial.
- Inventario, sedes, informes con gráficas y notificaciones.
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
5. Ampliaciones previstas sin rehacer tablas: adjuntos, base de conocimiento, calendario laboral para el SLA y respuestas predefinidas editables.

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

Las fuentes [Fraunces](https://fonts.google.com/specimen/Fraunces), [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) y [Atkinson Hyperlegible Mono](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Mono) se distribuyen con licencia SIL Open Font License; el texto de cada licencia está en `public/assets/fonts/`.
