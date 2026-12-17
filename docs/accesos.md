# Accesos por perfil (tabla para validar)

Qué puede ver y cargar cada perfil en R-360, funcionalidad por funcionalidad. Está armada a partir de las Security Rules (`firestore.rules`, la única barrera real), del menú (`SECCIONES` en `BarraApp.tsx`), de la ficha del jugador y del Inicio. Si algo de esta tabla no es lo que queremos, se cambia en las reglas y en la app (y se actualiza acá).

**Cómo validar:** revisar fila por fila y marcar la columna **OK** con ✅ (está bien) o ❌ (hay que cambiarlo, con una nota abajo).

## Referencias

| Valor | Significa |
| --- | --- |
| **Carga** | Ve, carga y edita |
| **Ve** | Solo consulta |
| **Su div.** | Solo las divisiones que tiene asignadas (staff, manager, AT) |
| **Propio** | Solo lo suyo (jugador) |
| — | No ve nada |

**Perfiles:** **Jugador** (con invitación habilitada por un admin) · **Staff** (entrenador, por división) · **Manager** (por división: como el staff, sin notas médicas) · **AT** (asistente táctico, por división: solo consulta) · **Médico** (médico / kinesiólogo, todas las divisiones) · **PF** (preparador físico, todas las divisiones) · **Nutricionista** (todas las divisiones; solo jugadores y Nutrición, ver la sección 3 bis) · **Capitanía** (todas las divisiones) · **Admin**.

Plantel y M22 se muestran juntas como "Plantel" en filtros y tableros; los permisos siguen siendo por división.

**Familias (sin login, autorizado 12/2026):** cualquiera con el link de una convocatoria (división + día; `/confirmar/?t=…`, lo pasa el staff a mano) ve la citación, los partidos del día y la lista de chicos activos de toda la división (nombre y apellido completos) y responde Sí / No / En duda por un chico hasta 24 h antes. No ve el DNI ni ningún otro dato de la app. La pantalla muestra solo la respuesta del chico elegido (con el link, técnicamente se pueden leer las de los demás chicos de ese partido).

**Resultados en vivo (sin login; pedido 12/2026, requiere el ok de los admins):** cualquiera con el link de resultados de una división y un día (`/resultados/?t=…`, lo pasa el staff a mano) ve los partidos de ese día: equipo, rival con escudo, hora, torneo, estado, reloj, marcador y anotaciones minuto a minuto (try, conversión, penal o drop, de CUBA o del rival). **No ve nombres de jugadores**, documentos, planilla, tarjetas, cambios ni lesiones, ni ningún otro dato de la app. El link se puede cambiar (el anterior deja de funcionar).

## 1. General

| Funcionalidad | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Entrar con Google | Sí, con invitación habilitada | Sí, autorizado por un admin | Sí, autorizado (por división) | Sí, autorizado (por división) | Sí, autorizado | Sí, autorizado | Sí, autorizado | Sí (lista fija: Sebastián y Diego) |  |
| Inicio: tablero de KPIs | Propio: su asistencia, sus lesiones, sus tests | Su div.: asistencia, disponibilidad, lesiones, partidos, tests, gimnasio, peso y altura | Su div.: asistencia, disponibilidad, lesiones, partidos, tests, gimnasio, peso y altura | Su div.: asistencia, disponibilidad, lesiones, partidos | Todas: disponibilidad, lesiones, tests, gimnasio, peso y altura | Todas: disponibilidad, tests, gimnasio, peso y altura | Todas: todo el tablero | Todas: todo el tablero |  |
| Calendario (entrenamientos, días libres) | — | Su div.: ve y marca días libres | Su div.: ve y marca días libres | Su div.: ve | — | — | Carga horarios y días libres | Carga |  |
| Organigrama R-360 (`/organigrama/`, público: cualquiera con el link lo ve sin login) | Ve | Ve | Ve | Ve | Ve | Ve | Ve | Ve; editan solo los admins iniciales (Sebastián y Diego) |  |

