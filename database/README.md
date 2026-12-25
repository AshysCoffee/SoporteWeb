# Modelo de datos · Soporte Técnico Pompom

Base de datos SQL Server Express para el backend (Node.js + Express + `mssql`).
Este documento recoge **qué tablas hay, por qué están así y cómo se amplían sin
tener que borrarlas ni volver a crearlas**.

Los scripts están en esta misma carpeta (`database/`). Probados en SQL Server Express 2025
(versión 17.0) con intercalación `Modern_Spanish_CI_AS`.

---

## 1. Cómo se crea la base

Desde la raíz del proyecto, en este orden:

```bash
sqlcmd -S .\SQLEXPRESS -E -C -b -i database\01_crear_bd.sql
sqlcmd -S .\SQLEXPRESS -E -C -b -i database\02_tablas.sql
sqlcmd -S .\SQLEXPRESS -E -C -b -i database\03_datos_demo.sql   # solo en desarrollo
sqlcmd -S .\SQLEXPRESS -E -C -b -i database\04_operativa.sql
```

| Script | Qué hace | ¿Producción? |
| :--- | :--- | :--- |
| `01_crear_bd.sql` | Crea la base `PompomSoporte` y desactiva la caché de identidad (evita saltos de 1.000 en los códigos tras un reinicio). | Sí |
| `02_tablas.sql` | Crea todas las tablas, restricciones e índices; rellena los catálogos y los plazos de SLA iniciales. Versión de esquema 2. | Sí |
| `03_datos_demo.sql` | Carga los datos de `public/pompom-mockdata.json`: 12 usuarios, 6 sedes, 20 equipos, 17 incidencias, 12 comentarios y 57 entradas de historial. | **No** |
| `04_operativa.sql` | Añade las tablas de la operativa diaria (plantillas, traspasos, incidencias graves, conocimiento, altas y bajas) y cuatro columnas a `incidencias`. Versión de esquema 4. Solo exige la versión 2: no depende de los datos de demostración. Ver apartado 12. | Sí |
| `generar_datos_demo.js` | Vuelve a generar `03_datos_demo.sql` si cambia el JSON: `node database/generar_datos_demo.js`. | — |

Funcionamiento de los scripts:

* **Se pueden lanzar dos veces sin peligro.** Cada script comprueba en `versiones_esquema` si ya se aplicó y, si es así, no hace nada.
* **Todo o nada.** `02` y `03` van en una transacción: si algo falla no queda una base a medias.
* **`03` solo carga en una base vacía.** No mezcla datos de prueba con datos reales.
* **Desde SSMS** se abren y se ejecutan igual (F5). Los archivos están en UTF‑8 con BOM para que las tildes lleguen bien.

---

## 2. Reglas para no tener que rehacer tablas

1. **Un script aplicado no se vuelve a editar.** Cualquier cambio va en un script nuevo numerado (`04_...sql`, `05_...sql`). Cada script registra su versión en `versiones_esquema` y comprueba al empezar si ya se aplicó, como `02_tablas.sql`.
2. **Nunca `DROP TABLE` ni `DROP COLUMN`** en una base con datos. Se añaden columnas (`ALTER TABLE ... ADD`, nulas o con valor por defecto) y tablas nuevas. Lo que deja de usarse se marca como inactivo.
3. **Nada se borra, se desactiva:** `usuarios.activo`, equipos en estado «Retirado», `activa` en áreas y sedes. Las incidencias no tienen borrado.
4. **Listas que pueden crecer → tabla de catálogo** (estados, áreas, prioridades, roles, niveles, sedes, tipos y estados de equipo, propiedad). Añadir un valor es un `INSERT`, no un cambio de tabla.
5. **Valores de los que depende la lógica del código → `CHECK`** (`tipo` de incidencia, `tipo` de comentario, `origen`). Cambiarlos exige cambiar también el código, así que es correcto que obliguen a un script.
6. **Relaciones siempre por `id` numérico.** Los códigos legibles (`POM-0001`, `PC-014`) son únicos, pero no son claves de relación.
7. **Fechas en UTC** con `DATETIME2(3)`. El navegador las convierte a hora local al mostrarlas.
8. **Columnas previstas creadas desde ya** (vacías hasta que se usen): `origen`, `referencia_correo`, `pendiente_revision`, `estados.pausa_sla`.
9. **Consultas siempre parametrizadas** desde Node (`request.input(...)`), nunca concatenando texto.

