# Accesos por perfil (tabla para validar)

Qué puede ver y cargar cada perfil en R-360, funcionalidad por funcionalidad. Está armada a partir de las Security Rules (`firestore.rules`, la única barrera real), del menú (`SECCIONES` en `BarraApp.tsx`), de la ficha del jugador y del Inicio. Si algo de esta tabla no es lo que queremos, se cambia en las reglas y en la app (y se actualiza acá).

**Cómo validar:** revisar fila por fila y marcar la columna **OK** con ✅ (está bien) o ❌ (hay que cambiarlo, con una nota abajo). **Validada por los admins el 21/12/2026.**

## Referencias

| Valor | Significa |
| --- | --- |
| **Carga** | Ve, carga y edita |
| **Ve** | Solo consulta |
| **Su div.** | Solo las divisiones que tiene asignadas (staff, manager, AT) |
| **Propio** | Solo lo suyo (jugador) |
| — | No ve nada |

**Perfiles:** **Jugador** (con invitación habilitada por un admin) · **Staff** (entrenador, por división) · **Manager** (por división: como el staff) · **AT** (asistente táctico, por división: consulta; carga planes de entrenamiento) · **Médico** (médico / kinesiólogo, todas las divisiones) · **PF** (preparador físico, todas las divisiones) · **Nutricionista** (todas las divisiones; solo jugadores y Nutrición, ver la sección 3 bis) · **Capitanía** (todas las divisiones) · **Admin**.

Plantel y M22 se muestran juntas como "Plantel" en filtros y tableros; los permisos siguen siendo por división.

**Familias (sin login, autorizado 12/2026):** cualquiera con el link de una convocatoria (división + día; `/confirmar/?t=…`, lo pasa el staff a mano) ve la citación, los partidos del día y la lista de chicos activos de toda la división (nombre y apellido completos) y responde Sí / No / En duda por un chico hasta 24 h antes. No ve el DNI ni ningún otro dato de la app. La pantalla muestra solo la respuesta del chico elegido (con el link, técnicamente se pueden leer las de los demás chicos de ese partido).

**Resultados en vivo (sin login; pedido 12/2026, requiere el ok de los admins):** cualquiera con el link de resultados de una división y un día (`/resultados/?t=…`, lo pasa el staff a mano) ve los partidos de ese día: equipo, rival con escudo, hora, torneo, estado, reloj, marcador y anotaciones minuto a minuto (try, conversión, penal o drop, de CUBA o del rival). **No ve nombres de jugadores**, documentos, planilla, tarjetas, cambios ni lesiones, ni ningún otro dato de la app. El link se puede cambiar (el anterior deja de funcionar).

## 1. General

| Funcionalidad | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Entrar con Google | Sí, con invitación habilitada | Sí, autorizado por un admin | Sí, autorizado (por división) | Sí, autorizado (por división) | Sí, autorizado | Sí, autorizado | Sí, autorizado | Sí (lista fija: Sebastián y Diego) |  |
| Inicio: tablero de KPIs | Propio: próximas actividades (entrenamientos de su división, partidos de su equipo y sus citas, 14 días), gimnasio de la semana, último test, agua de hoy y lesiones; no muestra su asistencia (oculta 12/2026) | Su div.: asistencia, disponibilidad, lesiones, partidos, tests, gimnasio | Su div.: asistencia, disponibilidad, lesiones, partidos, tests, gimnasio | Su div.: asistencia, disponibilidad, lesiones, entrenamientos, partidos, tests, gimnasio | Todas: disponibilidad, lesiones, tests, gimnasio | Todas: agenda (citas de test de los próximos 14 días y rutinas de la semana), alertas (sin tests en la temporada, gimnasio 2 semanas sin cumplir, rutinas individuales que vencen esta semana), disponibilidad, tests, gimnasio (12/2026) | Todas: todo el tablero | Todas: todo el tablero |  |
| Calendario (entrenamientos, días libres, receso) | — | Su div.: ve y marca días libres | Su div.: ve y marca días libres | Su div.: ve | — | — | Carga horarios, días libres e inicio/fin de temporada | Carga | Único lugar donde se cargan los horarios y el inicio/fin de temporada (12/2026) |
| Inicio del AT: agenda de 14 días (entrenamientos de sus divisiones con plan ✅ o sin plan, partidos y sus citas de video) | — | — | — | Su div. | — | — | — | — |  |
| Organigrama R-360 (`/organigrama/`, público: cualquiera con el link lo ve sin login) | Ve | Ve | Ve | Ve | Ve | Ve | Ve | Ve; editan solo los admins iniciales (Sebastián y Diego) |  |

