// Agenda del Inicio del AT (asistente táctico): próximos entrenamientos de sus divisiones con el estado del plan,
// partidos y sus citas de análisis de video. Funciones puras (testeables sin Firebase).

import { deFecha, entrenamientosDeFecha, type DiasLibres, type TemporadasDivision } from "./calendario.ts";
import type { Cita } from "./citas.ts";
import { idPlan } from "./entrenamientos.ts";
import type { Horario } from "./horarios.ts";
import { tituloPartido, type Condicion, type EstadoPartido } from "./partidos.ts";

export const DIAS_AGENDA_AT = 14;

export interface DivisionAgendaAT {
  id: string;
  horarios: Horario[];
  libres?: DiasLibres;
  temporadas?: TemporadasDivision;
  planificadas: Set<string>; // ids de plan (idPlan) con plan cargado
}

type PartidoAT = { divisionId: string; fecha: string; hora: string; rival: string; condicion: Condicion; estado: EstadoPartido; lugar: string | null };

export interface ItemAgendaAT {
  fecha: string;
  hora: string;
  divisionId: string;
  tipo: "entrenamiento" | "partido" | "cita";
  texto: string;
  lugar: string | null;
  planificado?: boolean; // solo entrenamientos
  planId?: string; // solo entrenamientos
}

const sumarDias = (fecha: string, n: number) => {
  const d = deFecha(fecha);
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Meses (AAAA-MM) que cubre la agenda, para leer los resúmenes de planes (entrenamientoMes)
export const mesesAgenda = (hoy: string, dias = DIAS_AGENDA_AT) => [...new Set([hoy.slice(0, 7), sumarDias(hoy, dias - 1).slice(0, 7)])];

export function agendaAT(p: {
  hoy: string;
  dias?: number;
  divisiones: DivisionAgendaAT[];
  partidos: PartidoAT[];
  citas: Pick<Cita, "divisionId" | "fecha" | "hora" | "lugar" | "jugadorNombre">[];
}): ItemAgendaAT[] {
  const dias = p.dias ?? DIAS_AGENDA_AT;
  const hasta = sumarDias(p.hoy, dias - 1);
  const out: ItemAgendaAT[] = [];
  for (const d of p.divisiones) {
    for (let i = 0; i < dias; i++) {
      const f = sumarDias(p.hoy, i);
      for (const h of entrenamientosDeFecha(d.horarios, d.libres, f, d.temporadas)) {
        const planId = idPlan(d.id, f, h.hora);
        out.push({ fecha: f, hora: h.hora, divisionId: d.id, tipo: "entrenamiento", texto: "Entrenamiento", lugar: h.lugar, planificado: d.planificadas.has(planId), planId });
      }
    }
  }
  for (const x of p.partidos) {
    if (x.fecha < p.hoy || x.fecha > hasta || x.estado === "suspendido") continue;
    out.push({ fecha: x.fecha, hora: x.hora, divisionId: x.divisionId, tipo: "partido", texto: tituloPartido(x), lugar: x.lugar });
  }
  for (const c of p.citas) {
    if (c.fecha < p.hoy || c.fecha > hasta) continue;
    out.push({ fecha: c.fecha, hora: c.hora, divisionId: c.divisionId, tipo: "cita", texto: `Video · ${c.jugadorNombre ?? "toda la división"}`, lugar: c.lugar });
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));
}

// KPI de la agenda: entrenamientos sin plan
export const sinPlan = (items: ItemAgendaAT[]) => items.filter((i) => i.tipo === "entrenamiento" && !i.planificado).length;