---

## 3. Decisiones tomadas en la auditoría

| # | Problema en el frontend | Decisión en la base de datos |
| :-- | :--- | :--- |
| 1 | Las incidencias no tenían `id`; comentarios e historial se enlazaban por el texto `POM-0001`. | `incidencias.id` es la clave. `codigo` es único y se calcula a partir del `id`. Comentarios e historial usan `incidencia_id`. |
| 2 | El código se calculaba como «el mayor + 1» en `script.js` y en `admin.js`: con dos usuarios a la vez saldrían repetidos, y el formato acababa en 9999. | `codigo` es una columna calculada de `id` (`POM-0001` … `POM-9999`, `POM-10000` …). Lo genera la base y nunca se repite. |
| 3 | El equipo de cada usuario estaba en dos sitios (`usuarios.equipo_codigo` y `equipos.usuario_id`) y ya no coincidían. | La única fuente es `equipos.usuario_id` (un usuario puede tener varios equipos). `usuarios` no tiene columna de equipo. |
| 4 | Una incidencia aceptaba cualquier código de equipo, aunque no estuviera en el inventario. | `incidencias.equipo_id` es clave foránea a `equipos` y puede ser NULL. Solo se pueden indicar equipos inventariados (ver sección 4). |
| 5 | Si se cambiaban los plazos del SLA, cambiaban también los vencimientos de las incidencias antiguas. | `sla` guarda versiones con `vigente_desde`. Cada incidencia guarda sus `fecha_limite_asignacion` y `fecha_limite_resolucion` al crearse. |
| 6 | Estados, áreas, etc. estaban escritos a mano y repetidos en varios archivos JS. | Tablas de catálogo con `id` fijo. |
| 7 | Los datos de técnico estaban mezclados en `usuarios`, y especialidades y certificaciones eran listas dentro de un campo. | `perfiles_tecnico` (1 fila por técnico), `tecnico_especialidades` y `tecnico_certificaciones`. |
| 8 | La valoración era un objeto anidado. | Tres columnas en `incidencias`: `valoracion_puntuacion` (1–5), `valoracion_comentario` y `valoracion_fecha`. |
| 9 | El historial guardaba nombres de técnico en «de» y «a». | Se guarda el texto (`valor_anterior`, `valor_nuevo`) **y** el `id` (`tecnico_anterior_id`, `tecnico_nuevo_id`). |
| 10 | La sede era texto libre en `usuarios` y en `equipos`. | Tabla `sedes`. Empresa y sección siguen siendo texto por ahora. |

Además:

* **Contraseñas:** hash `scrypt` en lugar de `password_provisional` en claro.
* **Sesiones:** tabla `sesiones` en el servidor.
* **Avisos por correo:** columnas preparadas desde ya.

---

## 4. Equipos fuera del inventario (punto 4)

**Decisión: solo se pueden indicar equipos que estén en el inventario.** Toda
incidencia con equipo apunta a una ficha con su información básica (tipo, modelo,
sistema operativo, IP, dueño). Sin esa ficha no se puede diagnosticar bien.

Casos que antes parecían necesitar texto libre y cómo se resuelven:

| Caso | Cómo se resuelve |
| :--- | :--- |
| La incidencia no afecta a ningún equipo (contraseña olvidada, permisos de una carpeta). | `equipo_id` queda vacío (NULL). |
| Móvil personal usado para el correo de empresa o la verificación en dos pasos. | Se inventaría con **propiedad «Personal»**. |
| Equipo propio de un cliente. | Se inventaría con **propiedad «Cliente»**. En los datos de prueba, `EXT-102` y `EXT-205` ya son así. |
| Equipo nuevo que aún no se ha dado de alta. | El usuario deja el equipo vacío y lo explica en la descripción. El técnico lo da de alta en el triaje y lo enlaza a la incidencia. |
| Sistema de un proveedor (avisos de proveedor). | Si es un equipo nuestro (servidor, router), se enlaza. Si es un servicio externo, se describe en el aviso. |

La tabla `propiedades_equipo` (Empresa, Personal, Cliente) es la que lo permite.

---

## 5. Diagrama de relaciones