## 2. Jugadores

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Lista de jugadores (buscador por nombre o DNI, filtros) | — | Su div. | Su div. | Su div. | Ve (todas) | Ve (todas) | Ve (todas) | Ve (todas) || ✅ |
| Datos básicos: DNI, edad, fecha de nacimiento, categoría UAR, puesto, referee | Propio: ve (Mis datos) | Su div. | Su div. | Su div. | Ve | Ve | Ve | Carga (importación) || ✅ |
| División y equipo (ej.: M22-B) | Propio (solo reglas; la app no lo muestra) | Su div.: asigna el equipo | Su div.: asigna el equipo | Su div.: ve | Ve | Ve | Asigna el equipo | Carga || ✅ |
| Contacto: email, celular, contacto de emergencia | Propio: ve el email; edita celular y contacto de emergencia (Mis datos; BD.UAR no pisa su celular) | Su div. | Su div. | — | Ve | — | Ve | Carga || ✅ |
| Botón de WhatsApp en la ficha (celular y contacto de emergencia; abre WhatsApp, no envía nada) | — | Su div. | Su div. | — | Ve | — | Ve | Ve || ✅ |
| Obra social | Propio: ve (Mis datos) | Su div. | Su div. | — | Ve | — | Ve | Carga || ✅ |
| Apto médico (vencimiento) | — | Su div.: ve | Su div.: ve | Su div.: ve (ficha, con la disponibilidad) | Carga | Ve (ficha, con la disponibilidad) | Carga | Carga || ✅ |
| Disponibilidad (🟢 disponible o a revisar / 🟠 tocado / 🟡 / 🔴 / ⛔) | — | Su div. | Su div. | Su div. | Ve (todas) | Ve (todas, desde el resumen `disponibilidad/{división}`, sin ver lesiones: el estado y lo básico de la lesión —tipo + zona + lado—, sin comentario, condición, fechas ni notas) | Ve | Ve || ✅ Sumado 12/2026: 🟠 tocado (no 100%) y, para el PF, lo básico de la lesión |
| Lesión "apto para jugar" (tocado) y su condición (ej.: "con vendaje funcional") | Propio: ve la etapa y la condición (no es nota médica) | Su div.: carga | Su div.: carga | Su div.: ve | Carga | — (ve "Tocado" y lo básico de la lesión en la disponibilidad; no la condición) | Carga | Carga | ✅ Nuevo 12/2026: los mismos que gestionan lesiones; sin permisos nuevos |
| Historial: divisiones por temporada, último fichaje UAR | Propio: divisiones por temporada (solo reglas; la app no lo muestra) | Su div. | Su div. | Su div. (sin fichaje UAR) | Ve | — | Ve | Ve || ✅ |
| Cuenta en la app (vinculada o no) | — | Su div. | Su div. | Su div. | Ve | — | Ve | Ve || ✅ |
| Foto de perfil (selfie o imagen, en Mis datos y en Mi cuenta) | Propio: sube, cambia y borra | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Ve | Ve | Ve || ✅ |
| Equipos de la división (armar M22-A, M22-B…) | — | Su div.: asigna jugadores (si falta la ficha de la temporada del jugador, la crea con división y equipo) | Su div.: asigna jugadores (ídem) | — | — | — | Carga; copia o rehace los equipos del año próximo | Carga; copia o rehace los equipos del año próximo | Temporada automática (12/2026): la temporada es el año calendario y los equipos pasan solos el 1/1 (los copia el primer admin o coordinador que entra) |

