# Soporte Técnico Pompom

Aplicación web de gestión de incidencias de soporte técnico. Los **empleados** de una empresa y los **clientes** de su software registran incidencias y consultan su estado, y el **equipo de administración** las gestiona desde un panel privado.

> **Versión de demostración.** Esta versión funciona solo en el navegador, con datos **ficticios** guardados en `localStorage`. No hay servidor ni base de datos todavía, así que **no debe usarse con datos reales**. Ver [Estado del proyecto](#estado-del-proyecto).

**Demo en línea:** [Soporte técnico Pompom](https://ashyscoffee.github.io/SoporteWeb)

## Qué incluye

**Portal del usuario** (empleados y clientes)
- Inicio de sesión con correo de empresa y cambio obligatorio de la contraseña temporal en el primer acceso.
- Formulario simplificado: el nombre, el correo y los datos de la empresa se toman de la cuenta.
- Código de seguimiento secuencial (`POM-0001`, `POM-0002`...) con botón para copiarlo.
- «Mis incidencias»: cada usuario ve **solo las suyas**, con su estado y la respuesta pública del soporte. Las notas internas nunca se muestran.
- Los clientes solo pueden crear incidencias de *Software y aplicaciones* y de *Cuentas y permisos*.

**Panel de administración**
- Contadores por estado, búsqueda por código, título o solicitante, filtros por área y estado, y ordenación por código.
- Cambio de estado directo; `fecha_resolucion` y `fecha_actualizacion` automáticas.
- Detalle con los datos del solicitante, respuesta pública y notas internas.
- Gestión de usuarios: crear, editar, desactivar y restablecer la contraseña temporal.
- Registro manual de avisos de proveedor.
- Botón para restaurar los datos de demostración.

**Calidad**
- Accesibilidad: foco visible, etiquetas y nombres accesibles, mensajes con `aria-live`, cierre de ventanas con `Esc` y navegación por teclado.
- Diseño responsive con menú móvil, fuente Nunito alojada en el proyecto y paleta propia.
- Sin frameworks: HTML5, CSS3 y JavaScript puro.

## Cuentas de demostración

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| Administrador | `admin@pompom.test` | `Pompom2026!` |
| Empleada | `laura.gomez@pompom.test` | `Empleado2026!` |
| Empleada (otra sede) | `sofia.herrera@pompom.test` | `Sofia2026!` |
| Cliente | `carlos.ruiz@cliente-sol.test` | `Cliente2026!` |
| Cliente (otra empresa) | `javier.ortega@cliente-luna.test` | `ClienteLuna2026!` |
| Primer acceso (contraseña temporal) | `elena.navarro@pompom.test` | `Temporal2026!` |
| Cuenta desactivada | `marcos.vidal@pompom.test` | `Inactivo2026!` |

Todos los nombres, correos y empresas son inventados. Los dominios `.test` están reservados y no existen.

## Probar la demo

1. Entra con **Laura Gómez** y crea una incidencia. Aparece en «Mis incidencias» con el estado *Pendiente*.
2. Cierra sesión y entra como **administrador**: verás la incidencia en el panel, podrás cambiar su estado y escribir una respuesta.
3. Vuelve a entrar como Laura: verá la respuesta del soporte, pero no las notas internas.
4. Entra como **Carlos Ruiz** (cliente): solo ve sus incidencias y solo puede elegir dos áreas.
5. Prueba **Elena Navarro** (cambio de contraseña) y **Marcos Vidal** (cuenta desactivada).

Como los datos viven en el navegador, **cada visitante ve solo los suyos**. Una incidencia creada en un ordenador no aparece en otro. El panel de administración incluye el botón *Restaurar datos de demostración*.

## Ejecutar en local

Requisitos: [Node.js](https://nodejs.org/) (probado con la versión 26.15.0).

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. El servidor actual solo sirve la carpeta `public/` y ofrece un endpoint de comprobación en `/api/salud`.

Alternativa sin Node: abrir la carpeta `public/` con una extensión de servidor estático (por ejemplo, Live Server de VS Code). El archivo `pompom-mockdata.json` se carga con `fetch`, así que **no funciona abriendo los HTML con doble clic**.

## Estructura del proyecto

```text
soporte-tecnico-pompom/
├── .env.example                  # Plantilla de variables de entorno (sin secretos)
├── .gitignore
├── package.json
├── server.js                     # Servidor Express mínimo
├── README.md
└── public/                       # Aplicación web (frontend)
    ├── index.html                # Portal del usuario (requiere sesión)
    ├── login.html                # Acceso para todos los roles
    ├── admin.html                # Panel de administración
    ├── styles.css · login.css · admin.css
    ├── script.js                 # Portal: formulario y «Mis incidencias»
    ├── login.js                  # Login y cambio de contraseña
    ├── admin.js                  # Panel, usuarios y avisos
    ├── usuarios.js               # Usuarios, sesión y carga de datos de demostración
    ├── auth-guard.js             # Comprobación de sesión y rol en cada página
    ├── pompom-mockdata.json      # Datos ficticios de demostración
    └── assets/
        ├── images/logo.svg
        └── fonts/Nunito.ttf
```

## Modelo de datos (resumen)

**Usuarios:** `id`, `nombre_completo`, `email_empresa`, `telefono_empresa`, `empresa`, `sede`, `seccion`, `equipo_codigo`, `rol` (`empleado`, `cliente`, `admin`), `activo`, `debe_cambiar_password` y fechas.

**Incidencias:** `codigo`, `tipo` (`incidencia` o `aviso_proveedor`), `usuario_id`, `area`, `prioridad`, `estado` (`Pendiente`, `En proceso`, `Resuelta`), `equipo_codigo`, `titulo`, `descripcion`, `respuesta_soporte` (pública), `notas_internas` (privadas) y fechas de creación, actualización y resolución.

## Estado del proyecto

**Completado:** frontend con datos simulados, login con roles, gestión de usuarios, avisos de proveedor, accesibilidad y diseño responsive.

**En curso:** backend con Node.js, Express y Microsoft SQL Server Express (acceso mediante `mssql`), con autenticación real y API REST.

**Limitaciones conocidas de esta demo**
- Las contraseñas se guardan en claro dentro de los datos de demostración. Es una simulación; en el backend se guardarán con hash.
- La sesión y los datos están en el navegador y cualquiera con acceso a las herramientas de desarrollo puede modificarlos. La seguridad real llegará con el servidor.
- Los datos no se comparten entre usuarios ni dispositivos.

## Hoja de ruta

1. Servidor Node.js + Express y base de datos SQL Server Express, con scripts SQL numerados.
2. API REST con autenticación, contraseñas con hash, sesiones seguras y permisos por rol.
3. Sustituir `localStorage` por llamadas `fetch` a la API.
4. Despliegue con base de datos accesible desde el servidor.
5. Automatizaciones (correo, asignación, entrada de avisos de proveedor desde el correo, IA con revisión humana).
6. Ampliaciones por módulos: rol técnico y asignación, más estados, comentarios e historial, SLA, inventario, informes y base de conocimiento.

La especificación completa del proyecto (decisiones, API prevista y diseño) está en el documento maestro, que puede añadirse a este repositorio en `docs/`.

## Privacidad

El proyecto está pensado para tratar datos personales de empleados y clientes, por lo que se diseña según el RGPD: minimización de datos, cuentas creadas solo por administradores, acceso de cada usuario únicamente a sus incidencias y contraseñas con hash en el backend. **No introduzcas datos reales en la demo.**

## Licencia y autoría

Autoría: Ashley L. León Espinoza - Curso Soporte TIC e Infraestructura Digital

La fuente [Nunito](https://fonts.google.com/specimen/Nunito) se distribuye con licencia SIL Open Font License.