```mermaid
erDiagram
    roles ||--o{ usuarios : "rol_id"
    sedes ||--o{ usuarios : "sede_id"
    usuarios ||--o| perfiles_tecnico : "usuario_id"
    perfiles_tecnico ||--o{ tecnico_especialidades : ""
    areas ||--o{ tecnico_especialidades : ""
    perfiles_tecnico ||--o{ tecnico_certificaciones : ""
    usuarios ||--o{ equipos : "usuario_id (dueño)"
    sedes ||--o{ equipos : "sede_id"
    usuarios ||--o{ incidencias : "usuario_id (solicitante)"
    usuarios ||--o{ incidencias : "tecnico_asignado_id"
    equipos ||--o{ incidencias : "equipo_id"
    estados ||--o{ incidencias : "estado_id"
    areas ||--o{ incidencias : "area_id"
    prioridades ||--o{ incidencias : "prioridad_id"
    prioridades ||--o{ sla : "prioridad_id"
    incidencias ||--o{ comentarios : "incidencia_id"
    incidencias ||--o{ historial_incidencias : "incidencia_id"
    usuarios ||--o{ sesiones : "usuario_id"
```

`tecnico_especialidades` y `tecnico_certificaciones` cuelgan de
`perfiles_tecnico`. Las tablas `niveles_soporte`, `tipos_equipo`,
`estados_equipo`, `propiedades_equipo` y `transiciones_estado` no aparecen en el
diagrama para no recargarlo.

---

## 6. Tablas

Notación: **PK** clave primaria · **FK** clave foránea · **U** único · **N** admite NULL.
Los textos son siempre `NVARCHAR` (admiten tildes y «ñ»).

### 6.1 Catálogos (id fijos, iguales en todos los entornos)

| Tabla | Columnas | Valores iniciales |
| :--- | :--- | :--- |
| `roles` | `id`, `clave` U, `nombre`, `pagina_inicio` | 1 admin · 2 responsable · 3 tecnico · 4 empleado · 5 cliente |
| `estados` | `id`, `nombre` U, `grupo` (`sin_asignar` / `en_curso` / `finalizada`), `orden`, `pausa_sla` | 1 Nueva · 2 Pendiente de asignación · 3 Asignada · 4 En proceso · 5 Pendiente del usuario (`pausa_sla` = 1) · 6 Escalada · 7 Resuelta · 8 Cerrada |
| `transiciones_estado` | `rol_id`, `estado_origen_id`, `estado_destino_id` (PK conjunta) | Las 5 transiciones del técnico (`TRANSICIONES_TECNICO`) |
| `areas` | `id`, `clave` U, `nombre`, `descripcion` N, `permitida_cliente`, `solo_avisos`, `activa` | 1 hardware · 2 software (cliente) · 3 redes · 4 cuentas (cliente) · 5 proveedores (solo avisos) |
| `prioridades` | `id`, `nombre` U, `peso` (0 = la más urgente) | 1 Alta · 2 Media · 3 Baja |
| `niveles_soporte` | `id`, `nombre` U, `orden` U | 1 N1 · 2 N2 · 3 N3 |
| `tipos_equipo` | `id`, `nombre` U, `activo` | Sobremesa, Portátil, Monitor, Impresora, Servidor, Red, Periférico, Móvil |
| `estados_equipo` | `id`, `nombre` U, `permite_asignacion` | 1 En uso · 2 En almacén · 3 En reparación · 4 Retirado (`permite_asignacion` = 0) |
| `propiedades_equipo` | `id`, `nombre` U | 1 Empresa · 2 Personal · 3 Cliente |
| `sedes` | `id` (IDENTITY), `nombre` U, `activa` | Las da de alta la administración |

El grupo de `estados` sustituye a las listas `ESTADOS_SIN_ASIGNAR`,
`ESTADOS_ACTIVOS` y `ESTADOS_FINALES` de `datos.js`, y es lo que usan las
tarjetas del panel.

### 6.2 `usuarios`