## 3. Rendimiento

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Presentismo: tomar lista | — | Su div.: carga | Su div.: carga | — | — | — | Carga | Carga || ✅ |
| Presentismo: borrar una sesión (descuenta los totales) | — | Su div. | Su div. | — | — | — | Borra | Borra || ✅ |
| Presentismo: dar el presente con QR + encuesta | Propio (M17 en adelante, días de entrenamiento) | — | — | — | — | — | — | — || ✅ |
| Presentismo: cartel QR (para imprimir) | — | — | — | — | — | — | Carga | Carga || ✅ |
| Asistencia (% por jugador, división y mes) | — (oculta 12/2026; cerrada también en las reglas) | Su div. | Su div. | Su div. | — | — | Ve | Ve || ✅ |
| Tests físicos: cargar jornadas | — | — | — | — | — | Carga | Carga | Carga || ✅ |
| Tests físicos: resultados y evolución | Propio (solo lectura) | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Ve | Ve | Ve || ✅ |
| Tests físicos: estándares por división y por puesto | Propio: los de su división | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Carga | Carga | Carga || ✅ |
| Tests físicos: ranking de la temporada (`testsRanking`: nombre, puesto y mejor resultado por test; se arma al guardar jornadas y al entrar el PF si faltan fichas) — ampliación 12/2026 | Su div.: ve el de su camada, su línea y su puesto (burbujas) | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Carga (automático) | Carga (automático) | Carga (automático) || ✅ |
| Gimnasio: ejercicios y rutinas (con video y nota técnica por ejercicio) | Propio: ve las rutinas de su división (con sus kg, el video y la nota) y, en la solapa Ejercicios, todo el catálogo con video y nota (ampliación 12/2026) | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Carga | Carga | Carga || ✅ |
| Gimnasio: sesiones (series × reps × kg, RPE, duración) | Propio: avisa "la hice" (fecha, RPE, minutos y, opcional, sueño, energía y estrés, y sus pesos serie por serie); cuenta directo; ve su adherencia (4 semanas) y sus máximos | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Carga | Carga | Carga || ✅ |
| Gimnasio: rutinas individuales (asignar desde la ficha) | Propio: ve las suyas vigentes y avisa "la hice" | Su div.: ve | Su div.: ve | Su div.: ve | Carga | Carga | Carga | Carga || ✅ |
| Gimnasio: ranking de la temporada (mejor 1RM estimado por ejercicio: camada y línea) | Su div.: ve nombre, puesto y valores de la camada, de su línea y de su puesto (burbujas); su marca se suma al avisar con series | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Carga (recalcula) | Carga (recalcula) | Carga (recalcula) || ✅ |
| Gimnasio: objetivo semanal y KPIs (cumplen, carga interna) | — | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Carga (no borra el objetivo) | Carga (no borra el objetivo) | Carga (no borra el objetivo) || ✅ |
| Peso y altura en la ficha y Mis datos (último control de Nutrición + historial mensual hasta 12/2026 y BD.UAR); se carga en Nutrición | Propio: ve (Mis datos) | Su div.: ve | Su div.: ve | — | Ve | Ve | Ve | Ve (el historial solo lo escribe la importación) || ✅ |
| Lesiones: registrar y editar | Propio: avisa una lesión | Su div.: carga | Su div.: carga | — | Carga | — | Carga | Carga || ✅ |
| Lesiones: historial | Propio (sin notas médicas) | Su div. | Su div. | Su div.: ve (sin notas) | Ve | — | Ve | Ve || ✅ |
| Lesiones: notas médicas | — | — (al borrar la lesión borra la nota, sin leerla) | — | — | Carga | — | — | Carga | ✅ Cambiado 12/2026: solo médico / kine y admin |

## 3 bis. Nutrición

La nutricionista solo ve la lista de jugadores (datos básicos, sin datos privados), su Inicio y Nutrición. En las demás secciones no ve nada. El rol `nutricionista` lo asigna un admin desde Usuarios y está en `firestore.rules` (`esNutri()`).

