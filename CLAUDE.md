# web.app

Proyecto del departamento de Tecnología de la capitanía de Rugby del CUBA. Equipo de 2-3 desarrolladores, todos trabajando con Claude Code.

## ⚠️ Regla de oro (fase de diseño)

**No puede salir ninguna comunicación a jugadores ni a sus contactos**: ni emails, ni notificaciones push, ni SMS, ni WhatsApp. Aplica a datos reales (por ejemplo, los importados de BD.UAR).

- No usar `sendSignInLinkToEmail`, `sendEmailVerification`, `sendPasswordResetEmail` ni ninguna función que envíe mails.
- No enviar push (FCM), no instalar extensiones de envío de mails (ej.: "Trigger Email") ni integrar servicios de mensajería.
- El login por **link por email queda deshabilitado**; solo Google.
- **Excepción autorizada por los admins (12/2026):** los jugadores pueden entrar con Google (cualquier cuenta, pantalla de OAuth "Externo") **solo si un admin habilitó su invitación** desde la ficha (`invitaciones/{email}.habilitada`), y solo para el presentismo (QR + encuesta), sus **lesiones propias** (ver su historial sin notas médicas y avisar una lesión), sus **resultados de tests físicos** (solo lectura; con el objetivo de su división y de su puesto, y el **ranking de tests** de su división: nombre, puesto y mejor resultado de la temporada de sus compañeros, con las burbujas camada, línea y puesto, sin ningún otro dato personal; ampliación autorizada 12/2026) y el **gimnasio** (ver las rutinas de su división y las rutinas individuales que le asignaron, y avisar las sesiones que hizo, con RPE, minutos y, opcional, cómo llegó: sueño, energía y estrés del 1 al 5, y el detalle serie por serie con sus pesos (repeticiones, kg y RIR) para ver "Mis máximos", y la **videoteca de gimnasio**: todos los ejercicios del catálogo con el video y la nota que cargó el PF, aunque no estén en sus rutinas (ampliación autorizada 12/2026), y el **ranking** de su división: nombre, puesto y mejor 1RM estimado por ejercicio de sus compañeros de camada y de su línea, sin ningún otro dato personal; ampliaciones autorizadas 12/2026; el aviso cuenta para los KPIs sin confirmación del PF) su **foto de perfil** (selfie o imagen; solo él la sube o la borra; la ven quienes ven su ficha), **Mis datos** (ve sus datos básicos, email, obra social y peso/altura; edita su celular y su contacto de emergencia, y la importación de BD.UAR no pisa el celular que editó) y **nutrición** (ver su resumen y registrar su agua, el color de la orina y su peso y su estatura en casa) y su **agenda en el Inicio** (próximos entrenamientos de su división, los días de las rutinas de gimnasio que ya ve, próximos partidos de su equipo, desde `agendaPartidos`, sin planilla ni formación, y las **citas** a las que lo llaman el médico / kine, la nutricionista, el PF o el AT (análisis de video, solo en sus divisiones; ampliación autorizada 12/2026); la cita no se le avisa: la ve al entrar; al tocarla ve el detalle (nota, lugar y quién lo citó) y, en las citas individuales, la **devolución** corta que el profesional escribe después, también sin aviso; ampliación autorizada 12/2026); ampliaciones autorizadas 12/2026. **WhatsApp desde la ficha (autorizado 12/2026):** junto al celular del jugador y al de su contacto de emergencia hay un botón que abre WhatsApp (`wa.me`) con ese número, sin texto, para que **una persona** escriba a mano; la app no envía nada ni tiene mensajes automáticos o masivos. **Confirmación de partido por las familias (autorizado 12/2026, pensado para rugby infantil):** la **convocatoria** es por **división y día** (toda la camada citada a la misma hora, aunque jueguen varios equipos; los partidos siguen siendo uno por equipo). El staff la gestiona **solo** en Partidos → solapa **Convocatorias** (el partido y el Día de partido tienen un acceso "Convocatoria →" que lleva ahí) y genera **un link secreto por convocatoria** (`/confirmar/?t=…`) y lo pasa **a mano** (por ejemplo, en el grupo de padres); la app no envía nada. Los padres entran **sin login**, eligen a su hijo (nombre y apellido completos, con un alias al azar: nunca el DNI) y responden Sí / No / En duda hasta 24 h antes de la citación. **Resultados en vivo para las familias (pedido 12/2026, requiere el ok de los admins):** un link secreto por división y día (`/resultados/?t=…`) que el staff genera y pasa **a mano**, con marcador, reloj y anotaciones de los partidos del día, **sin nombres de jugadores**; la app no envía nada. Habilitar no envía nada: se avisa en persona. Las importaciones crean invitaciones **sin habilitar**. **La regla de oro sigue vigente:** esta excepción no habilita ningún tipo de comunicación a los jugadores de la base ni a sus contactos.
- Probar con datos ficticios y cuentas del equipo, nunca con emails o teléfonos de jugadores.
- Esta regla solo se levanta con autorización explícita de los admins (ver `docs/diseno-jugadores.md`).