| Columna | Tipo | Reglas |
| :--- | :--- | :--- |
| `id` | INT IDENTITY | PK |
| `nombre_completo` | NVARCHAR(100) | No vacío |
| `email_empresa` | NVARCHAR(254) | U, formato `x@y.z`. No distingue mayúsculas (intercalación CI). |
| `telefono_empresa` | NVARCHAR(20) | |
| `empresa` | NVARCHAR(100) | |
| `sede_id` | SMALLINT | FK `sedes` |
| `seccion` | NVARCHAR(100) | |
| `puesto` | NVARCHAR(100) N | |
| `rol_id` | TINYINT | FK `roles` |
| `activo` | BIT | Por defecto 1. Se desactiva, no se borra. |
| `password_hash` | NVARCHAR(255) | `scrypt$N$r$p$sal$hash` (ver sección 9) |
| `debe_cambiar_password` | BIT | Por defecto 1 (contraseña temporal) |
| `fecha_creacion`, `fecha_actualizacion` | DATETIME2(3) | UTC |
| `ultimo_acceso` | DATETIME2(3) N | |

### 6.3 Perfil de técnico

* **`perfiles_tecnico`**:
  * `usuario_id` (PK, FK `usuarios`).
  * `nivel_soporte_id` (FK).
  * `max_tickets` (1–20, por defecto 5).
  * `horario` N.
  * `disponible`.
* **`tecnico_especialidades`**: `usuario_id` + `area_id` (PK conjunta). Sustituye a la lista `especialidades`.
* **`tecnico_certificaciones`**: `id`, `usuario_id`, `nombre` (único por técnico). Sustituye a la lista `certificaciones`.

### 6.4 `equipos`

| Columna | Tipo | Reglas |
| :--- | :--- | :--- |
| `id` | INT IDENTITY | PK |
| `codigo` | NVARCHAR(20) | U. Mayúsculas, números y guiones, de 2 a 20 caracteres, sin guion al principio. No cambia al editar. |
| `tipo_equipo_id` | TINYINT | FK |
| `propiedad_id` | TINYINT | FK, por defecto 1 (Empresa) |
| `marca` / `modelo` | NVARCHAR(60) / NVARCHAR(80) | Obligatorios |
| `numero_serie`, `sistema_operativo`, `almacenamiento` | NVARCHAR(60) N | |
| `procesador` | NVARCHAR(80) N | |
| `ram_gb` | SMALLINT N | 1–4096 |
| `direccion_ip` | VARCHAR(45) N | Cabe una IPv6 aunque hoy solo se validen IPv4 |
| `usuario_id` | INT N | FK `usuarios`: a quién está asignado |
| `sede_id` | SMALLINT N | FK `sedes` |
| `estado_equipo_id` | TINYINT | FK |
| `fecha_adquisicion` | DATE N | |
| `notas` | NVARCHAR(500) N | |
| `fecha_creacion`, `fecha_actualizacion` | DATETIME2(3) | |

### 6.5 `incidencias` (incluye avisos de proveedor)

| Columna | Tipo | Reglas |
| :--- | :--- | :--- |
| `id` | INT IDENTITY | PK |
| `codigo` | calculada, persistida | U. `POM-` + id con al menos 4 cifras |
| `tipo` | NVARCHAR(20) | `incidencia` o `aviso_proveedor` |
| `usuario_id` | INT N | FK. Solicitante, **tomado siempre de la sesión**. Obligatorio en incidencias y NULL en avisos. |
| `area_id`, `prioridad_id` | TINYINT | FK |
| `estado_id` | TINYINT | FK, por defecto 1 (Nueva) |
| `nivel_soporte_id` | TINYINT | FK, por defecto 1 (N1) |
| `tecnico_asignado_id` | INT N | FK `usuarios` |
| `equipo_id` | INT N | FK `equipos` (sección 4) |
| `titulo` | NVARCHAR(150) | No vacío |
| `descripcion` | NVARCHAR(4000) | |
| `diagnostico`, `respuesta_soporte`, `notas_internas` | NVARCHAR(1500) N | `respuesta_soporte` la ve el solicitante; `notas_internas` **nunca** |
| `proveedor_nombre` | NVARCHAR(100) N | Obligatorio en avisos y NULL en incidencias |
| `proveedor_contacto` | NVARCHAR(150) N | |
| `origen` | NVARCHAR(10) | `manual` (por defecto) o `correo` |
| `referencia_correo` | NVARCHAR(255) N | `Message-ID`. Único si no es NULL (evita avisos duplicados). Obligatorio si `origen` = `correo`. |
| `pendiente_revision` | BIT | Avisos llegados por correo hasta que la administración los confirma |
| `fecha_limite_asignacion`, `fecha_limite_resolucion` | DATETIME2(3) N | SLA fijado al crear (sección 8). NULL en avisos. |
| `valoracion_puntuacion` | TINYINT N | 1–5 |
| `valoracion_comentario` | NVARCHAR(500) N | |
| `valoracion_fecha` | DATETIME2(3) N | Las tres columnas de valoración van juntas: o todas vacías o con puntuación y fecha |
| `fecha_creacion`, `fecha_actualizacion` | DATETIME2(3) | |
| `fecha_resolucion` | DATETIME2(3) N | Se fija al pasar a Resuelta o Cerrada y se anula al reabrir |