En el menú la sección se llama **Nutrición** (ya no hay "Composición corporal"): primero se elige el jugador y después Resumen, Ficha clínica (nutricionista y admin) o Generador de plan (Pronto). El muro de comidas y las alertas de actualización son de todos los jugadores y van en el Inicio de la nutricionista.

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Nutricionista | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Resumen (peso, masa adiposa, kcal y macros indicados, agua, línea de tiempo por división, próximos controles) | Propio | Su div. | Su div. | — | Ve | Ve | Ve | Ve | Ve || ✅ |
| Objetivos: kcal (MTB + G.A.F.), hidratos y proteínas (g/kg), minerales, hidratación ideal, rango de masa adiposa, próximo control | Propio: ve | Su div.: ve | Su div.: ve | — | Ve | Ve | Carga | Ve | Carga || ✅ |
| Controles de consultorio (peso, estatura, masa adiposa, masa muscular) | Propio: ve | Su div.: ve | Su div.: ve | — | Ve | Ve | Carga | Ve | Carga || ✅ |
| Peso y estatura en casa | Propio: carga (últimos 7 días; estatura: ampliación 12/2026) | Su div.: ve | Su div.: ve | — | Ve | Ve | Ve (y borra) | Ve | Carga || ✅ |
| Agua del día (qué tomó, cuándo) y color de orina | Propio: carga (últimos 7 días) | Su div.: ve | Su div.: ve | — | Ve | Ve | Ve | Ve | Ve || ✅ |
| Peso objetivo (en la ficha clínica) | Propio: ve | Su div.: ve | Su div.: ve | — | Ve | Ve | Carga | Ve | Carga || ✅ |
| Inicio de la nutricionista: objetivo de mediciones (meta, desde, hasta), medidos vs plan semana a semana, se pesan en casa, peso de medición vs objetivo, próximas mediciones y alertas de pesos en casa (`nutricionKpi/{año}`) y agenda (sus citas nutricionales de los próximos 14 días y las individuales de los últimos 14 sin devolución; 12/2026) | — | — | — | — | Ve (datos) | — | Ve y define el objetivo | Ve (datos) | Ve y define el objetivo || ✅ |
| Plan de comidas, recetas, fotos de comidas | Pronto | Pronto | Pronto | — | Pronto | Pronto | Pronto | Pronto | Pronto || ✅ |

## 3 ter. Citas

Ampliación 12/2026. El médico / kine, la nutricionista, el PF y el AT (análisis de video, solo en sus divisiones) citan a un jugador o a toda una división (fecha, hora, lugar y una nota corta, sin datos médicos). Cada tipo lo gestiona su rol y el admin. El jugador las ve en "Próximas actividades" de su Inicio y **la app no envía nada** (regla de oro). Colección `citas`; menú **Citas** y sección "Próximas citas" de la ficha.

**Detalle y devolución (ampliación 12/2026):** en el Inicio, el jugador toca una cita y ve el detalle: nota completa, lugar y quién lo citó (nombre guardado al crear, `creadaPorNombre`, y el rol). En las citas **individuales**, el profesional del mismo tipo (o el admin) puede escribir una **devolución** corta (hasta 300 caracteres) después de la cita, desde Citas → "Ya pasaron" (últimos 14 días). El jugador la ve al entrar, sin aviso; la cita con devolución sigue 7 días en su Inicio. Las citas a toda la división no llevan devolución. Las notas médicas de lesiones siguen aparte.

