# Accesos por perfil (tabla para validar)

Qué puede ver y cargar cada perfil en R-360, funcionalidad por funcionalidad. Está armada a partir de las Security Rules (`firestore.rules`, la única barrera real), del menú (`SECCIONES` en `BarraApp.tsx`), de la ficha del jugador y del Inicio. Si algo de esta tabla no es lo que queremos, se cambia en las reglas y en la app (y se actualiza acá).

**Cómo validar:** revisar fila por fila y marcar la columna **OK** con ✅ (está bien) o ❌ (hay que cambiarlo, con una nota abajo).

## Referencias

| Valor | Significa |
| --- | --- |
| **Carga** | Ve, carga y edita |
| **Ve** | Solo consulta |
| **Su div.** | Solo las divisiones que tiene asignadas (staff) |
| **Propio** | Solo lo suyo (jugador) |
| — | No ve nada |

**Perfiles:** **Jugador** (con invitación habilitada por un admin) · **Staff** (manager / entrenador, por división) · **Médico** (médico / kinesiólogo, todas las divisiones) · **PF** (preparador físico, todas las divisiones) · **Coord.** (coordinación, todas las divisiones) · **Admin**.

Plantel y M22 se muestran juntas como "Plantel" en filtros y tableros; los permisos siguen siendo por división.

## 1. General

| Funcionalidad | Jugador | Staff | Médico | PF | Coord. | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Entrar con Google | Sí, con invitación habilitada | Sí, autorizado por un admin | Sí, autorizado | Sí, autorizado | Sí, autorizado | Sí (lista fija: Sebastián y Diego) | |
| Inicio: tablero de KPIs | Propio: su asistencia, sus lesiones, sus tests | Su div.: asistencia, disponibilidad, lesiones, partidos, tests, gimnasio, peso y altura | Todas: disponibilidad, lesiones, peso y altura | Todas: tests, gimnasio, peso y altura | Todas: todo el tablero | Todas: todo el tablero | |
| Calendario (entrenamientos, días libres) | — | Su div.: ve y marca días libres | — | — | Carga horarios y días libres | Carga | |

## 2. Jugadores

| Funcionalidad / dato | Jugador | Staff | Médico | PF | Coord. | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lista de jugadores (buscador por nombre o DNI, filtros) | — | Su div. | Ve (todas) | Ve (todas) | Ve (todas) | Ve (todas) | |
| Datos básicos: DNI, edad, fecha de nacimiento, categoría UAR, puesto, referee | — | Su div. | Ve | Ve | Ve | Carga (importación) | |
| División y equipo (ej.: M22-B) | — | Su div.: asigna el equipo | Ve | Ve | Asigna el equipo | Carga | |
| Contacto: email, celular, contacto de emergencia | — | Su div. | Ve | — | Ve | Carga | |
| Obra social | — | Su div. | Ve | — | Ve | Carga | |
| Apto médico (vencimiento) | — | Su div.: ve | Carga | — | Carga | Carga | |
| Disponibilidad (🟢 / 🟡 / 🔴) | — | Su div. | Ve (todas) | — | Ve | Ve | |
| Historial: divisiones por temporada, último fichaje UAR | — | Su div. | Ve | — | Ve | Ve | |
| Cuenta en la app (vinculada o no) | — | Su div. | Ve | — | Ve | Ve | |
| Equipos de la división (armar M22-A, M22-B…) | — | Su div.: asigna jugadores | — | — | Carga | Carga | |

## 3. Rendimiento

| Funcionalidad / dato | Jugador | Staff | Médico | PF | Coord. | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Presentismo: tomar lista | — | Su div.: carga | — | — | Carga | Carga | |
| Presentismo: dar el presente con QR + encuesta | Propio (M17 en adelante, días de entrenamiento) | — | — | — | — | — | |
| Presentismo: cartel QR (para imprimir) | — | — | — | — | Carga | Carga | |
| Asistencia (% por jugador, división y mes) | Propio | Su div. | — | — | Ve | Ve | |
| Tests físicos: cargar jornadas | — | — | — | Carga | Carga | Carga | |
| Tests físicos: resultados y evolución | Propio (solo lectura) | Su div.: ve | — | Ve | Ve | Ve | |
| Tests físicos: estándares por división | — | Ve | — | Carga | Carga | Carga | |
| Gimnasio: ejercicios y rutinas | Propio: ve las rutinas de su división (con sus kg) | Su div.: ve | — | Carga | Carga | Carga | |
| Gimnasio: sesiones (series × reps × kg, RPE, duración) | Propio: avisa "la hice" (fecha, RPE, minutos); cuenta directo | Su div.: ve | — | Carga | Carga | Carga | |
| Gimnasio: objetivo semanal y KPIs (cumplen, carga interna) | — | Su div.: ve | — | Carga | Carga | Carga | |
| Peso y altura (mensual) | — (no hay pantalla) | Su div.: carga | Carga | Carga | Carga | Carga | |
| Peso y altura: % medidos en el mes y evolución en la ficha | — | Su div. | Ve | Ve | Ve | Ve | |
| Lesiones: registrar y editar | Propio: avisa una lesión | Su div.: carga | Carga | — | Carga | Carga | |
| Lesiones: historial | Propio (sin notas médicas) | Su div. | Ve | — | Ve | Ve | |
| Lesiones: notas médicas | — | Su div. | Carga | — | Carga | Carga | |
| Composición corporal | — | Pronto | Pronto | Pronto | Pronto | Pronto | |

## 4. Estadística

| Funcionalidad / dato | Jugador | Staff | Médico | PF | Coord. | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Partidos: fixture y resultados | — | Su div.: carga | — | — | Carga | Carga | |
| Partidos: planilla (formación precargada, tries, tarjetas) | — | Su div.: carga | — | — | Carga | Carga | |
| Día de partido: convocatoria y en vivo (reloj, eventos, minutos) | — | Su div.: carga | — | — | Carga | Carga | |
| Partidos y minutos jugados en la ficha | — | Su div. | — | — | Ve | Ve | |
| GPS | — | Pronto | — | — | Pronto | Pronto | |

## 5. Administración

| Funcionalidad | Jugador | Staff | Médico | PF | Coord. | Admin | OK |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Divisiones: equipos, horarios y días libres | — | — | — | — | Carga (no crea divisiones) | Carga | |
| Divisiones: presente por QR sí / no | — | — | — | — | — | Carga | |
| Usuarios: autorizar staff, médico, PF y coordinación | — | — | — | — | — | Carga | |
| Invitaciones de jugadores (habilitar desde la ficha) | — | — | — | — | — | Carga | |
| Importar BD.UAR | — | — | — | — | — | Carga | |
| Crear o borrar jugadores | — | — | — | — | — | Carga | |

## Notas para revisar

- **Jugador:** presentismo, sus lesiones, sus tests y el gimnasio (ver rutinas y avisar sesiones) — excepción autorizada 12/2026. Las reglas le permiten leer su propio peso y altura, pero no hay pantalla: mostrárselo requiere una nueva autorización de los admins.
- **Staff:** ve contacto y obra social de su división, y las notas médicas de las lesiones de su división. ¿Es lo que queremos?
- **PF:** no ve lesiones ni contacto. Por eso su Inicio no muestra la disponibilidad.
- **Médico:** no ve asistencia, partidos, tests ni gimnasio.
- **Coordinación:** ve y carga casi todo, salvo usuarios, invitaciones e importación.
- **Regla de oro:** ningún perfil envía comunicaciones a jugadores ni a sus contactos.