Índices:

* Por estado y prioridad.
* Por técnico y estado.
* Por solicitante y fecha.
* Por equipo.
* Por fecha de creación.
* Por código (único).
* Por referencia de correo (único, filtrado).

### 6.6 `comentarios`

* `id` (PK).
* `incidencia_id` (FK).
* `autor_id` (FK `usuarios`).
* `tipo`: `publico` lo ve el solicitante; `interno` solo el equipo de soporte.
* `texto` (NVARCHAR(1000), no vacío).
* `fecha`.

### 6.7 `historial_incidencias`

| Columna | Reglas |
| :--- | :--- |
| `id`, `incidencia_id`, `fecha` | |
| `actor_id` | FK `usuarios`. NULL = acción automática del sistema (para automatizaciones futuras). |
| `tipo` | `creacion`, `asignacion`, `reasignacion`, `estado`, `escalado`, `prioridad`, `edicion`, `comentario`, `valoracion`, `equipo` (cambio del equipo afectado) (texto abierto: un tipo nuevo no cambia la tabla) |
| `detalle` | NVARCHAR(1000). Frase legible. |
| `valor_anterior`, `valor_nuevo` | Texto del antes y el después («Asignada», «N2», «Diego Salinas») |
| `tecnico_anterior_id`, `tecnico_nuevo_id` | FK `usuarios`. En asignación y reasignación: técnico saliente y entrante. En un escalado, `tecnico_anterior_id` es el técnico que escala y queda liberado. |

### 6.8 `sla`

* `id`.
* `prioridad_id` (FK).
* `horas_asignacion` y `horas_resolucion`: asignación ≥ 1, resolución ≤ 720 y asignación < resolución.
* `vigente_desde`.
* `creado_por` (FK, N).

Clave única: `prioridad_id` + `vigente_desde`.

Cambiar los plazos **inserta filas nuevas**, nunca actualiza las anteriores. Así
queda el registro de qué plazos había en cada momento.

### 6.9 `sesiones`

* `token_hash` (BINARY(32), PK): SHA‑256 del token de la cookie. El token en sí no se guarda.
* `usuario_id`.
* `fecha_creacion`, `ultima_actividad`, `fecha_expiracion`.
* `fecha_revocacion` N: se rellena al cerrar sesión o al desactivar al usuario.

### 6.10 `versiones_esquema`

`version` (PK), `descripcion`, `fecha_aplicacion`. Registra cada script aplicado.

---

## 7. Del almacenamiento del navegador a SQL

Qué pasa con cada campo de `localStorage` (lo aplica `generar_datos_demo.js` y
lo tendrá que aplicar el backend):