## 2. Jugadores

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Lista de jugadores (buscador por nombre o DNI, filtros) | — | Su div. | Su div. | Su div. | Ve (todas) | Ve (todas) | Ve (todas) | Ve (todas) |  |
| Datos básicos: DNI, edad, fecha de nacimiento, categoría UAR, puesto, referee | Propio: ve (Mis datos) | Su div. | Su div. | Su div. | Ve | Ve | Ve | Carga (importación) |  |
| División y equipo (ej.: M22-B) | — | Su div.: asigna el equipo | Su div.: asigna el equipo | Su div.: ve | Ve | Ve | Asigna el equipo | Carga |  |
| Contacto: email, celular, contacto de emergencia | Propio: ve el email; edita celular y contacto de emergencia (Mis datos; BD.UAR no pisa su celular) | Su div. | Su div. | — | Ve | — | Ve | Carga |  |
| Botón de WhatsApp en la ficha (celular y contacto de emergencia; abre WhatsApp, no envía nada) | — | Su div. | Su div. | — | Ve | — | Ve | Ve |  |
| Obra social | Propio: ve (Mis datos) | Su div. | Su div. | — | Ve | — | Ve | Carga |  |
| Apto médico (vencimiento) | — | Su div.: ve | Su div.: ve | — | Carga | — | Carga | Carga |  |
| Disponibilidad (🟢 disponible o a revisar / 🟡 / 🔴 / ⛔) | — | Su div. | Su div. | Su div. | Ve (todas) | Ve (todas, desde el resumen `disponibilidad/{división}`, sin ver lesiones) | Ve | Ve |  |
| Historial: divisiones por temporada, último fichaje UAR | — | Su div. | Su div. | Su div. (sin fichaje UAR) | Ve | — | Ve | Ve |  |
| Cuenta en la app (vinculada o no) | — | Su div. | Su div. | Su div. | Ve | — | Ve | Ve |  |
| Foto de perfil (selfie o imagen, en Mi cuenta) | Propio: sube, cambia y borra | Su div.: ve | Su div.: ve | Su div.: ve | Ve | Ve | Ve | Ve |  |
| Equipos de la división (armar M22-A, M22-B…) | — | Su div.: asigna jugadores | Su div.: asigna jugadores | — | — | — | Carga | Carga |  |

## 3. Rendimiento

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Presentismo: tomar lista | — | Su div.: carga | Su div.: carga | — | — | — | Carga | Carga |  |
| Presentismo: borrar una sesión (descuenta los totales) | — | Su div. | Su div. | — | — | — | Borra | Borra |  |
| Presentismo: dar el presente con QR + encuesta | Propio (M17 en adelante, días de entrenamiento) | — | — | — | — | — | — | — |  |
| Presentismo: cartel QR (para imprimir) | — | — | — | — | — | — | Carga | Carga |  |
| Asistencia (% por jugador, división y mes) | Propio | Su div. | Su div. | Su div. | — | — | Ve | Ve |  |
| Tests físicos: cargar jornadas | — | — | — | — | — | Carga | Carga | Carga |  |
| Tests físicos: resultados y evolución | Propio (solo lectura) | Su div.: ve | Su div.: ve | — | Ve | Ve | Ve | Ve |  |
| Tests físicos: estándares por división | Propio: los de su división | Su div.: ve | Su div.: ve | — | Ve | Carga | Carga | Carga |  |
| Gimnasio: ejercicios y rutinas | Propio: ve las rutinas de su división (con sus kg) | Su div.: ve | Su div.: ve | — | Ve | Carga | Carga | Carga |  |
| Gimnasio: sesiones (series × reps × kg, RPE, duración) | Propio: avisa "la hice" (fecha, RPE, minutos); cuenta directo | Su div.: ve | Su div.: ve | — | Ve | Carga | Carga | Carga |  |
| Gimnasio: rutinas individuales (asignar desde la ficha) | Propio: ve las suyas vigentes y avisa "la hice" | Su div.: ve | Su div.: ve | Su div.: carga | Carga | Carga | Carga | Carga |  |
| Gimnasio: objetivo semanal y KPIs (cumplen, carga interna) | — | Su div.: ve | Su div.: ve | — | Ve | Carga (no borra el objetivo) | Carga (no borra el objetivo) | Carga (no borra el objetivo) |  |
| Peso y altura (mensual) | — (no hay pantalla) | Su div.: carga | Su div.: carga | — | Carga | Carga | Carga | Carga |  |
| Peso y altura: % medidos en el mes y evolución en la ficha | Propio: ve su evolución (Mis datos) | Su div. | Su div. | — | Ve | Ve | Ve | Ve |  |
| Lesiones: registrar y editar | Propio: avisa una lesión | Su div.: carga | Su div.: carga | — | Carga | — | Carga | Carga |  |
| Lesiones: historial | Propio (sin notas médicas) | Su div. | Su div. | Su div.: ve (sin notas) | Ve | — | Ve | Ve |  |
| Lesiones: notas médicas | — | Su div. | — | — | Carga | — | Carga | Carga |  |