**Comentario privado (ampliación 12/2026):** en cada cita, el profesional puede dejar un comentario privado (hasta 1000 caracteres) en `citas/{id}/privado/nota`. Lo ven y editan solo el rol de ese tipo de cita y el admin; **el jugador nunca** (va aparte porque el jugador lee la cita entera). Se borra junto con la cita.

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Nutricionista | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Citas de test físico | Propio: las suyas y las de su división (Inicio), con detalle y devolución de las suyas | — | — | — | — | Carga, edita y borra (todas), con comentario privado | — | — | Carga (y comentario privado) || ✅ |
| Citas médicas (control, análisis) | Propio: las suyas y las de su división (Inicio), con detalle y devolución de las suyas | — | — | — | Carga, edita y borra (todas), con comentario privado | — | — | — | Carga (y comentario privado) || ✅ |
| Citas nutricionales | Propio: las suyas y las de su división (Inicio), con detalle y devolución de las suyas | — | — | — | — | — | Carga, edita y borra (todas), con comentario privado | — | Carga (y comentario privado) || ✅ |
| Citas de análisis de video (ampliación 12/2026) | Propio: las suyas y las de su división (Inicio), con detalle y devolución de las suyas | — | — | Su div.: carga, edita y borra, con comentario privado | — | — | — | — | Carga (y comentario privado) || ✅ |

## 4. Entrenamientos

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ejercicios de cancha y Videos de cancha (`/videoteca/`, común a todo el club) | — | Carga (edita y borra solo los suyos) | Carga (edita y borra solo los suyos) | Carga (edita y borra solo los suyos) | — | — | Carga (todos) | Carga (todos) || ✅ |
| Plan de entrenamiento por sesión (bloques, minutos, copiar el anterior) | — | Su div.: ve | Su div.: ve | Su div.: carga | — | — | Carga | Carga || ✅ |
| Plantillas de plan (sin fecha; "Asignar" las copia a entrenamientos de una o varias divisiones en los próximos 28 días; "Usar plantilla" en una sesión). Ampliación 12/2026 | — | Ve | Ve | Carga (edita y borra solo las suyas); asigna en su div. | — | — | Carga (todas) | Carga (todas) || ✅ |
| KPIs: % planificados, minutos por categoría, ejercicios más usados (Planes e Inicio) | — | Su div. | Su div. | Su div. | — | — | Ve | Ve || ✅ |

## 5. Estadística

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Partidos: fixture y resultados | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga || ✅ |
| Agenda de partidos (`agendaPartidos`: fecha, hora, rival, condición, lugar y estado; sin planilla, formación ni resultado). Se escribe al guardar o borrar el partido; el admin copia los cargados antes con "Sincronizar agenda de jugadores" (Partidos) | Su div.: ve sus próximos partidos en el Inicio | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga || ✅ |
| Partidos: planilla (formación precargada, tries, tarjetas) | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga || ✅ |
| Día de partido: formación y en vivo (reloj, eventos, minutos). Sin ítem en el menú: se entra desde el partido ("Formación y en vivo →") o con el botón "En vivo" de los partidos de hoy | — | Su div.: carga | Su div.: carga | — | — | — | Carga | Carga || ✅ |
| Convocatorias y confirmación de las familias (Partidos → Convocatorias: citación, generar el link, ver y corregir respuestas, cerrar el link) | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga || ✅ |
| Quién vino y KPIs de confirmación (infantiles: columna "¿Vino?", cerrar asistencia, KPIs en Partidos → Convocatorias, por convocatoria) | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga || ✅ |
| Partidos y minutos jugados en la ficha | — | Su div. | Su div. | Su div. | — | — | Ve | Ve || ✅ |
| GPS | — | Pronto | Pronto | — | — | — | Pronto | Pronto || ✅ |

## 6. Administración