| Antes (`localStorage`) | Ahora (SQL Server) |
| :--- | :--- |
| `incidencia.codigo` como clave | `incidencias.id` como clave. `codigo` calculado. |
| `comentario.codigo`, `historial.codigo` | `incidencia_id` |
| `area: "hardware"`, `estado: "Nueva"`, `prioridad: "Alta"`, `nivel_soporte: "N1"` | `area_id`, `estado_id`, `prioridad_id`, `nivel_soporte_id` |
| `incidencia.equipo_codigo` (texto) | `equipo_id` (FK) |
| `usuario.equipo_codigo` | Desaparece. Los equipos del usuario salen de `equipos.usuario_id`. |
| `usuario.rol`, `usuario.sede` | `rol_id`, `sede_id` |
| `nivel_soporte`, `max_tickets`, `horario`, `disponible` del técnico | `perfiles_tecnico` |
| `especialidades: ["hardware", ...]` | Filas en `tecnico_especialidades` |
| `certificaciones: [...]` | Filas en `tecnico_certificaciones` |
| `password_provisional` (en claro) | `password_hash` |
| `valoracion: { puntuacion, comentario, fecha }` | `valoracion_puntuacion`, `valoracion_comentario`, `valoracion_fecha` |
| `historial.de` / `historial.a` | `valor_anterior` / `valor_nuevo`, más `tecnico_anterior_id` / `tecnico_nuevo_id` |
| `equipo.tipo`, `equipo.estado`, `equipo.sede` | `tipo_equipo_id`, `estado_equipo_id`, `sede_id` |
| `equipo.propiedad` (Empresa, Personal o Cliente) | `equipos.propiedad_id` |
| `pompom_sedes` (`{ id, nombre, activa }`) | Filas de `sedes`. Usuarios y equipos guardan el nombre en el navegador y `sede_id` en la base: renombrar en la base es un solo `UPDATE`. |
| `pompom_sla` (un único objeto) | Filas de `sla` con vigencia, y fechas límite en cada incidencia |
| Textos vacíos `""` | `NULL`. La API los devuelve como `""` si el frontend lo necesita. |
| Fechas ISO `...Z` | `DATETIME2(3)` en UTC |
| `pompom_version_datos`, «Restaurar datos de demostración» | Desaparecen. Se usa `03_datos_demo.sql` en una base de desarrollo. |
| `pompom_avisos_leidos` (`{ idUsuario: fecha }`: hasta cuándo ha leído cada persona sus notificaciones) | Columna nueva `usuarios.avisos_leidos_hasta DATETIME2(3) NULL` (ver la sección 11). Las notificaciones no se guardan: se calculan con `historial_incidencias` y `comentarios`. |

---

## 8. Reglas que aplica el servidor (no la base)

Hay reglas que dependen de otras tablas o de quién hace la acción. No caben en
una restricción de la base y las comprueba el backend en cada operación:

* **Solicitante:** `usuario_id` sale de la sesión, nunca del cuerpo de la petición. Un solicitante solo ve sus incidencias y solo los comentarios `publico`.
* **Clientes:** solo pueden usar áreas con `permitida_cliente` = 1.
* **Técnicos:**
  * Solo un usuario con rol técnico tiene `perfiles_tecnico`, y solo él puede ser `tecnico_asignado_id`.
  * Un técnico con incidencias activas no puede cambiar de rol ni desactivarse.
* **Estados:**
  * El técnico solo hace las transiciones de `transiciones_estado`. Asignar, escalar, aplazar, cerrar y valorar son acciones con sus propias reglas (las mismas que hoy en `datos.js`).
  * Al pasar a un estado `finalizada` se fija `fecha_resolucion`; al reabrir se anula.
  * Volver a `sin_asignar` libera al técnico.
* **Equipos:**
  * Un equipo «Retirado» no tiene usuario y no admite incidencias nuevas.
  * Administración, responsable y técnicos dan de alta y editan equipos; solo administración y responsable los retiran o modifican uno retirado.
  * Un solicitante solo puede indicar sus propios equipos. El técnico asignado, la responsable y administración pueden enlazar cualquier equipo en servicio.
* **Historial:** cada cambio de estado, asignación, prioridad o texto inserta una fila, **en la misma transacción** que el cambio.
* **Avisos por correo:** el servicio de correo entra con una clave propia y los avisos nacen con `pendiente_revision` = 1.

### Cálculo del SLA

* **Al crear una incidencia (no un aviso):**
  * `fecha_limite_asignacion` = `fecha_creacion` + `horas_asignacion` de la fila de `sla` vigente para su prioridad.
  * `fecha_limite_resolucion` = `fecha_creacion` + `horas_resolucion` de esa misma fila.
* **Al cambiar la prioridad:** se recalculan las dos fechas con la fila vigente en ese momento.
* **Cambiar los plazos** no afecta a las incidencias existentes.

Fila vigente de una prioridad:

```sql
SELECT TOP (1) horas_asignacion, horas_resolucion
FROM dbo.sla
WHERE prioridad_id = @prioridad_id AND vigente_desde <= SYSUTCDATETIME()
ORDER BY vigente_desde DESC;
```

Previsto, sin cambiar tablas:

* Detener el reloj en los estados con `pausa_sla` = 1. Se calcula con el historial, que ya guarda cuándo se entra y se sale de cada estado.
* Calendario laboral y festivos: sería una tabla nueva, `festivos`.

