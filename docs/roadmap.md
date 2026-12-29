# Roadmap — Tecnología Rugby CUBA

Documento vivo: se actualiza a medida que se definen módulos y KPIs.

## Objetivo

Generar información valiosa para la toma de decisiones en el rugby del CUBA, organizado en tres ramas: **Plantel** (Plantel y M22), **Juveniles** (M19, M17, M16, M15) e **Infantiles** (M14 a M6).

## Visión: plataforma integral del plantel superior (12/2026)

Pedido de la capitanía: **centralizar toda la información deportiva, física, nutricional y médica de cada jugador en una sola plataforma**, para que el staff (entrenadores, preparadores físicos, nutricionistas y médicos) trabaje sobre los mismos datos. Referencia funcional: la app que se usa hoy (Spectrum Coach); se construye con diseño y datos propios (R-360), no como copia.

| # | Módulo | Ya está | Falta |
| - | ------ | ------- | ----- |
| 1 | **Calendario y planificación** | Horarios de entrenamiento por división (presentismo) | Calendario anual (entrenamientos, semanas libres, descansos), fixture (fecha, rival, horario), planificación de la temporada |
| 2 | **Preparación física y gimnasio** | Tests físicos (evolución y estándares por división) | Rutinas de gimnasio, registro de pesos por ejercicio, seguimiento de cargas |
| 3 | **Nutrición y evaluaciones** | — (issue #17, composición corporal) | Rol nutricionista, citaciones y mediciones programadas, resultados en el perfil, evolución |
| 4 | **Perfil del jugador** | Ficha: datos, puesto, asistencia, lesiones, tests | Peso y altura mensuales con historial; evolución general |
| 5 | **Área médica** | Lesiones, notas médicas, tiempo estimado, alta | Historial / informe médico, tratamientos, **disponibilidad** (disponible / lesionado / en recuperación), **aptitud** para entrenar y competir |
| 6 | **Estadísticas** | — | Partidos (resultados, estadística individual y colectiva); GPS más adelante |
| 7 | **Día de partido** | — | Convocados, formación, cambios, minuto a minuto, resultado en vivo |

**Acceso de los jugadores:** la excepción vigente (`CLAUDE.md`) cubre presentismo, lesiones propias, tests propios y el gimnasio (ver rutinas y avisar sesiones con RPE, minutos, wellness y, opcional, sus pesos serie por serie, autorizado 12/2026). Que el jugador vea su perfil o sus citaciones requiere una **nueva autorización de los admins**. Las citaciones se ven en la app; no se envía nada (regla de oro).

## Decisiones generales

- ⚠️ **Regla de oro (fase de diseño):** no sale ninguna comunicación (email, push, SMS, WhatsApp) a jugadores ni a sus contactos. Ver `CLAUDE.md`.
- **Carga de datos:** la hacen principalmente los **jugadores**, a demanda, desde el celular.
- **App:** PWA (instalable desde el navegador, sin tiendas) con **notificaciones push** (Firebase Cloud Messaging) para pedir la carga de datos (ej.: "¿Fuiste al entrenamiento de hoy?", "Cargá tu peso del mes", "¿Cómo sigue tu lesión?").
- **Validación:** el staff puede validar o corregir lo que carga el jugador (en especial presentismo), para que los KPIs sean confiables.
- **Infraestructura:** Firebase plan Spark (gratuito), proyecto `cubaglogin`. App estática en Firebase Hosting. Sin servidor: la seguridad está en las Security Rules.
- **Push en Spark:** los jugadores reciben notificaciones; se envían manualmente desde la consola de Firebase (Messaging). Los envíos automáticos (recordatorios programados) requieren pasar a Blaze (Cloud Functions).
- **Datos sensibles:** lesiones, datos corporales, nutrición y obra social son datos de salud (Ley 25.326). Acceso restringido por rol y consentimiento de cada jugador; si hay menores (ej.: M18), consentimiento de padre/madre/tutor.

## Roles y permisos

| Rol | Puede |
| --- | ----- |
| Jugador | Cargar y ver **solo sus propios** datos |
| Staff | Ver y validar datos de su división, incluidas lesiones y datos corporales |
| Preparador físico | Ver jugadores y cargar tests físicos y estándares de todas las divisiones (sin datos privados, presentismo, lesiones ni administración) |
| Médico / kinesiólogo | Ver jugadores y cargar/validar lesiones de todas las divisiones (sin presentismo ni administración) |
| Nutricionista | Ver jugadores (sin datos privados) y cargar objetivos y controles de Nutrición de todas las divisiones |
| Coordinación de Rugby | Ver todo; reportes de todas las divisiones |
| Admin (Tecnología) | Gestionar usuarios, roles y configuración |

Los permisos se aplican con Firestore Security Rules (`firestore.rules`). El rol de cada usuario se guarda en su perfil de Firestore (`users/{uid}.role`).

## Silos de información

La información se organiza en **3 silos**. El silo Jugadores es el centro: Rendimiento y Estadística se vinculan a cada jugador por un **ID interno** (el DNI es un dato más, no la clave, por ser sensible).

```
                 ┌──────────────┐
                 │ 1. Jugadores │  (ID interno)
                 └──────┬───────┘
          ┌─────────────┴─────────────┐
┌─────────▼────────┐        ┌─────────▼────────┐
│  2. Rendimiento  │        │  3. Estadística  │
│ (por jugador)    │        │ (equipo/partido) │
└──────────────────┘        └──────────────────┘
```

### 1. Jugadores

Datos personales y deportivos de cada jugador. Fuente inicial: exportación de **BD.UAR** (planilla "Jugadores"), importada periódicamente.

Diseño detallado (colecciones, permisos, login e importación): [`diseno-jugadores.md`](diseno-jugadores.md).

| Grupo | Campos (BD.UAR) | Notas |
| ----- | --------------- | ----- |
| Identidad | Documento, Apellido, Nombre, Fecha de nacimiento, Sexo | DNI sensible: acceso restringido |
| Rugby | Unión, Club, Jugador/Referee, Categoría, Puesto, Último fichaje | Puesto: normalizar ("12 - Centro" vs. "Primera linea") |
| Contacto | Email, Celular, Teléfono de emergencia | Teléfono de emergencia vacío en la exportación actual: completar |
| Salud | Obra social | Dato sensible |
| Físico inicial | Peso, Estatura | Normalizar decimales (`85,3` / `1.88`); la evolución va a Rendimiento |

A agregar (no está en BD.UAR): contacto de emergencia, padre/madre/tutor solo para menores, consentimiento, foto, división y equipo por temporada.

Estructura: Temporada → División del club (Plantel, M22, M19, M17, M16, M15) → Equipo (configurable por división). La categoría UAR es solo referencia.

La exportación actual trae Mayores y M18–M22, que cubre el alcance definido.

### 2. Rendimiento

Información individual de cada jugador para seguir su desarrollo. **El mapa completo se define más adelante**; se arranca con:

| Módulo | Qué registra | KPIs | Carga | Estado |
| ------ | ------------ | ---- | ----- | ------ |
| Presentismo | Sesiones de entrenamiento y asistencia | % asistencia por jugador / división / mes | Staff toma lista; jugador por QR (M17 en adelante), valida staff | En desarrollo |
| Lesiones | Tipo, zona, gravedad, contexto, fecha de alta | Cantidad y tipo; días de baja; lesiones por división | Jugador avisa; staff / médico registra y valida | En desarrollo |
| Datos corporales | Peso, estatura y otras mediciones periódicas | Evolución por jugador; promedios por división | Jugador (push periódico) | Idea |
| Nutrición | Objetivos (kcal, macros, minerales, agua), antropometría (peso, masa adiposa y muscular), agua y peso del jugador | Masa adiposa en rango; agua del día vs. ideal; kcal indicadas | Nutricionista; jugador (agua y peso en casa) | En desarrollo (parte 1) |
| Planes de entrenamiento | Rutinas asignadas y cumplimiento | % de cumplimiento | Staff asigna, jugador registra | Idea |
| Destrezas | Tests y mediciones de habilidades (a definir) | Evolución por test | Staff | Idea |
| Tests físicos | Bronco, press plano, sentadilla, peso muerto y dominadas 1RM (Yo-Yo, sprints y CMJ ocultos) | % con test al día; promedio por división; debajo del estándar; % en verde / amarillo / rojo | Preparador físico | En desarrollo |

Datos de salud (lesiones, corporales, nutrición): solo staff y coordinación, además del propio jugador.

### 3. Estadística

Rendimiento colectivo por equipo y partido.

| Módulo | Qué registra | KPIs | Carga | Estado |
| ------ | ------------ | ---- | ----- | ------ |
| Partidos | Fecha, rival, equipo, resultado, planilla (tries, conversiones, penales, drops, tarjetas) | G-E-P por equipo; partidos, tries y puntos por jugador | Staff | En curso |
| Estadística de juego | Rucks, scrums y lines ganados/perdidos, etc. | % de obtención por equipo y partido | Staff / analista | Idea |
| Análisis de video | Link al video (YouTube no listado, Drive u otra plataforma) + etiquetas/clips | A definir | Analista | Idea (la Videoteca de ejercicios ya está, en Entrenamientos) |
| GPS (Catapult) | Resumen por jugador y sesión: distancia, sprints, carga | Carga por jugador y semana | Importación de **CSV** exportado de Catapult | Idea |

- **Video:** no se almacena en Firebase; solo links y metadatos.
- **Catapult:** se empieza importando CSV. Los archivos crudos no se guardan (Spark no incluye almacenamiento de archivos); solo el resumen. La API de Catapult se evaluará más adelante.

## Inicio (tablero de KPIs)

Al ingresar, cada uno ve el resumen de lo que su perfil tiene habilitado: admin y coordinación, todas las divisiones; staff, solo las suyas; jugador, el acceso a dar el presente.

- **Asistencia del mes** (total y por división, vs. el mes anterior; objetivo 80%), desde `presentismoTotales`.
- **Jugadores en riesgo:** menos del 60% en las últimas 4 semanas (mínimo 2 sesiones).
- **Listas pendientes:** entrenamientos programados de la última semana sin lista.
- **Presentes por QR** (últimos 7 días) y **estado del plantel** (última encuesta y zonas más repetidas).
- **Lesiones** (staff, coordinación, admin y médico / kine): lesionados activos y avisos sin revisar; lesiones de la temporada por gravedad y contexto, días de baja promedio (de las dadas de alta) y zonas más frecuentes; lista de quiénes están lesionados. Al tocar cada número (activos, avisos, total, gravedad, contexto o zona) se abre el detalle con quiénes son. Se calcula en el navegador con las lesiones de la temporada y las abiertas (`resumenLesiones` en `src/lib/lesiones.ts`): son pocas, así que no se precalculan totales.
- **Detalle ("Ver quiénes"):** al tocar asistencia del mes (o una división), jugadores en riesgo, presentes por QR o la encuesta, se abre un panel con los jugadores detrás del número; cada uno abre su ficha (`/plantel/?jugador=ID`). Los nombres se leen una sola vez, al abrir el primer detalle.
- Constantes en `src/lib/kpis.ts`. Al sumar módulos (lesiones, tests, composición, partidos, GPS) se agregan sus tarjetas.

## Orden de implementación

Hecho: Silo Jugadores (temporadas, divisiones, equipos, jugadores, usuarios y roles, importación de BD.UAR), presentismo, lesiones y tests físicos, con sus tarjetas en el Inicio.

Próximos (cada paso se apoya en el anterior):

1. **Partidos + calendario:** fixture, resultados y planilla del partido (titulares, suplentes, tries, conversiones, penales, tarjetas). Base de Estadísticas y Día de partido.
2. **Disponibilidad y aptitud** (área médica): estado del jugador a partir de Lesiones + apto para entrenar / competir; se usa en la convocatoria.
3. **Día de partido:** convocados, formación, cambios y minuto a minuto en vivo (Firestore en tiempo real, sin servidor).
4. **Perfil mensual:** peso y altura con KPI "% medidos en el mes".
5. **Nutrición** (issue #17, con Diego y el nutricionista).
6. **Gimnasio:** rutinas y registro de pesos (después de la autorización para los jugadores).
7. Resto: estadística de juego, video, GPS, destrezas.

## Plantilla para un nuevo módulo

```md
### <Nombre del módulo>

- **Objetivo:** qué decisión ayuda a tomar
- **KPIs:** qué se mide y cómo se calcula
- **Carga de datos:** quién y con qué frecuencia
- **Consulta:** quién lo ve y en qué formato (tabla, gráfico, reporte)
- **Datos necesarios:** entidades y campos
- **Estado:** idea / en definición / en desarrollo / en producción
```

## Presentismo (definiciones)

- **Etapa 1 (actual):** el staff toma lista. Horarios de entrenamiento por división (día, hora y lugar: Núñez, 202 o VDM) en `/calendario/` (panel "Horarios y temporada"), editables por admin y coordinación.
- **Estados:** Presente · Ausente · Ausente justificado. La justificada es solo informativa y **cuenta como falta**, salvo la **justificada por lesión** (`lesion: true`), que **no cuenta** (ni presente ni falta) en el % ni en jugadores en riesgo.
- **% de asistencia = presentes ÷ sesiones.** Sin tipos de sesión.
- En el **Plantel** se toma una sola lista para todos los equipos.
- **Datos:** `sesiones/{division}_{fecha}_{hora}` (asistencia de la sesión), `presentismoTotales/{temporada}_{division}` (totales por jugador y mes de toda la división, para los KPIs) y `presentismoJugador/{temporada}_{jugadorId}` (copia por jugador: cada uno ve solo su %; el staff lo ve en la ficha). Las dos últimas se actualizan al guardar la lista.
- **Etapa 2 · QR:** un solo QR en el vestuario (`/presentismo/cartel/`) que lleva a `/presentismo/qr/`. El jugador habilitado entra con Google y da su presente desde 1 h antes hasta 2 h después del inicio. En **cada presente** responde la mini encuesta: martes "¿Cómo terminaste el partido?", jueves "¿Cómo llegás al sábado?" y el resto de los días "¿Cómo estás hoy?", con 😀 Estoy bien · 😐 Tocado · 😣 No estoy (+ zona del cuerpo).
  - Divisiones con QR: configurable en `/admin/divisiones/` (por defecto Plantel, M22, M19 y M17).
  - Se guarda en `sesiones/{id}/checkins/{jugadorId}`. Al abrir la lista, el staff ve esos jugadores ya marcados como presentes (con la respuesta de la encuesta) y los valida; recién ahí cuentan para los KPIs.
  - No se envía ninguna comunicación (regla de oro).

## Lesiones (definiciones)

- **Objetivo:** saber quién está lesionado, cuánto tiempo pierde y dónde se repiten las lesiones, para ajustar cargas y prevención.
- **Quién carga:** el staff de la división, el **médico / kine** (todas las divisiones), coordinación y admin. El **jugador avisa** una lesión propia en cualquier momento desde "Mis lesiones" (no depende del QR); queda **Avisada** y no cuenta hasta que el staff o el médico la revisa (la pasa a Activa o De alta) o la descarta.
- **Campos:** fecha, contexto (partido / entrenamiento / fuera del rugby), zona (las de la encuesta) y lado, tipo (muscular, ligamentaria / articular, ósea, contusión, conmoción, otra), estado (avisada · activa · de alta), fecha de alta, comentario (lo ve el jugador).
- **Gravedad** por días de baja: leve 1–7, moderada 8–28, grave más de 28. Los días se guardan al dar el alta; si sigue activa, se cuentan hasta hoy.
- **Tiempo estimado de baja** (`diasEstimados`, opcional, 1–365 días): lo carga el staff / médico (chips de 1 a 8 semanas o días). Muestra "13 de 21 días · vuelve aprox. dd/mm" y avisa en ámbar si sigue activa y ya pasó lo estimado. Mientras está activa, la gravedad usa el mayor entre lo estimado y lo que lleva; al dar el alta, lo real. El jugador ve su fecha estimada de vuelta.
- **Notas médicas** en `lesiones/{id}/privado/notas`: el jugador nunca las ve (las reglas no ocultan campos, por eso van aparte).
- **Datos:** `lesiones/{id}` (con `jugadorId` y `divisionId` de la lesión). Próximo: `lesionesTotales/{temporada}_{division}` para las tarjetas del Inicio.
- **Integración con presentismo:** en la lista, 🩹 junto a quien tiene una lesión activa o avisada (abre la lesión); al marcarle **J** queda "Justificado · lesión" (no cuenta para el %; se puede destildar). Si respondió 😐 / 😣 en la encuesta, link **"Registrar lesión"** con la zona y el contexto (martes = partido) ya completados.
- **KPIs:** lesionados activos, días de baja (total y promedio), zonas y tipos más frecuentes. Lesiones cada 1000 h: cuando exista Partidos.
- No se envía ninguna comunicación (regla de oro).

## Tests físicos (definiciones)

- **Objetivo:** medir la capacidad física, ver la evolución y detectar a quienes están debajo del estándar de su división.
- **Carga:** el **preparador físico** (rol propio, todas las divisiones), además de coordinación y admin, por **jornada** (división + fecha + test) en una planilla con todos los jugadores. El staff de la división consulta. El jugador ve **sus propios resultados** (solo lectura) en "Mis tests".
- **Catálogo** (`src/lib/tests.ts`): Bronco (m:ss, menor es mejor), Yo-Yo IR1 (m), Sprint 10 y 40 m (s, menor es mejor), Salto CMJ (cm), Sentadilla y Press de banca 1RM (kg).
- **Estándares:** los define el preparador físico por división y test y, si quiere, por grupo de puesto (Pilares, Hooker, 2ª línea, 3ª línea, Medio scrum, Apertura, Centros, Back 3; en `testsEstandares/{division}.porPuesto`). Cada jugador se compara con el de su puesto; si no hay, o si no tiene número de puesto, con el de la división (`estandarDe` en `src/lib/tests.ts`). Se aplica en `/tests/`, el Inicio, la ficha y Mis tests.
- **Filtro por puesto** (`/tests/`): burbujas debajo de las del test (Todos · Forwards · Backs · Pilares · Hooker · 2ª línea · 3ª línea · Medio scrum · Apertura · Centros · Back 3; `GRUPOS_PUESTO` en `src/lib/tests.ts`). Filtran la tabla y recalculan al día, promedio y debajo del estándar; la planilla de carga sigue con todos. "Primera línea" sin número entra en Pilares, Hooker y Forwards; sin puesto, solo en Todos. Con un grupo por línea elegido, la tarjeta Estándar muestra y edita el de ese puesto.
- **Datos:** `testsFisicos/{division}_{fecha}_{test}` (resultados de la jornada), `testsJugador/{jugadorId}` (`resultados.{test}.{fecha}`, historial completo; se escribe en la misma operación que la jornada) y `testsEstandares/{division}`.
- **Tests que se miden** (12/2026): Bronco, press plano, sentadilla, peso muerto y dominadas (peso total: corporal + lastre), los del Excel de parámetros del PF. Yo-Yo, sprints y CMJ quedan ocultos (`oculto` en `TESTS`; los datos cargados se conservan).
- **Semáforo por perfil** (`src/lib/semaforoTests.ts`): en la tabla de `/tests/`, verde (Muy bueno), amarillo (Regular) o rojo (Pobre) según la división (Plantel y M22 con los de Plantel superior; M19; M17, sin peso muerto; el resto sin semáforo) y el grupo de puesto (Primeras y Segundas 1–5; Terceras y Centros 6–8, 12–13; Medios y Wingers 9–11, 14–15). El valor justo en un límite es Regular. La fuerza se mide en veces el peso corporal, con el peso más cercano a la fecha del test (Nutrición o mediciones de BD.UAR); sin peso o sin puesto, sin semáforo. Parámetros fijos en el código; si el PF los quiere editar, pasan a Firestore.
- **Estándar por perfil** (validado 12/2026): donde hay parámetros, el estándar de cada jugador es el límite de Muy bueno de su grupo (cumple = verde; el límite justo no cumple). En fuerza, el límite × su peso (sin peso, se muestra en X PC sin evaluar). Se aplica en `/tests/` (tabla, tarjeta Estándar por perfil y Debajo del estándar), la ficha y Mis tests. En el Inicio, solo el Bronco (la fuerza necesitaría el peso de cada jugador). El estándar manual queda para las divisiones sin parámetros (M16 para abajo).
- **KPIs:** % de jugadores con el test al día (últimos 3 meses), promedio de la división, cantidad debajo del estándar, evolución contra el test anterior, y cuántos en verde / amarillo / rojo (de los tests al día).
- **Inicio** (staff, coordinación, admin y preparador físico): chips para elegir el test (Bronco por defecto); % con el test al día, cuántos debajo del estándar y una fila por división (Plantel incluye M22) con % al día, promedio y debajo. Al tocar cada número, quiénes faltan o quiénes están debajo (abre la ficha). Se calcula en el navegador con los jugadores activos, `testsJugador` y `testsEstandares` (`resumenTestInicio` en `src/lib/tests.ts`).

## Partidos (definiciones)

- **Objetivo:** fixture y resultados por equipo, y estadísticas de cada jugador en la temporada.
- **Carga:** staff de la división, coordinación y admin (`/partidos/`). Los jugadores no ven nada por ahora.
- **Partido:** fecha, hora, equipo (si la división tiene equipos; si no, la división), rival, local / visitante, lugar y torneo (opcionales), estado (programado · jugado · suspendido) y resultado (puntos a favor / en contra).
- **Planilla:** camisetas 1–15 titulares y 16–23 suplentes (con "entró"). Por jugador: tries (5), conversiones (2), penales (3), drops (3), amarillas y roja. Si la planilla no suma el resultado, se avisa (no bloquea).
- **Datos:** `partidos/{id}` con `planilla.{jugadorId}`. Pocos documentos por temporada: los resúmenes se calculan en el navegador.
- **KPIs:** G-E-P, puntos a favor / en contra, racha y próximo partido por equipo (Inicio); en la ficha, partidos (titular / suplente), tries, puntos y tarjetas de la temporada.
- **Calendario:** ver "Calendario (definiciones)".

## Calendario (definiciones)

- **Objetivo:** un calendario por división con entrenamientos, partidos y días libres, para planificar y para que los KPIs de presentismo no cuenten días sin actividad.
- **Pantalla `/calendario/`:** vista mensual (lista por día en celular). Entrenamientos según los horarios de la división, partidos de la división y días libres. La ven el staff, coordinación y admin; los jugadores no.
- **Días libres:** `divisiones/{id}.diasLibres = { "AAAA-MM-DD": motivo }`. Los marca el staff en sus divisiones; coordinación y admin en cualquiera, y pueden aplicarlos a varias divisiones a la vez (se guarda en cada una).
- **Efecto:** un día libre no tiene entrenamientos: no cuenta como lista pendiente, presentismo muestra "Día libre" y el QR no acepta presentes (también en las reglas).
- **Más adelante:** entrenamientos extra o cambios de horario puntuales.

## Disponibilidad y aptitud (definiciones)

- **Objetivo:** saber cada día quién puede entrenar y competir, y que nadie juegue con el apto médico vencido.
- **Estado del jugador** (`src/lib/disponibilidad.ts`), calculado a partir de sus lesiones abiertas y del apto médico. Prioridad: 🔴 lesionado (lesión activa en etapa *baja*) > 🟡 en recuperación (etapa *recuperación*: entrena diferenciado, no compite) > ⛔ no apto (apto vencido) > 🟠 tocado (etapa *apto para jugar*: juega y entrena con condiciones, no está al 100%) > 🟢 a revisar (aviso sin revisar; verde como disponible, se distingue por el texto) > 🟢 disponible.
- **Etapa:** campo `etapa` de la lesión (*baja* por defecto, *recuperación* o *apto para jugar*). La cambian médico / kine y staff al editar la lesión. Con el alta vuelve a disponible.
- **Jugador tocado (12/2026):** lesiones crónicas o leves (ej.: esguince grado 1) con las que el jugador juega con vendaje o cuidado especial. Etapa *apto para jugar* + campo opcional `condicion` (≤ 120 caracteres, lo ve el jugador; no es nota médica). Cuenta para competir y entrenar: al armar la convocatoria / formación no se lo trata como no apto, pero se marca 🟠 (con la condición para quien ve lesiones). En el resumen `disponibilidad/{división}` queda `tocado`. El resumen guarda además `detalle` = lo básico de la lesión que define el estado (tipo + zona + lado, ≤ 80), para que el PF lo vea sin leer lesiones (ampliación 12/2026); los resúmenes viejos sin `detalle` se completan solos al sincronizar. La lesión sigue abierta (cuenta en las estadísticas) hasta el alta.
- **Apto médico anual:** `jugadores/{id}.aptoHasta` (vencimiento). Lo cargan médico / kine, coordinación y admin desde la ficha. Vence pronto: 30 días. Sin cargar no bloquea (se muestra para completarlo).
- **Dónde se ve:** ficha (estado y apto), lista de jugadores (semáforo y filtro), Inicio (% disponible, por estado, aptos por vencer y sin cargar, con detalle) y planilla de partidos por jugar (aviso de quién no puede competir). El jugador no ve nada nuevo.
- **KPIs:** % del plantel disponible, cantidad por estado, aptos vencidos o por vencer.

## Día de partido (definiciones)

- **Objetivo:** armar la convocatoria y cargar el partido en vivo en R-360, para todas las divisiones. Reemplaza de a poco a la Ficha de Partido (Supabase, juveniles), de la que se toman las reglas que ya funcionan: modelo de eventos, minutos jugados y bonus URBA.
- **PR A · Convocatoria y formación** (`/partidos/vivo/?id=…`, pensada para celular): cancha con las camisetas 1–15 y banco 16–23. Al tocar una camiseta se elige el jugador (primero los 🟢, después los del puesto). Lo que se arma es la planilla del partido. Se guarda campo por campo y en tiempo real: varias personas pueden editar a la vez. Avisa quién no puede competir.
- **PR B · En vivo** (pestaña "En vivo" del Día de partido): reloj por tiempos (duración elegible 30/35/40'; por defecto 40' Plantel y M22, 35' juveniles), botones grandes de eventos propios (try, conversión, penal, drop, amarilla, roja, cambio, lesión) y del rival (try, conversión, penal, drop). Los eventos van en `partidos/{id}/eventos` y se ven en tiempo real (varias personas cargando a la vez); se pueden borrar. Amarillas con su vuelta (10'). La lesión abre "Registrar lesión" con contexto partido. **Cerrar partido** completa resultado, planilla (tries, puntos, tarjetas, quién entró), **minutos jugados** por jugador y **bonus URBA** (ofensivo: 3 tries o más que el rival; defensivo: perder por 7 o menos — a validar). KPI: minutos jugados por jugador en la temporada (se ven en la ficha y en la planilla del partido).
- **Formación precargada:** un partido por jugar sin planilla trae la última formación del mismo equipo (solo camisetas 1–23, titulares y suplentes; sin los que ya no están activos en la división). Se guarda al abrir el Día de partido (o al guardar el formulario) y registra de qué partido vino (`formacionDe`); **Vaciar** la deja vacía y no se vuelve a precargar (`formacionDe: null`). El botón **"Repetir formación anterior"** la copia a mano en cualquier momento (pide confirmación si ya hay jugadores; si no hay un partido anterior de ese equipo con formación, avisa).
- Los jugadores no ven nada; la convocatoria se comunica en persona (regla de oro).
- **PR C · Convocatoria y confirmación de las familias** (autorizado 12/2026, pensado para rugby infantil): los **partidos** son uno por equipo (para seguirlos en vivo); la **convocatoria** es por **división y día**: toda la camada citada a la misma hora, con **un solo link** (`/confirmar/?t=…`) que el staff pasa **a mano** (la app no envía nada). Se gestiona en Partidos → solapa **Convocatorias** (una tarjeta por día con partidos) (es el único lugar: el partido y el Día de partido tienen un acceso "Convocatoria →" que lleva ahí; 12/2026). Tiene **citación editable** (hora, lugar, Google Maps; arranca con el primer partido del día) y muestra los partidos del día (equipo, rival con escudo, hora). Los padres entran sin login, eligen a su hijo (nombre y apellido completos, alias al azar: nunca el DNI) y responden Sí / No / En duda (motivo opcional) hasta **24 h antes de la citación**. El link se actualiza solo si cambian los partidos del día o la lista; el staff lo puede cerrar y cargar o corregir respuestas.
- **Clubes rivales:** el rival se elige de la lista de clubes afiliados a la URBA (`src/lib/clubes.ts`, 90 clubes tomados de urba.org.ar/clubes en 12/2026) con su escudo (`public/clubes/<id>.webp`); si no está, se escribe a mano ("otro rival"). Se guarda `rivalId` y el nombre; los partidos viejos se asocian solos si el nombre coincide. El escudo se ve en la lista, el panel, el Día de partido y el link de familias. Los escudos son de cada club: solo identifican al rival.
- **Formulario del partido:** cada partido es de un equipo (sin opción "Todos"). Al crear, sin Torneo ni Estado (nace "Programado"; al editar se ven para cargar el resultado). Ubicación opcional con link de Google Maps (`mapa`): botón "Cómo llegar 📍" en el panel del partido y en el link de familias.
- **PR E · Resultados en vivo para las familias** (pedido 12/2026; requiere el ok de los admins porque amplía lo que se ve sin login): **un link secreto por división y día** (`/resultados/?t=…`) con todos los partidos del día, que el staff genera con el botón **"Link resultados"** (panel del partido o pestaña "En vivo") y pasa **a mano** (la app no envía nada). Sin login se ve el marcador, el reloj, el estado (por jugar, en vivo, entretiempo, final, suspendido) y las anotaciones minuto a minuto, **sin nombres de jugadores** (ni planilla, tarjetas, cambios o lesiones). Es una copia reducida en `resultados/{token}` que publica el partido en vivo en cada cambio y que se actualiza al guardar o borrar un partido del día. "Cambiar link" borra el anterior y genera otro.
- **PR D · Quién vino y KPIs** (solo infantiles, M14 a M6): desde el día de la convocatoria, la convocatoria muestra la columna **"¿Vino?"**. Vienen tildados los que dijeron Sí; el staff destilda al que faltó y tilda al que vino sin confirmar (`confirmaciones/{token}/privado/asistencia`, por jugadorId, solo staff). **Cerrar asistencia** guarda los totales de la convocatoria en `confirmacionesMes/{division}_{AAAA-MM}` (`convocatorias`) (total, Sí, No, En duda, sin respuesta, vinieron, bajas, vinieron sin confirmar; sin nombres). **KPIs** en Partidos → Convocatorias de la división (este mes y temporada): **% confirmados** (Sí / total), **% respuesta** (respondieron / total) y **bajas de último momento** (dijeron Sí y no vinieron; cantidad y % de los Sí).

## Gimnasio (definiciones)

- **Objetivo:** planificar el gimnasio por división y seguir las cargas de cada jugador, para que la fuerza acompañe a los tests y a la disponibilidad.
- **Quién carga:** el **preparador físico** (todas las divisiones), coordinación y admin. El staff de la división consulta. El jugador ve sus rutinas en "Mi gimnasio", avisa las sesiones y, opcional, registra sus pesos serie por serie (autorizado 12/2026).
- **PR A · Ejercicios y rutinas** (`/gimnasio/`): catálogo fijo de ejercicios (en el código) más los que suma el PF (`gimnasioEjercicios`, se crean y se borran). Rutinas por división (`gimnasioRutinas`): nombre, para quién (todos / forwards / backs), días (opcional) y hasta 20 ejercicios con series × repeticiones (o un rango, 8-10; o segundos, 15″; opcional "por lado") y carga en kg, en % del 1RM o sin carga. **Bloques y superseries** (12/2026, ideas de Spectrum Coach): los ejercicios se agrupan en bloques con nombre (Entrada en calor, Fuerza, Accesorios…) y se pueden unir en superserie con el anterior; se muestran con etiquetas A, B1, B2… Las rutinas se pueden **duplicar**. Con segundos no se calcula tonelaje. El % solo se usa en ejercicios con test de 1RM (Sentadilla, Press de banca o los propios asociados a ellos) y se convierte en kg con el último test del jugador, redondeado a 2,5 kg ("Calcular los kg para…"). **Video y nota técnica** (12/2026, idea tomada de Spectrum Coach): el PF agrega a cualquier ejercicio (fijo o propio) un link de YouTube o Google Drive y una nota corta (`gimnasioDetalles/{ejercicioId}`); en la rutina, el nombre del ejercicio abre el video embebido y la nota (PF, staff y el jugador en "Mi gimnasio"). **Videoteca de gimnasio** (12/2026): solapa "Ejercicios" en Mi gimnasio, con todo el catálogo, buscador y filtro por grupo muscular. El PF ve cuántos ejercicios tienen video y cuáles faltan (primero los que se usan en rutinas), con un acceso a la búsqueda de YouTube; él elige y valida cada video.
- **Plan en varias semanas** (12/2026, idea de Spectrum Coach): una rutina de división puede tener un plan de 2 a 8 semanas desde un lunes (`semanas`, `inicio`). Cada ejercicio lleva series, reps y carga (en su unidad: kg o %) de cada semana (`prog`; la semana 1 es la de la línea; el rango de reps queda en las semanas que no cambian las reps). La tarjeta del PF muestra "Plan de N semanas desde el … · semana X" y la progresión por ejercicio (4×8 70% → 4×6 75% → …). El jugador (Mi gimnasio y Empezar) y la planilla de la sesión ven solo lo de la semana que corresponde (antes del inicio, la 1; terminado, la última). Las rutinas individuales no tienen plan. Sin cambios de permisos.
- **Pasadas / acondicionamiento y pausa** (12/2026, pedido para la post temporada de M15): ejercicio fijo **Pasadas** con series × tiempo (`seg`, hasta 10′) o × **metros** (`m`, hasta 5000), al **% de intensidad** (`int`, 30–100; no es del 1RM) y **pausa** entre series en segundos (`pausa`, 5–600) o "el doble de la pasada" (`pausaDoble`). La pausa sirve para cualquier línea. La progresión semanal (`prog`) cambia series y la intensidad por semana. Se ve como "5 × 2′30″ · al 60% · pausa 1′". En Entrenar el jugador tilda cada pasada (sin kg ni RIR) y el cronómetro usa la pausa de la línea. Sin kg no suma tonelaje ni máximos ni ranking. Sin cambios de permisos ni de reglas (la forma de las líneas se valida en la app).
- **Ranking** (12/2026, idea de Spectrum Coach; autorizado por los admins: solo nombre, puesto y valores): por ejercicio, el mejor **1RM estimado** (Epley, de 1 a 10 reps) de la temporada de cada jugador, con kg × reps. Dos KPIs: la **camada** (división) y los **pares por línea** (primera 1-3, segunda 4-5, tercera 6-8, medios 9-10, centros 12-13, back tres 11-14-15; sin puesto, solo en la camada). `gimnasioRanking/{jugadorId}` = { divisionId, temporada, nombre, puesto, ejercicios: { id: { rm, kg, reps, fecha } } }: lo escribe el jugador al avisar con series y el PF al guardar una sesión (queda la mejor marca); las reglas exigen nombre y puesto de la ficha. "Recalcular ranking" (PF, Capitanía, admin) lo rearma desde las sesiones y los avisos de la temporada. Lo ven los jugadores de la división ("Mi gimnasio": "Sos 2° de 32 · 1° de 9 en tu línea") y quienes ven el gimnasio.
- **PR B · Registro de sesiones** (`/gimnasio/sesion/`): una sesión = división + fecha (hoy o anterior) + rutina (`gimnasioSesiones/{division}_{fecha}_{rutina}`). Lista de jugadores de la división filtrada por la rutina (forwards / backs; sin puesto, siempre). Por jugador se abre su planilla completada con lo planificado (el % ya pasado a kg con su 1RM): series × repeticiones × kg y **RPE de la sesión** (1–10). Duración de la sesión en minutos (una vez). Se guarda jugador por jugador y en tiempo real (varias personas a la vez). Carga = Σ series × reps × kg; **carga interna = RPE × duración**. Resumen: registrados, RPE promedio, carga interna y carga total. El staff consulta (solo lectura).
- **Wellness** (12/2026, idea de Spectrum Coach): al avisar una sesión, el jugador puede responder sueño, energía y estrés (1 a 5, siempre 5 = bien; campos `sueno`, `energia`, `estres` del aviso). En la ficha: promedio de los últimos 14 días, en ámbar si es 2,5 o menos.
- **Registro serie por serie y Mis máximos** (12/2026, idea de Spectrum Coach; autorizado por los admins): en "Mi gimnasio", **Empezar** abre la rutina por bloques con cada serie precargada con el plan (el % ya en kg con su 1RM) y el % del 1RM de cada serie. El jugador ajusta reps y kg con un teclado numérico grande ("Plan: X", "Autollenar las series siguientes"), marca RIR (opcional) y tilda la serie; al tildar arranca el descanso (60, 90 o 120″). **Guardado automático** (12/2026): cada serie que tilda (o destilda) se guarda sola en la plataforma al segundo y medio, sin tener que avisar; si destilda todas, el aviso se borra. Cuenta para el objetivo, la adherencia y el ranking aunque no toque Terminar. **Terminar** muestra "✓ Sesión guardada" y le ofrece, opcional, sumar RPE, minutos y wellness. "✓ La hice" (aviso sin series) se mantiene. Las series tildadas se guardan en el aviso (`ejercicios`: hasta 20 ejercicios con hasta 10 series, `{ reps, kg, rir }`; las reglas controlan la lista y la app cada serie). Cuenta directo: suma al objetivo, a la carga interna y al **tonelaje** (Inicio y ficha), y la ficha muestra esos pesos en el mejor peso por ejercicio. **Mis máximos:** mejor serie por ejercicio (kg × reps y fecha), 1RM estimado, diferencia contra la sesión anterior e historial (últimas 6).
- **PR C · KPIs:** objetivo de sesiones por semana por división (lo define el PF en `/gimnasio/`, `gimnasioConfig/{division}`, 2 por defecto). Al guardar un registro o la duración se recalculan los totales de la semana (lunes a domingo) en `gimnasioSemanas/{division}_{lunes}` (sesiones, carga y carga interna por jugador; las sesiones guardan `semana` = lunes). **Inicio** (staff, coordinación, admin y PF): semana pasada (por defecto) o en curso; % que cumple el objetivo (con quiénes no), carga interna promedio por jugador que entrenó y variación contra la semana anterior (▲ 30 % o más en ámbar: pico de carga), y una fila por división (Plantel incluye M22). **Ficha:** sesiones y carga interna de las últimas 4 semanas, mejor peso por ejercicio de los últimos 3 meses y 1RM estimado (Epley, hasta 10 repeticiones) contra el último test. **Adherencia** (12/2026, idea de Spectrum Coach): sesiones de las últimas 4 semanas completas, con tope en el objetivo de cada semana, ÷ objetivo × 4; en la ficha (sesiones del PF + avisos) y en "Mi gimnasio" (con sus avisos).

## Entrenamientos (definiciones)

- **Objetivo:** planificar los entrenamientos de campo por división y compartir ejercicios (con video) entre el cuerpo técnico.
- **Biblioteca de ejercicios** (`entrenamientoEjercicios`, común a todo el club): nombre, categoría, objetivo, descripción, duración sugerida, jugadores y link de video (YouTube o Google Drive, se abre en otra pestaña).
- **Categorías:** Entrada en calor · Técnica individual · Contacto / Defensa · Ataque / Sistemas · Formaciones fijas · Juego condicionado · Acondicionamiento · Vuelta a la calma.
- **Videoteca** (`/videoteca/`, 12/2026): los ejercicios de la biblioteca que tienen video, en grilla con miniatura (YouTube) y filtros por categoría; el video se reproduce dentro de la app (YouTube embebido sin cookies o vista previa de Drive). Los videos no se guardan en Firebase: solo el link. Cargan AT, staff, manager, Capitanía y admin (cada uno edita y borra lo suyo; Capitanía y admin, todo); la ve solo el cuerpo técnico. Próximo: clips (minuto + etiqueta).
- **Plan por sesión** (`entrenamientoPlanes/{division}_{fecha}_{HH-MM}`, el mismo id que la sesión de presentismo): por división y fecha (de los horarios del calendario, sin días libres), bloques de ejercicio de la biblioteca o texto libre + categoría + minutos + nota; copiar el plan anterior; el calendario marca qué entrenamientos están planificados y lleva al plan.
- **KPIs** (resumen precalculado `entrenamientoMes/{division}_{AAAA-MM}`, se escribe en la misma transacción que el plan; en Planes y en el Inicio): % de entrenamientos del mes hasta hoy con plan, minutos por categoría y ejercicios más usados.
- **Quién carga:** ejercicios, AT, staff, manager, Capitanía y admin; planes, asistente táctico (AT, solo de sus divisiones), Capitanía y admin. **Quién consulta:** staff y manager (planes de su división). Jugadores: nada por ahora (requiere autorización).

## Perfil mensual (definiciones)

- **Unificado con Nutrición (12/2026):** se quitó la pantalla `/mediciones/` ("Peso y altura"; la ruta lleva a Nutrición) y el KPI `medicionesMes`. Peso y estatura se cargan en los **controles de Nutrición** (`antropometria`, estatura opcional): la nutricionista y admin en el consultorio y el jugador en casa (peso y estatura, ampliación autorizada 12/2026). El KPI de mediciones es el de la nutricionista (`nutricionKpi`).
- **Historial:** las mediciones mensuales viejas (`jugadores/{id}/mediciones/{AAAA-MM}`) y la base de BD.UAR (`bduar-{temporada}`) no se migran; solo las escribe la importación del admin.
- **Ficha y Mis datos:** último peso y estatura, variación y evolución de 12 meses, uniendo el historial con los controles de Nutrición (`conControles` en `src/lib/mediciones.ts`: por mes, el último control pisa al historial). Un cambio de más de 5 % se marca en ámbar.
- **Buscador:** por apellido, nombre o DNI (`coincideJugador`, se reutiliza en las demás pantallas de carga).

### Gimnasio · acceso del jugador (autorizado 12/2026)

- **"Mi gimnasio"** (`/gimnasio/mio/`, menú e Inicio del jugador): las rutinas vigentes de su división que le tocan por puesto (todos / forwards / backs), con los kg calculados con su último test cuando la rutina usa % de 1RM. Solo lectura.
- **"La hice":** el jugador avisa la sesión (fecha hasta 7 días atrás, RPE y minutos opcionales) en `gimnasioAvisos/{jugadorId}_{fecha}_{rutina}`. **Cuenta directo** para el objetivo semanal y la carga interna (sin confirmación del PF: se confía en lo que comparten). Si el PF también lo registró en la sesión de esa rutina y fecha, cuenta una sola vez (`claves` en `gimnasioSemanas`).
- El PF y el staff ven los avisos en la sesión ("Avisaron que la hicieron"), en el Inicio y en la ficha. El jugador no ve los registros de nadie más. No se envía nada (regla de oro).
- **Rutinas individuales** (autorizado 12/2026): desde la ficha, el PF, el médico / kine, el AT de la división, Capitanía y admin le asignan a un jugador una rutina propia (readaptación, trabajo extra) con vencimiento opcional (`gimnasioIndividuales`). La ven el staff / manager de la división y el jugador en Mi gimnasio, que avisa "La hice" igual que con las de su división (cuenta para el objetivo semanal). Se le dice en persona: no se envía nada.

## Nutrición (definiciones)

Preview acordado con Diego (12/2026): https://claude.ai/artifact/A9nmVkcxnkrUwZoJwUQAd8. Amplía el issue #17 (composición corporal).

- **Objetivo:** que la nutricionista cargue lo que indica a cada jugador y que todo el staff vea, de un pantallazo, cómo estaba, cómo venía y cómo está.
- **Resumen** (`/nutricion/`): la vista común de **todos los perfiles** (el jugador ve el suyo; staff y manager de su división, PF, médico / kine, nutricionista, Capitanía y admin eligen un jugador). Peso de hoy (consultorio o casa), masa adiposa contra el rango ideal, kcal indicadas, agua de hoy contra el ideal, próximo control; inicio de temporada / hace ~3 meses / hoy; curva de peso; agua de los últimos 7 días y color de orina; **línea de tiempo por división** (una línea por año, de enero a diciembre, con el color de la división en la que estaba ese año: por ejemplo M19 2025 contra Plantel 2026); macros indicados (g, g/kg y % de las kcal), minerales y agua ideal. No muestra el detalle de las comidas.
- **Navegación:** en el menú, **Nutrición** (reemplaza a "Composición corporal"). Se elige división y jugador, y después los botones Resumen, Ficha clínica y Generador de plan (Pronto), como en Tests físicos.
- **Inicio de la nutricionista** (KPIs, en `nutricionKpi/{año}`, precalculados al guardar cada control y los objetivos): objetivo de mediciones desde el 1/2 (editable: desde, hasta y meta; meta vacía = todos los jugadores activos); jugadores medidos acumulados semana a semana contra un plan lineal hasta la fecha límite; cuántos se pesan en casa (al menos un peso por semana, último mes); peso de medición contra **peso objetivo** (±1 kg, 1 a 3 kg, más de 3 kg; distancia promedio); próximas mediciones (de `proximoControl`); alertas de pesos cargados en casa en los últimos 7 días. Muro de comidas: Pronto.
- **Ficha clínica** (dentro de `/nutricion/`, nutricionista y admin): objetivos en `nutricion/{jugadorId}`: MTB y G.A.F. (kcal objetivo = MTB + G.A.F. o ajustada a mano), hidratos y proteínas en g/kg (las grasas son el resto de las kcal; aviso si quedan por debajo de 0,8 g/kg), minerales en mg/día (hierro, calcio, magnesio, zinc, sodio, potasio), hidratación (ml por kg + extra en días de entrenamiento, que salen de los horarios de la división; indicaciones para el jugador), rango de masa adiposa ideal, peso objetivo, próximo control y objetivos. Controles de consultorio en `jugadores/{id}/antropometria/{AAAA-MM-DD}`: peso (kg), estatura (cm, opcional), masa adiposa y muscular (g), con la **división y la temporada de ese momento** (para la línea de tiempo). Variación contra el control anterior y contra el inicio.
- **Jugador · Mi nutrición → Registrar hoy** (`/nutricion/registro/`, ampliación autorizada 12/2026; una sola entrada en el menú, "Mi nutrición", con las pestañas Resumen | Registrar hoy; el acceso rápido "Agua" lleva directo acá; Mis datos muestra solo el último peso y estatura): agua del día con botones de 250 / 500 / 750 ml, qué tomó (agua, bebida deportiva, bebida casera, mate / infusión, otra) y cuándo (durante el día, antes / durante / después de entrenar), y el color de la orina (escala de 8: 1–3 bien, 4–5 justa, 6–8 deshidratado) en `hidratacion/{jugadorId}_{fecha}` (total precalculado). Peso (y estatura, opcional) en casa en `antropometria/casa-{fecha}`: se suma a la curva diferenciado del consultorio. Los dos, hasta 7 días atrás. No se envía nada (regla de oro).
- **Próximas partes:** plan de comidas (estructura diaria A/B, módulos de porciones, protocolos deportivos), banco de recetas y PDF; muro de fotos de comidas (necesita Cloud Storage, que pide el plan Blaze); kcal consumidas contra las indicadas (depende del registro de comidas); laboratorio y esquema semanal de entrenamiento (definir quién los ve).

## Organigrama (definiciones)

Se muda a la app el artifact "Organigrama R-360" (12/2026).

- **Objetivo:** que todos vean quién encabeza el proyecto, qué áreas participan, sus referentes y el cuerpo técnico de cada división.
- **Consulta:** `/organigrama/`, **público** (cualquiera con el link, sin login). Arranca en modo vista; las divisiones son tarjetas desplegables (con la tarjeta cerrada se ven HC y Manager). Los dependientes de un responsable van corridos con una línea guía azul.
- **Carga:** solo los admins iniciales (Sebastián y Diego), con el botón "Editar": editar, mover (también arrastrando en la computadora), sumar personas, sub-áreas y ramas, y borrar. Con el organigrama vacío se puede importar el anterior (JSON).
- **Datos:** colección `organigrama/{id}`: `tipo` (persona / grupo), `padre` (id de un grupo o "raiz"), `orden`; persona: `n` (nombre), `r` (rol), `jefe`, `principal`; grupo: `t` (título), `division`, `acento`. **Solo nombres y roles: nunca emails ni teléfonos** (las reglas rechazan campos extra).
- **KPIs:** no aplica (es de consulta).
- **Estado:** en desarrollo.