| Funcionalidad | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Divisiones: equipos (los horarios, los días libres y el inicio/fin de temporada se cargan solo en el Calendario; link desde Divisiones) | — | — | — | — | — | — | Carga (no crea divisiones) | Carga || ✅ |
| Divisiones: qué ve el jugador (Gimnasio, Nutrición, Tests físicos; apagar solo lo oculta en su menú, Inicio y barra, sin tocar las reglas). Sin configurar: prendidos, salvo Infantiles (M14 a M6). El presente sigue el ajuste de QR (solo admin) | Ve lo prendido en su división | — | — | — | — | — | Carga | Carga || ✅ |
| Divisiones: presente por QR sí / no | — | — | — | — | — | — | — | Carga || ✅ |
| Usuarios: autorizar staff, manager, AT, médico, PF y Capitanía (del directorio del club o, desde 12/2026, cualquier cuenta de Google escribiendo su email, ej. @gmail.com: el acceso queda atado a ese email exacto; no se le avisa nada) | — | — | — | — | — | — | — | Carga || ✅ |
| Invitaciones de jugadores (habilitar desde la ficha) | — | — | — | — | — | — | — | Carga || ✅ |
| Importar BD.UAR | — | — | — | — | — | — | — | Carga || ✅ |
| Mails de jugadores: totales por dominio y división (Gmail / Google Workspace / otros, sin mostrar ningún mail) | — | — | — | — | — | — | — | Ve || ✅ |
| Ingresos: cuántas veces inició sesión cada usuario (total, este mes, último ingreso; activos 7/30 días). Cada uno solo suma 1 a su propio contador al ingresar | — | — | — | — | — | — | — | Ve || ✅ |
| Crear o borrar jugadores | — | — | — | — | — | — | — | Carga || ✅ |
| Editar la ficha completa del jugador (datos básicos, división, contacto, obra social, contacto de emergencia, fichaje UAR; no el DNI) | — | — | — | — | — | — | — | Carga || ✅ |

## Notas para revisar

- **Jugador:** presentismo, sus lesiones, sus tests, el gimnasio, Mis datos y nutrición — excepción autorizada 12/2026. Carga su peso y su estatura en casa (Mi nutrición). En el menú ve solo el grupo **Mi R-360** (y en el celular, una barra abajo con Presente, Gimnasio, Agua y Lesión: los mismos accesos, sin permisos nuevos). Lo que ve depende de su división: admin y Capitanía apagan Gimnasio, Nutrición o Tests en Divisiones (solo se oculta) y en el Inicio, sus próximas actividades (entrenamientos, los días de sus rutinas de gimnasio si la división tiene el módulo, y partidos de su equipo, desde `agendaPartidos`: nunca lee el partido entero) (como máximo 3 de cada cosa) y una tarjeta con sus 3 próximos partidos, aunque falte mucho — ampliación 12/2026. También ve sus citas (test, control médico o nutricional) y las de su división, sin que la app le avise; al tocarlas ve el detalle (nota, lugar y quién lo citó) y, en las suyas, la devolución del profesional.
- **Peso y altura → Nutrición (12/2026):** se quitó la pantalla "Peso y altura" y el KPI `medicionesMes`. Peso y estatura se cargan en los controles de Nutrición (nutricionista y admin; el jugador, en casa). Staff, PF, médico y Capitanía dejan de cargar y siguen viendo.
- **Staff:** ve contacto y obra social de su división (validado 12/2026). Las notas médicas de las lesiones las ven y cargan solo el médico / kine y el admin (decisión 12/2026: staff, manager y Capitanía no).
- **PF:** no ve lesiones, contacto ni historial. Ve la disponibilidad (lista, Inicio y ficha) desde el resumen `disponibilidad/{división}`: el estado de cada jugador con lesión abierta y lo básico de esa lesión (tipo + zona + lado, ej.: "Ligamentaria / articular · Tobillo / pie (der.)"; ampliación 12/2026), sin comentario, condición, fechas ni notas médicas. Sigue sin leer `lesiones`. Lo actualizan quienes cargan, editan o borran lesiones (y el jugador al avisar o borrar su aviso), y se corrige solo cuando alguien que gestiona lesiones abre la disponibilidad (decisión 12/2026).
- **Médico:** no ve asistencia, partidos, tests ni gimnasio.
- **Manager:** mismos permisos que el staff de su división.
- **AT (asistente táctico):** solo consulta jugadores (datos básicos), asistencia, calendario, partidos y disponibilidad de sus divisiones. Las reglas le dejan leer las lesiones (sin notas) para calcular la disponibilidad. La planificación de entrenamientos llega con el módulo Entrenamientos.
- **Capitanía:** ve y carga casi todo, salvo usuarios, invitaciones, importación y las notas médicas de lesiones.
- **Regla de oro:** ningún perfil envía comunicaciones a jugadores ni a sus contactos.