---

## 9. Contraseñas y sesiones

**Formato del hash:** `scrypt$16384$8$1$<sal base64>$<hash base64>` (64 bytes,
sal aleatoria de 16 bytes). Se usa el módulo `crypto` de Node, sin dependencias
nuevas. Para verificar:

```js
const crypto = require("crypto");

function verificarPassword(password, guardado) {
    const [alg, N, r, p, sal, hash] = guardado.split("$");
    if (alg !== "scrypt") return false;
    const calculado = crypto.scryptSync(password, Buffer.from(sal, "base64"), 64, { N: +N, r: +r, p: +p });
    return crypto.timingSafeEqual(calculado, Buffer.from(hash, "base64"));
}
```

**Sesión:**

1. Al iniciar sesión se genera un token aleatorio (`crypto.randomBytes(32)`).
2. El token se envía en una cookie `HttpOnly`, `Secure` y `SameSite=Lax`.
3. En la base solo se guarda su SHA‑256.
4. Cerrar sesión o desactivar al usuario rellena `fecha_revocacion`.

Las contraseñas de prueba de `pompom-mockdata.json` y de la página de login son
solo para desarrollo. En `03_datos_demo.sql` ya van cifradas, y ese script no se
ejecuta en producción.

---

## 10. Ajustes del frontend para encajar con el modelo

**Hechos** (el frontend ya trabaja como la base de datos):

| Dónde | Cambio |
| :--- | :--- |
| Portal (`index.html`, `script.js`) | El equipo es un desplegable con los equipos del inventario asignados a la persona, o «Ninguno». Si solo tiene uno, queda elegido. Se rechaza cualquier otro código. Asunto de 150 caracteres como máximo y descripción de 4000. |
| Formulario de usuario (`admin.html`, `admin.js`) | Sin campo «equipo»: muestra los equipos asignados y remite al inventario. La sede es un desplegable del catálogo `pompom_sedes`. |
| Aviso de proveedor (`admin.html`, `admin.js`) | El equipo afectado se elige del inventario (sin retirados), o ninguno. |
| Inventario (`inventario.html`, `inventario.js`) | Página propia para administración, responsable y técnicos. Desplegables de propiedad y sede. Los técnicos dan de alta y actualizan, pero no retiran ni modifican equipos retirados. |
| Ficha del técnico (`tecnico.html`, `tecnico.js`) | Apartado «Equipo afectado»: el técnico asignado enlaza la incidencia con un equipo del inventario (`cambiarEquipoIncidencia`), con su entrada en el historial. |
| Sedes (`admin.html`, pestaña Sedes) | Administración crea, renombra, desactiva y reactiva sedes. No se borran; siempre queda al menos una activa; las desactivadas no se ofrecen en altas nuevas, pero quien ya la tiene la conserva. |
| Datos de prueba | `usuarios` ya no tiene `equipo_codigo`; `equipos` lleva `propiedad`; hay catálogo `sedes` con estado. Versión de datos 5. |
| Armazón común (`shell.js`, `estilos.css`) | Menú lateral según el rol, buscador de incidencias y equipos, y campana de notificaciones. El buscador solo ofrece lo que cada rol puede abrir (solicitante: sus incidencias; técnico: las asignadas; responsable y administración: todas). La API tendrá que aplicar el mismo filtro. |
| Notificaciones | Se deducen del historial y de los comentarios públicos (nunca de los internos para el solicitante). Solo se guarda la fecha de la última lectura (`pompom_avisos_leidos`). |
| Respuestas predefinidas (`equipo-ui.js`) | Textos fijos en el código. Si se quieren editar desde administración, irían en una tabla nueva `respuestas_predefinidas` (sección 11). |

**Pendientes para cuando exista la API:**

| Dónde | Cambio |
| :--- | :--- |
| `script.js:18` y `admin.js:39` | Eliminar `generarCodigo()`: el código lo devuelve la API. |
| `datos.js` | Las operaciones (`asignarIncidencia`, `cambiarEstadoTecnico`, `guardarEquipo`…) pasan a llamar a la API con `fetch`. Las reglas se quedan en el servidor. |

---

## 11. Ampliaciones previstas y cómo se harían sin borrar nada