## Contexto del proyecto

- **Objetivo:** construir herramientas tecnológicas que generen información valiosa para la toma de decisiones en el rugby del CUBA.
- **Estructura del club** (`src/lib/estructura.ts`): tres ramas.
  - **Plantel:** división *Plantel* (equipos Primera, Intermedia, Pre A–F) y división *M22*.
  - **Juveniles:** divisiones M19, M17, M16, M15.
  - **Infantiles:** divisiones M14 a M6 (sin equipos iniciales).
  - Cada división tiene **equipos configurables** (`/admin/divisiones/`). La **categoría UAR** (Mayores, M22…) es solo un dato de referencia del jugador: Mayores → Plantel; M22/M21/M20 → M22; M19/M18 → M19; M17/M16/M15 y M14…M6 → igual.
  - Nunca usar "Mayores" ni categorías UAR para organizar: usar siempre las divisiones del club.
  - **Vistas** (`VISTAS` / `vistaDe()` en `estructura.ts`): en filtros y tableros, Plantel y M22 se muestran **juntas como "Plantel"**. Es solo visual: presentismo, tests físicos, staff, admin y la ficha siguen por división.
- **Horizonte:** proyecto a largo plazo; el alcance general aún no está cerrado y se define módulo a módulo.
- **Enfoque modular:** cada funcionalidad es un módulo independiente que se suma de forma incremental. El roadmap, los módulos y los KPIs viven en `docs/roadmap.md`.
- Al proponer o implementar algo, priorizar que los datos sirvan para medir KPIs y tomar decisiones, no solo para registrar información.

### Marca

La app se llama **R-360** (logo "RUGBY 360 · CUBA"). Identidad, logos, escudo y colores oficiales en `docs/marca.md`; archivos en `public/brand/`. Ícono R-360: `r360-icono.svg`. El escudo del club va en la Portada, en el cartel QR, en el ícono de la app en el celular (pelota + escudo chico) y en los partidos, junto al escudo del rival (clubes de la URBA: `src/lib/clubes.ts`).

**Tema visual "R-360 · Negro" (estilo deportivo, colores oficiales: Pantone 300 `#0091FE` + negro + blanco)**, definido en `src/app/globals.css`:

- Usar SIEMPRE los colores con nombre: `bg-fondo`, `bg-panel`, `bg-superficie` / `bg-superficie-alta` (tarjetas translúcidas), `border-borde`, `bg-acento` / `text-acento` (azul Pantone 300, botones y activos), `text-texto`, `text-suave`, `text-tenue`. No usar grises sueltos (`neutral-*`) ni blanco/negro directos.
- Botón principal: `bg-acento text-fondo`. Tarjetas: `rounded-2xl border border-borde bg-superficie`.
- Títulos: clase `titulo` (mayúsculas, cursiva, peso fuerte). Etiquetas: `etiqueta`. Corte en ángulo: `corte-angulo`.
- Confirmaciones: usar `useConfirmar()` de `src/components/ui/Confirmacion.tsx` (con `peligro: true` para acciones destructivas). Nunca `window.confirm` / `window.alert`.
- Pantallas internas: usar `<BarraApp />` (barra lateral izquierda en computadora, que se despliega al pasar el mouse; menú ☰ en celular). Las secciones y quién las ve se definen en `SECCIONES` de `src/components/navegacion/BarraApp.tsx`; lo que todavía no existe va sin `href` ("Pronto").

### Cómo se agrega un módulo

