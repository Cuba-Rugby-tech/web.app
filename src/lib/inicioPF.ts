// Inicio del preparador físico: agenda de la semana y alertas (cálculos puros, testeables sin Firebase).
// Regla de oro: solo muestra datos, no envía nada.

import type { Cita } from "./citas.ts";
import { semanaDelPlan, sumarDias, type Rutina, type RutinaIndividual, type TotalJugador } from "./gimnasio.ts";
import { DIAS } from "./horarios.ts";

export const DIAS_AGENDA = 14; // citas de test de los próximos 14 días

// Citas de hoy a hoy + dias, ordenadas por fecha y hora
export const citasProximas = (citas: Cita[], hoy: string, dias = DIAS_AGENDA) => {
  const hasta = sumarDias(hoy, dias);
  return citas
    .filter((c) => c.fecha >= hoy && c.fecha <= hasta)
    .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`));
};

// "Lun-Mié-Vie"
export const textoDias = (dias: number[]) => [...dias].sort().map((d) => DIAS[d - 1]?.slice(0, 3) ?? "?").join("-");

export interface RutinaSemana {
  id: string;
  nombre: string;
  dias: string;
  plan: string | null; // "sem 3/6", "empieza el 04/01", "terminado"
}

const ddmm = (f: string) => f.split("-").reverse().slice(0, 2).join("/");

// Rutinas de la semana del lunes dado, por división (solo las que tienen días)
export function rutinasDeLaSemana(rutinas: Rutina[], lunes: string): Record<string, RutinaSemana[]> {
  const out: Record<string, RutinaSemana[]> = {};
  for (const r of [...rutinas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))) {
    if (!r.dias?.length) continue;
    const s = semanaDelPlan(r, lunes);
    const plan = !s ? null : s.estado === "antes" ? `empieza el ${ddmm(r.inicio!)}` : s.estado === "terminado" ? "plan terminado" : `sem ${s.n}/${s.total}`;
    (out[r.divisionId] ??= []).push({ id: r.id, nombre: r.nombre, dias: textoDias(r.dias), plan });
  }
  return out;
}

// Jugadores sin ningún resultado de tests en la temporada (fechas AAAA-MM-DD)
export function sinTestsTemporada(
  jugadores: { id: string }[],
  resultados: Record<string, Record<string, Record<string, number> | undefined> | undefined>,
  temporada: number,
): string[] {
  const pre = `${temporada}-`;
  return jugadores
    .filter((j) => !Object.values(resultados[j.id] ?? {}).some((porFecha) => Object.keys(porFecha ?? {}).some((f) => f.startsWith(pre))))
    .map((j) => j.id);
}

// Jugadores que no llegaron al objetivo de su división en ninguna de las semanas dadas (ej.: las dos últimas completas)
export function noCumplenSeguidas(
  jugadores: { id: string; divisionId: string }[],
  semanas: Record<string, TotalJugador>[],
  objetivos: Record<string, number>,
): { jugadorId: string; divisionId: string; sesiones: number[]; objetivo: number }[] {
  return jugadores
    .map((j) => ({
      jugadorId: j.id,
      divisionId: j.divisionId,
      sesiones: semanas.map((s) => s[j.id]?.sesiones ?? 0),
      objetivo: objetivos[j.divisionId] ?? 0,
    }))
    .filter((f) => f.objetivo > 0 && f.sesiones.every((n) => n < f.objetivo));
}

// Rutinas individuales que vencen entre hoy y el domingo de esta semana
export const vencenEstaSemana = (rs: RutinaIndividual[], hoy: string, lunes: string) => {
  const domingo = sumarDias(lunes, 6);
  return rs.filter((r) => r.hasta && r.hasta >= hoy && r.hasta <= domingo).sort((a, b) => a.hasta!.localeCompare(b.hasta!));
};
