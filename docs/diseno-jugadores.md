# Diseño — Silo Jugadores

Estado: **validado**, pendiente de implementación. Ver contexto en [`roadmap.md`](roadmap.md).

> ⚠️ **Regla de oro (fase de diseño):** no puede salir ninguna comunicación (email, push, SMS, WhatsApp) a jugadores ni a sus contactos. Ver `CLAUDE.md`.

## Decisiones

- **ID del jugador = documento.** Es la clave para conectar con sistemas externos (UAR, Catapult, etc.).
  - Argentinos: DNI, solo números, sin puntos → `46700452`.
  - Extranjeros: `PAS-` + pasaporte, en mayúsculas y sin espacios → `PAS-AB123456`.
  - El ID no se puede cambiar: si se carga mal, se crea el jugador correcto y se migran sus datos.
- **Login:** Firebase Auth con **Google** y **link por email** (sin contraseñas). Durante la fase de diseño **solo Google**; el link por email (que envía un mail) queda deshabilitado hasta levantar la regla de oro. Los jugadores entran solo con invitación **habilitada por un admin** desde la ficha (autorizado por los admins para el presentismo por QR).
- **Confirmación de partido por las familias (autorizado por los admins 12/2026):** link secreto por convocatoria (división + día, `convocatoriaId = {division}_{fecha}`; `confirmaciones/{token}`, token al azar de 24 caracteres, con la citación y los partidos del día) que el staff pasa a mano; la app no envía nada. Sin login: quien tiene el link lee ese documento (no se puede listar) y responde por un chico de la lista hasta 24 h antes. En el link cada chico es un **alias al azar** con nombre y apellido completos; la tabla alias → documento está en `confirmaciones/{token}/privado/mapa` y solo la lee el staff. Riesgo aceptado: con el link, cualquiera puede ver y responder por otro chico de ese partido (queda la hora y el staff corrige o cierra el link).
- **Admins iniciales:** `sebastian.echavarria@cuba.org.ar`, `diegocamps@cuba.org.ar`.
- **Estructura del club:** ramas Plantel (divisiones Plantel y M22), Juveniles (M19, M17, M16, M15) e Infantiles (M14 a M6). Ver `src/lib/estructura.ts`.

## Colecciones (Firestore)

```
users/{uid}                     cuenta de login y rol
divisiones/{divisionId}         plantel, m22, m19, m17, m16, m15, m14…m6
temporadas/{anio}               ej.: 2026
  └ equipos/{equipoId}          división + nombre
jugadores/{documento}           datos básicos
  ├ privado/datos               datos sensibles
  ├ temporadas/{anio}           división del jugador en esa temporada
  └ mediciones/{id}             peso y estatura mensuales (historial hasta 12/2026 y base de BD.UAR)
  └ antropometria/{id}          controles de Nutrición: peso, estatura, masa adiposa y muscular (desde 12/2026)
invitaciones/{email}            vincula el login con su jugador
autorizaciones/{email}          rol de staff / coordinación asignado por un admin
importaciones/{id}              registro de cada importación (auditoría)
```

### `users/{uid}`

| Campo | Tipo | Notas |
| --- | --- | --- |
| email | string | en minúsculas |
| nombre | string | |
| rol | `jugador` \| `staff` \| `coordinacion` \| `admin` | solo un admin lo cambia |
| jugadorId | string? | documento del jugador (rol jugador) |
| divisiones | string[]? | divisiones a cargo (rol staff) |

### `divisiones/{divisionId}`

| Campo | Tipo | Ejemplo |
| --- | --- | --- |
| nombre | string | Mayores |
| orden | number | 1 |

### `temporadas/{anio}` y `equipos/{equipoId}`

- Temporada: `anio` (number), `activa` (boolean).
- Equipo: `divisionId`, `nombre`, `orden`.
- Equipos por división, editables en `/admin/divisiones/` (admin y coordinación). Plantel arranca con **Primera, Intermedia, Pre A–F**; el resto se crea según cada división.

### `jugadores/{documento}`

| Campo | Tipo | Origen BD.UAR |
| --- | --- | --- |
| tipoDocumento | `DNI` \| `PAS` | derivado |
| apellido, nombre | string | Apellido, Nombre (sin espacios sobrantes) |
| fechaNac | string `AAAA-MM-DD` | Fecha Nac. |
| puestoNumero | number? | Puesto ("12 - Centro" → 12) |
| puestoNombre | string | Puesto ("Centro", "Primera línea") |
| divisionActual | string | división del club, desde Categoria: Mayores → `plantel`; M22/M21/M20 → `m22`; M19/M18 → `m19`; M17/M16/M15 → igual |
| categoriaUAR | string | Categoria tal cual (referencia) |
| esReferee | boolean | Jug/Ref |
| activo | boolean | |
| uid | string? | se completa cuando el jugador entra a la app |
| equipoActual | string \| null | equipo habitual en la temporada actual, de su división (ej.: `plantel-primera`) |

### `jugadores/{documento}/privado/datos`

| Campo | Tipo | Origen BD.UAR |
| --- | --- | --- |
| email | string | Email (minúsculas) |
| celular | string | Celular |
| contactoEmergencia | {nombre, telefono, vinculo} | Tel.Emergencia (hoy vacío: completar) |
| obraSocial | {nombre, numero} | O.Social |
| tutor | {nombre, telefono, email}? | solo menores |
| consentimiento | {fecha, version}? | se registra en la app |
| union, club, ultimoFichajeUAR | string | Union, Club, Ult.fichaje |

El **peso y la estatura** de BD.UAR se guardan como primera medición del silo Rendimiento (datos corporales), no en el jugador: `jugadores/{documento}/mediciones/bduar-{anio}` con `pesoKg`, `estaturaM`, `fuente: "BD.UAR"`, `temporada`, `fecha`.