1. Definirlo en `docs/roadmap.md` (objetivo, KPIs, quién carga y quién consulta los datos).
2. Rutas en `src/app/<modulo>/` y componentes propios en `src/components/<modulo>/`.
3. Colecciones en Firestore protegidas con Security Rules (`firestore.rules`), reutilizando la base común (planteles, jugadores, temporadas, usuarios) en lugar de duplicarla.
4. Un PR por módulo o por parte del módulo; nunca mezclar módulos en un mismo PR.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript
- Tailwind CSS v4
- Firebase: Auth (login), Firestore (base de datos NoSQL) y Cloud Messaging (push)
- Deploy: Firebase Hosting, proyecto `cubaglogin`, sitio `cuba-rugby` (https://rugby.cuba.org.ar; también responde en https://cuba-rugby.web.app), plan Spark (sin servidor). Preview por PR y producción desde `main` vía GitHub Actions (`.github/workflows/deploy.yml`); en cada push a `main` también se publican las reglas (`firestore.rules`) antes que la app, no hace falta publicarlas a mano

## Comandos

- `npm run dev` — servidor local (http://localhost:3000)
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript sin emitir
- `npm run build` — build de producción
- `npm run test:unit` — tests unitarios (ej.: normalización de BD.UAR)
- `npm run test:rules` — tests de `firestore.rules` en el emulador (requiere Java)

Antes de dar una tarea por terminada: `npm run lint && npm run typecheck`. Si se tocó `firestore.rules`, también `npm run test:rules` (y agregar tests para lo nuevo).

## Estructura

- `src/app/` — rutas (App Router)
- `src/components/` — componentes reutilizables
- `src/lib/firebase/client.ts` — Firebase en el navegador (`getClientAuth()`, `getDb()`, inicialización perezosa)
- `firestore.rules` — Security Rules de Firestore (por defecto todo denegado)
- `src/lib/` — utilidades

## Reglas de Git (obligatorias)

- **Nunca** hacer push a `main`. Todo cambio entra por Pull Request con 1 aprobación.
- Una rama por tarea, creada desde `main` actualizado: `git fetch origin main && git checkout -b feat/<nombre> origin/main`
- Prefijos de rama: `feat/`, `fix/`, `chore/`, `docs/`
- Commits cortos en imperativo, estilo Conventional Commits: `feat: agrega login`, `fix: corrige fecha en partidos`
- PRs pequeños y enfocados en una sola cosa; completar la plantilla de PR.
- Sin `--force` en ramas compartidas.
- Al abrir un PR, esperar a que termine el deploy (`gh run watch`) y pasar el **link de la preview** (comentario del bot en el PR, `https://cuba-rugby--pr<N>-….web.app`) para probarlo desde el celular.
- **Permisos documentados:** si un PR cambia quién ve, carga, edita o borra algo (`firestore.rules`, `SECCIONES`, la ficha o el Inicio), actualizar `docs/accesos.md` en el mismo PR. Después del merge, **preguntar** si se aplica el cambio al documento "Modelo de permisos" (Claude Docs: https://claude.ai/artifact/9JRsyfjEw5NYqi46Gxfxmc) y, con el ok, actualizarlo directamente: celdas de las tablas por perfil y la tabla de Decisiones.

## Convenciones de código

- TypeScript estricto; evitar `any`.
- La app es una **exportación estática** (`output: "export"`): no usar API Routes, Server Actions, middleware, `cookies()`/`headers()` ni rutas dinámicas sin `generateStaticParams`.
- Los datos de Firestore y el login se usan desde Client Components (`"use client"`) con `getClientAuth()` / `getDb()` de `src/lib/firebase/client.ts`, siempre dentro de efectos o handlers (nunca al importar el módulo). Las páginas pueden ser Server Components solo para contenido estático.
- Usar el alias `@/` para imports desde `src/`.
- Componentes en PascalCase (`PlayerCard.tsx`); utilidades en camelCase.
- Estilos con clases de Tailwind; nada de CSS suelto salvo `globals.css`.

## Seguridad

- Nunca leer, imprimir ni commitear `.env` / `.env.local`. Las variables necesarias están en `.env.example`.
- La app solo usa las variables `NEXT_PUBLIC_FIREBASE_*` (públicas). Nunca commitear claves de service accounts (`*firebase-adminsdk*.json`).
- Toda colección de Firestore debe tener reglas explícitas en `firestore.rules`; nunca dejar reglas abiertas (`allow read, write: if true`).
- Las Security Rules son la única barrera de seguridad (no hay servidor): toda validación de permisos va en `firestore.rules`.

## Firestore y KPIs

- Firestore es NoSQL: no hay JOINs ni agregaciones complejas.
- Los KPIs (ej.: % de asistencia por división y mes) se guardan como totales precalculados (se actualizan al escribir el dato; Cloud Functions no está disponible en Spark), no se calculan recorriendo todas las colecciones.
- Diseñar las colecciones pensando en las consultas que se van a hacer.
