// Agenda del jugador (Inicio): próximos entrenamientos de su división, sus días de gimnasio (rutinas), próximos
// partidos de su equipo y sus citas.
// Funciones puras. Los partidos salen de agendaPartidos/{partidoId}: copia sin planilla ni formación que
// escribe el staff al guardar un partido (el jugador no lee el partido entero).

import { deFecha, entrenamientosDeFecha, type DiasLibres, type TemporadasDivision } from "./calendario.ts";
import { DIAS_DEVOLUCION, iconoTipo, textoTipo, type Cita } from "./citas.ts";
import { semanaDelPlan, type Rutina } from "./gimnasio.ts";
import { diaISO, type Horario } from "./horarios.ts";
import { tituloPartido, type Condicion, type EstadoPartido } from "./partidos.ts";

export const DIAS_AGENDA = 14;
export const POR_TIPO = 3; // máximo de cada tipo en el Inicio

// Documento agendaPartidos/{partidoId}
export interface PartidoAgenda {
  id: string;
  divisionId: string;
  equipoId: string | null;
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:MM
  rival: string;
  condicion: Condicion;
  lugar: string | null;
  estado: EstadoPartido;
}

export const CAMPOS_AGENDA = ["divisionId", "equipoId", "fecha", "hora", "rival", "condicion", "lugar", "estado"] as const;

export interface Actividad {
  fecha: string;
  hora: string;
  tipo: "entrenamiento" | "gimnasio" | "partido" | "cita";
  texto: string;
  icono?: string;
  nota?: string;
  lugar: string | null;
  cita?: CitaAgenda; // las citas abren su detalle (nota completa, quién citó y la devolución)
}

export type CitaAgenda = Pick<Cita, "tipo" | "fecha" | "hora" | "lugar" | "nota"> & Partial<Pick<Cita, "jugadorId" | "creadaPorNombre" | "devolucion">>;

const sumarDias = (fecha: string, n: number) => {
  const d = deFecha(fecha);
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Partido de hoy en adelante, no suspendido, de su equipo o sin equipo (si no tiene equipo, todos los de su división)
const partidoQueLeToca = (x: PartidoAgenda, hoy: string, equipoId?: string | null) =>
  x.fecha >= hoy && x.estado !== "suspendido" && !(equipoId && x.equipoId && x.equipoId !== equipoId);

// Próximos partidos (Inicio): los n siguientes que le tocan, aunque falte mucho, por fecha y hora
export function proximosPartidos(partidos: PartidoAgenda[], hoy: string, equipoId?: string | null, n = 3): PartidoAgenda[] {
  return partidos
    .filter((x) => partidoQueLeToca(x, hoy, equipoId))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora))
    .slice(0, n);
}

// Actividades desde hoy (inclusive) y los `dias` siguientes, ordenadas por fecha y hora.
// Partidos: los del equipo del jugador y los sin equipo (si no tiene equipo, todos los de su división). Sin suspendidos.
export function proximasActividades(p: {
  hoy: string;
  dias?: number;
  horarios: Horario[];
  libres?: DiasLibres;
  temporadas?: TemporadasDivision;
  partidos: PartidoAgenda[];
  equipoId?: string | null;
  // Citas: las próximas y, si tienen devolución, las de los últimos DIAS_DEVOLUCION días
  citas?: CitaAgenda[];
  // Rutinas de gimnasio que le tocan (de su grupo y las individuales): van los días de la rutina, sin hora.
  // No salen después del vencimiento (individuales) ni con el plan en semanas terminado. Sin receso: el gimnasio sigue.
  porTipo?: number;
  rutinas?: (Pick<Rutina, "nombre" | "dias"> & { id?: string } & Partial<Pick<Rutina, "semanas" | "inicio">> & { hasta?: string | null })[];
}): Actividad[] {
  const dias = p.dias ?? DIAS_AGENDA;
  const hasta = sumarDias(p.hoy, dias - 1);
  const out: Actividad[] = [];
  for (let i = 0; i < dias; i++) {
    const f = sumarDias(p.hoy, i);
    for (const h of entrenamientosDeFecha(p.horarios, p.libres, f, p.temporadas)) {
      out.push({ fecha: f, hora: h.hora, tipo: "entrenamiento", texto: "Entrenamiento", lugar: h.lugar });
    }
    for (const r of p.rutinas ?? []) {
      if (!r.dias.includes(diaISO(deFecha(f)))) continue;
      if (r.hasta && f > r.hasta) continue;
      if (semanaDelPlan(r, f)?.estado === "terminado") continue;
      out.push({ fecha: f, hora: "", tipo: "gimnasio", texto: `Gimnasio · ${r.nombre}`, icono: "🏋️", lugar: null,
        ...(r.id ? { href: `/gimnasio/mio/?rutina=${encodeURIComponent(r.id)}` } : {}) });
    }
  }
  for (const x of p.partidos) {
    if (x.fecha > hasta || !partidoQueLeToca(x, p.hoy, p.equipoId)) continue;
    out.push({
      fecha: x.fecha,
      hora: x.hora,
      tipo: "partido",
      texto: tituloPartido(x),
      lugar: x.lugar,
    });
  }
  const desde = sumarDias(p.hoy, -DIAS_DEVOLUCION);
  for (const c of p.citas ?? []) {
    if (c.fecha > hasta || c.fecha < desde || (c.fecha < p.hoy && !c.devolucion)) continue;
    out.push({ fecha: c.fecha, hora: c.hora, tipo: "cita", texto: textoTipo(c.tipo), icono: iconoTipo(c.tipo), lugar: c.lugar, nota: c.nota || undefined, cita: c });
  }
  // Las primeras `porTipo` de cada cosa (entrenamientos, gimnasio, partidos y citas), para que el Inicio no se alargue
  const cuenta: Record<string, number> = {};
  return out
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora))
    .filter((a) => (cuenta[a.tipo] = (cuenta[a.tipo] ?? 0) + 1) <= (p.porTipo ?? POR_TIPO));
}