## 3 bis. Nutrición

La nutricionista solo ve la lista de jugadores (datos básicos, sin datos privados), su Inicio y Nutrición. En las demás secciones no ve nada. El rol `nutricionista` lo asigna un admin desde Usuarios y está en `firestore.rules` (`esNutri()`).

En el menú la sección se llama **Nutrición** (ya no hay "Composición corporal"): primero se elige el jugador y después Resumen, Ficha clínica (nutricionista y admin) o Generador de plan (Pronto). El muro de comidas y las alertas de actualización son de todos los jugadores y van en el Inicio de la nutricionista.

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Nutricionista | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Resumen (peso, masa adiposa, kcal y macros indicados, agua, línea de tiempo por división, próximos controles) | Propio | Su div. | Su div. | — | Ve | Ve | Ve | Ve | Ve |  |
| Objetivos: kcal (MTB + G.A.F.), hidratos y proteínas (g/kg), minerales, hidratación ideal, rango de masa adiposa, próximo control | Propio: ve | Su div.: ve | Su div.: ve | — | Ve | Ve | Carga | Ve | Carga |  |
| Controles de consultorio (peso, masa adiposa, masa muscular) | Propio: ve | Su div.: ve | Su div.: ve | — | Ve | Ve | Carga | Ve | Carga |  |
| Peso en casa | Propio: carga (últimos 7 días) | Su div.: ve | Su div.: ve | — | Ve | Ve | Ve (y borra) | Ve | Carga |  |
| Agua del día (qué tomó, cuándo) y color de orina | Propio: carga (últimos 7 días) | Su div.: ve | Su div.: ve | — | Ve | Ve | Ve | Ve | Ve |  |
| Peso objetivo (en la ficha clínica) | Propio: ve | Su div.: ve | Su div.: ve | — | Ve | Ve | Carga | Ve | Carga |  |
| Inicio de la nutricionista: objetivo de mediciones (meta, desde, hasta), medidos vs plan semana a semana, se pesan en casa, peso de medición vs objetivo, próximas mediciones y alertas de pesos en casa (`nutricionKpi/{año}`) | — | — | — | — | Ve (datos) | — | Ve y define el objetivo | Ve (datos) | Ve y define el objetivo |  |
| Plan de comidas, recetas, fotos de comidas | Pronto | Pronto | Pronto | — | Pronto | Pronto | Pronto | Pronto | Pronto |  |

## 4. Entrenamientos

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Biblioteca de ejercicios y Videoteca (común a todo el club) | — | Carga (edita y borra solo los suyos) | Carga (edita y borra solo los suyos) | Carga (edita y borra solo los suyos) | — | — | Carga (todos) | Carga (todos) |  |
| Plan de entrenamiento por sesión (bloques, minutos, copiar el anterior) | — | Su div.: ve | Su div.: ve | Su div.: carga | — | — | Carga | Carga |  |
| KPIs: % planificados, minutos por categoría, ejercicios más usados (Planes e Inicio) | — | Su div. | Su div. | Su div. | — | — | Ve | Ve |  |

## 5. Estadística