| Ampliación | Script futuro |
| :--- | :--- |
| Registro de notificaciones (correo, Make) | Tabla nueva `notificaciones`, enlazada con `incidencias` |
| Historial de cambios de un equipo | Tabla nueva `historial_equipos` |
| Calendario laboral y festivos para el SLA | Tabla nueva `festivos` y columnas nuevas en `sla` o en `sedes` |
| Pausa del SLA en «Pendiente del usuario» | Sin cambios de tablas: `estados.pausa_sla` ya existe |
| Empresas o secciones como catálogo | Tablas nuevas `empresas` / `secciones` y columnas `empresa_id` / `seccion_id` con NULL. Se rellenan con un `UPDATE` y el texto antiguo se deja de usar. |
| Adjuntos | Tabla nueva `adjuntos` (los ficheros fuera de la base) |
| Base de conocimiento | Hecho en `04_operativa.sql` (apartado 12) |
| Nuevo estado o nueva área | `INSERT` en el catálogo y, si hace falta, en `transiciones_estado` |
| Lectura de notificaciones | `ALTER TABLE usuarios ADD avisos_leidos_hasta DATETIME2(3) NULL` en un script de versión 3. No borra nada: las filas existentes quedan con `NULL` (= todo sin leer). |
| Respuestas predefinidas editables | Tabla nueva `respuestas_predefinidas` (`titulo`, `texto`, `activa`), sin tocar las existentes |

---

## 12. Operativa diaria (`04_operativa.sql`, versión 4)

Seis funciones pensadas para los problemas de cada día del soporte. En el navegador viven en `public/operativa.js` y en `datos.js`; estas son sus tablas.

| Función | Tablas | Notas |
| :--- | :--- | :--- |
| Problemas frecuentes (portal guiado) | `plantillas`, `plantilla_preguntas`, `plantilla_pasos`, `incidencia_respuestas`, `autoservicio`; columna `incidencias.plantilla_id` | Las respuestas copian el texto de la pregunta: si la plantilla cambia, la incidencia conserva lo que se preguntó. `plantilla_preguntas.opciones` es una lista JSON (`ISJSON`). `autoservicio` cuenta los «Esto lo ha resuelto» (problemas que no llegaron a ser incidencia). |
| Confirmar o reabrir | columnas `incidencias.reaperturas`, `confirmada_por_usuario`, `cierre_automatico`; filas nuevas en `transiciones_estado` (roles 4 y 5: Resuelta → Cerrada / En proceso / Pendiente de asignación) | El cierre automático a los 5 días lo hará una tarea del servidor; el historial lo registra con `actor_id` NULL. |
| Escalado con ficha de traspaso | `traspasos`, `incidencia_pasos_hechos` | Un traspaso por escalado. La devolución («no procede») se guarda en la misma fila (`devolucion_*`). `impacto` admite los mismos cuatro valores que `IMPACTOS_TRASPASO`. |
| Incidencias graves | `incidencias_graves`, `grave_sedes`, `grave_actualizaciones`, `grave_afectados`, `grave_incidencias` | Sin filas en `grave_sedes` = todas las sedes. Una incidencia solo puede vincularse a una grave (`UQ_grave_incidencias_incidencia`). Al resolver la grave, el servidor resuelve las vinculadas en la misma transacción. |
| Base de conocimiento | `articulos` | Código `KB-001` calculado. `fecha_revision` (90 días tras cada revisión) marca los artículos «por revisar». Archivar = `activo = 0`. |
| Altas y bajas | `procesos_personal`, `tareas_proceso` | Solo una baja abierta por persona (índice filtrado). Las acciones `recoger_equipo` y `desactivar_cuenta` se ejecutan en el servidor al marcar la tarea, en la misma transacción. |

Nuevos tipos de `historial_incidencias.tipo`: `confirmacion`, `reapertura`, `devolucion`, `articulo` y `grave`. La columna es texto libre, así que no hace falta cambiar la tabla.

Claves del navegador y su tabla:

| `localStorage` | Tabla |
| :--- | :--- |
| `pompom_plantillas` | `plantillas` + `plantilla_preguntas` + `plantilla_pasos` |
| `pompom_autoservicio` | `autoservicio` |
| `pompom_articulos` | `articulos` |
| `pompom_incidencias_graves` | `incidencias_graves` y sus cuatro tablas ligadas |
| `pompom_altas_bajas` | `procesos_personal` + `tareas_proceso` |