### `importaciones/{id}`

Registro inmutable de cada importación: `fecha`, `archivo`, `uid` y `email` del admin, `temporada`, `totales` (filas, nuevos, actualizados, sin cambios, errores, invitaciones). Solo admins lo crean y lo leen; nadie lo modifica.

### `jugadores/{documento}/temporadas/{anio}`

`divisionId` del jugador en esa temporada (historial de categorías) y, en Mayores, `equipoId`.

### Equipos por división

- Pantalla `/plantel/equipos/`: "Sin asignar" a la izquierda y una columna por equipo (Primera, Intermedia, Pre A, Pre B, Pre C) con resumen forwards/backs. Se mueve **arrastrando** la tarjeta (escritorio) o con el menú de la tarjeta (celular).
- **Autoguardado** activado por defecto: guarda 1 s después del último cambio. Se puede apagar (preferencia guardada en el navegador) y vuelve el guardado manual con "Guardar cambios" / "Descartar". Ante un error, pasa a modo manual.
- Asignan: admin, coordinación y el staff de cada división. Las reglas solo permiten cambiar `equipoActual` / `equipoId`, con un equipo que exista en la temporada actual y sea de la división del jugador.
- Al importar, si un jugador cambia de división (ej.: de M22 a Plantel) su equipo anterior se borra.
- Sin historial de cambios por ahora.
- ⚠️ Cambio de temporada: actualizar `TEMPORADA_ACTUAL` (`src/lib/estructura.ts`) y `temporadaActual()` (`firestore.rules`).

### `invitaciones/{email}`

`jugadorId` y `creada`. Se crea en la importación por cada email de jugador. **No envía ningún mail**: es solo un registro que se usa cuando el jugador entra por su cuenta.

## Permisos (Security Rules)

El rol se lee de `users/{uid}`.

| Rol | `jugadores` | `privado` | Otros |
| --- | --- | --- | --- |
| Jugador | Solo el suyo | Solo el suyo; puede editar contacto, emergencia y consentimiento | — |
| Staff | Los de sus divisiones | Los de sus divisiones (todo) | Lectura de divisiones, temporadas, equipos |
| Médico / kine | Todos | Todos | Lesiones de todas las divisiones; no ve presentismo ni administración |
| Preparador físico | Todos | No | Tests físicos de todas las divisiones (carga y estándares); no ve presentismo, lesiones ni administración |
| Coordinación | Todos | Todos | Lectura de todo |
| Admin | Lectura y escritura | Lectura y escritura | Gestiona usuarios, roles, invitaciones |

- Por qué `privado` es un documento aparte: Firestore da permisos por documento, no por campo.
- El documento (DNI/pasaporte) es el ID, así que lo ve quien puede ver al jugador. No debe aparecer en pantallas públicas ni en URLs compartidas.

## Login y vinculación

1. El usuario entra con Google o link por email.
2. Si existe `invitaciones/{su email}`, la app crea `users/{uid}` con rol `jugador` y su `jugadorId`, y completa `uid` en el jugador. Las reglas verifican que el email coincida con la invitación.
3. Staff y coordinación: un admin los busca en el **directorio de Google Workspace** del club (`/admin/usuarios/`, People API `searchDirectoryPeople`, permiso de solo lectura `directory.readonly` pedido solo al usar el buscador), elige rol y divisiones y se crea `autorizaciones/{email}`. Al entrar por primera vez, la app crea su perfil con ese rol (las reglas verifican que coincida). La autorización tiene prioridad sobre una invitación de jugador. **No se envía ningún aviso**: el admin le avisa por su cuenta.
   - Desde la app solo se asignan los roles jugador, staff y coordinación. **Admin solo por la lista fija.** Nadie puede cambiar ni borrar a un admin (tampoco a sí mismo).
   - "Quitar acceso" borra el perfil, la autorización y la invitación (para que no se vuelva a vincular solo).
4. Los admins iniciales se cargan a mano en `users/{uid}` la primera vez.

## Importación de BD.UAR

Página de admin, todo en el navegador (sin servidor):

1. Se sube el `.xls` exportado de BD.UAR.
2. Validación y normalización:
   - Documento: numérico (DNI) o `PAS-…`; si no cumple, se marca para revisar.
   - Decimales: `85,3` → `85.3`; estatura en metros.
   - Puesto: separar número y nombre.
   - Categoría → `divisionId`.
   - Emails en minúsculas; textos sin espacios sobrantes.
3. Vista previa por documento: **nuevos / actualizados / sin cambios / con errores**.
4. Al confirmar se escriben divisiones, temporada y equipos de Mayores, jugadores, `privado`, temporada del jugador, invitaciones, la medición inicial y el registro de la importación.
   - Se escribe con `merge`: no se pisan campos que no vienen de BD.UAR (uid, contacto de emergencia, consentimiento).
   - Los jugadores que no están en el archivo no se tocan (no hay bajas automáticas).
   - No se crea invitación si el email está compartido entre jugadores.
5. Se puede repetir con cada exportación nueva sin duplicar.

## Pendientes

- Levantar la regla de oro (habilitar link por email y comunicaciones): requiere autorización de los admins.
- Equipos de M22–M18.
- Teléfono de emergencia: definir cómo se completa (el jugador al entrar a la app).
- Texto y versión del consentimiento (lo define el club).

## Migración de estructura (diciembre 2026)

La primera importación usó las categorías UAR como divisiones. `/admin/divisiones/` → "Aplicar nueva estructura" (solo admin) pasa los datos a las divisiones del club: jugadores (división, categoría UAR, equipo), staff y autorizaciones, equipos (`mayores-*` → `plantel-*`) y borra las divisiones viejas. Muestra antes qué cambia y es idempotente.