| Funcionalidad / dato | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Partidos: fixture y resultados | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga |  |
| Partidos: planilla (formación precargada, tries, tarjetas) | — | Su div.: carga | Su div.: carga | — | — | — | Carga | Carga |  |
| Día de partido: convocatoria y en vivo (reloj, eventos, minutos) | — | Su div.: carga | Su div.: carga | — | — | — | Carga | Carga |  |
| Convocatorias y confirmación de las familias (Partidos → Convocatorias: citación, generar el link, ver y corregir respuestas, cerrar el link) | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga |  |
| Resultados en vivo para las familias (botón "Link resultados" en el partido y en "En vivo": generar, copiar y cambiar el link; se actualiza solo con el partido en vivo y al guardar un partido) | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga |  |
| Quién vino y KPIs de confirmación (infantiles: columna "¿Vino?", cerrar asistencia, KPIs en Partidos → Convocatorias, por convocatoria) | — | Su div.: carga | Su div.: carga | Su div.: ve | — | — | Carga | Carga |  |
| Partidos y minutos jugados en la ficha | — | Su div. | Su div. | Su div. | — | — | Ve | Ve |  |
| GPS | — | Pronto | Pronto | — | — | — | Pronto | Pronto |  |

## 6. Administración

| Funcionalidad | Jugador | Staff | Manager | AT | Médico | PF | Capitanía | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Divisiones: equipos, horarios y días libres | — | — | — | — | — | — | Carga (no crea divisiones) | Carga |  |
| Divisiones: presente por QR sí / no | — | — | — | — | — | — | — | Carga |  |
| Usuarios: autorizar staff, manager, AT, médico, PF y Capitanía | — | — | — | — | — | — | — | Carga |  |
| Invitaciones de jugadores (habilitar desde la ficha) | — | — | — | — | — | — | — | Carga |  |
| Importar BD.UAR | — | — | — | — | — | — | — | Carga |  |
| Mails de jugadores: totales por dominio y división (Gmail / Google Workspace / otros, sin mostrar ningún mail) | — | — | — | — | — | — | — | Ve |  |
| Crear o borrar jugadores | — | — | — | — | — | — | — | Carga |  |
| Editar la ficha completa del jugador (datos básicos, división, contacto, obra social, contacto de emergencia, fichaje UAR; no el DNI) | — | — | — | — | — | — | — | Carga |  |
| Demo: cargar o borrar los 2 jugadores demo de Plantel | — | — | — | — | — | — | — | Carga |  |

## Notas para revisar

- **Jugador:** presentismo, sus lesiones, sus tests y el gimnasio (ver rutinas y avisar sesiones) — excepción autorizada 12/2026. Las reglas le permiten leer su propio peso y altura, pero no hay pantalla: mostrárselo requiere una nueva autorización de los admins.
- **Staff:** ve contacto y obra social de su división, y las notas médicas de las lesiones de su división. ¿Es lo que queremos?
- **PF:** no ve lesiones, contacto ni historial. Ve la disponibilidad (lista, Inicio y ficha) desde el resumen `disponibilidad/{división}`: solo el estado de cada jugador con lesión abierta, sin zona, tipo ni comentario. Lo actualizan quienes cargan, editan o borran lesiones (y el jugador al avisar o borrar su aviso), y se corrige solo cuando alguien que gestiona lesiones abre la disponibilidad (decisión 12/2026).
- **Médico:** no ve asistencia, partidos, tests ni gimnasio.
- **Manager:** mismos permisos que el staff de su división, salvo las notas médicas de lesiones.
- **AT (asistente táctico):** solo consulta jugadores (datos básicos), asistencia, calendario, partidos y disponibilidad de sus divisiones. Las reglas le dejan leer las lesiones (sin notas) para calcular la disponibilidad. La planificación de entrenamientos llega con el módulo Entrenamientos.
- **Capitanía:** ve y carga casi todo, salvo usuarios, invitaciones e importación.
- **Regla de oro:** ningún perfil envía comunicaciones a jugadores ni a sus contactos.
