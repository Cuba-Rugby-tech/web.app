// KPIs del tablero de Inicio: funciones puras (testeables sin Firebase).
// Los datos salen de los totales precalculados (presentismoTotales) y de las sesiones recientes.

import { sinActividad, type DiasLibres, type TemporadasDivision } from "./calendario.ts";
import { entrenamientosDelDia, type Horario } from "./horarios.ts";
import { cuenta, fechaLocal, idSesion, type Asistencia, type EstadoEncuesta } from "./presentismo.ts";

export const OBJETIVO_ASISTENCIA = 80; // % (línea de referencia en las barras)
export const UMBRAL_RIESGO = 60; // % en las últimas 4 semanas
export const DIAS_RIESGO = 28;
export const MIN_SESIONES_RIESGO = 2; // con una sola sesión el % no dice nada
export const DIAS_PENDIENTES = 7;

export interface Conteo {
  sesiones: number;
  presentes: number;
}

export const pct = (c: Conteo): number | null => (c.sesiones > 0 ? Math.round((c.presentes / c.sesiones) * 100) : null);

// Mes anterior de "AAAA-MM"
export function mesAnterior(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

type TotalesJugadores = Record<string, { porMes?: Record<string, Partial<Conteo>> }>;

// Suma de un mes para toda la división (presentismoTotales/{temporada}_{division}.jugadores)
export function asistenciaDelMes(jugadores: TotalesJugadores | undefined, mes: string): Conteo {
  const c: Conteo = { sesiones: 0, presentes: 0 };
  for (const j of Object.values(jugadores ?? {})) {
    c.sesiones += j.porMes?.[mes]?.sesiones ?? 0;
    c.presentes += j.porMes?.[mes]?.presentes ?? 0;
  }
  return c;
}

// Detalle del mes por jugador (solo los marcados), del % más bajo al más alto
export interface AsistenciaJugadorMes extends Conteo {
  jugadorId: string;
  divisionId: string;
  porcentaje: number;
}

export function asistenciaJugadoresDelMes(jugadores: TotalesJugadores | undefined, mes: string, divisionId: string): AsistenciaJugadorMes[] {
  return Object.entries(jugadores ?? {})
    .map(([jugadorId, j]) => {
      const c = { sesiones: j.porMes?.[mes]?.sesiones ?? 0, presentes: j.porMes?.[mes]?.presentes ?? 0 };
      return { jugadorId, divisionId, ...c, porcentaje: pct(c) ?? 0 };
    })
    .filter((x) => x.sesiones > 0)
    .sort((a, b) => a.porcentaje - b.porcentaje || b.sesiones - a.sesiones);
}

export const sumar = (cs: Conteo[]): Conteo =>
  cs.reduce((a, c) => ({ sesiones: a.sesiones + c.sesiones, presentes: a.presentes + c.presentes }), { sesiones: 0, presentes: 0 });

export interface SesionResumen {
  id: string;
  divisionId: string;
  fecha: string;
  hora: string;
  asistencia: Asistencia;
  tomada: boolean; // tiene totales (se marcó al menos un jugador)
}

export interface EnRiesgo extends Conteo {
  jugadorId: string;
  divisionId: string;
  porcentaje: number;
  ultimoPresente: string | null; // AAAA-MM-DD
}

// Jugadores con menos del umbral en las sesiones recibidas (las de las últimas 4 semanas)
export function jugadoresEnRiesgo(sesiones: SesionResumen[], umbral = UMBRAL_RIESGO): EnRiesgo[] {
  const por = new Map<string, EnRiesgo>();
  for (const s of sesiones) {
    for (const [jid, m] of Object.entries(s.asistencia ?? {})) {
      if (!cuenta(m)) continue; // ausente por lesión: no cuenta
      const r = por.get(jid) ?? { jugadorId: jid, divisionId: s.divisionId, sesiones: 0, presentes: 0, porcentaje: 0, ultimoPresente: null };
      r.sesiones++;
      if (m.estado === "presente") {
        r.presentes++;
        if (!r.ultimoPresente || s.fecha > r.ultimoPresente) r.ultimoPresente = s.fecha;
      }
      por.set(jid, r);
    }
  }
  return [...por.values()]
    .map((r) => ({ ...r, porcentaje: pct(r) ?? 0 }))
    .filter((r) => r.sesiones >= MIN_SESIONES_RIESGO && r.porcentaje < umbral)
    .sort((a, b) => a.porcentaje - b.porcentaje || b.sesiones - a.sesiones);
}

export interface Pendiente {
  id: string;
  divisionId: string;
  fecha: string;
  hora: string;
  lugar: string;
}

// Entrenamientos programados de los últimos días (ya empezados) sin lista tomada
export function listasPendientes(
  horarios: Record<string, Horario[]>,
  tomadas: Set<string>,
  ahora: Date,
  dias = DIAS_PENDIENTES,
  libres: Record<string, DiasLibres> = {},
  temporadas: Record<string, TemporadasDivision> = {},
): Pendiente[] {
  const res: Pendiente[] = [];
  const hoy = fechaLocal(ahora);
  const horaAhora = `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`;
  for (let i = dias - 1; i >= 0; i--) {
    const dia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - i);
    const fecha = fechaLocal(dia);
    for (const [divisionId, hs] of Object.entries(horarios)) {
      if (sinActividad(libres[divisionId], temporadas[divisionId], fecha)) continue; // día libre o receso
      for (const h of entrenamientosDelDia(hs, dia)) {
        if (fecha === hoy && h.hora > horaAhora) continue; // todavía no empezó
        const id = idSesion(divisionId, fecha, h.hora);
        if (!tomadas.has(id)) res.push({ id, divisionId, fecha, hora: h.hora, lugar: h.lugar });
      }
    }
  }
  return res;
}

export interface ResumenEncuesta {
  fecha: string;
  bien: number;
  tocado: number;
  noEstoy: number;
  zonas: { zona: string; cantidad: number }[];
}

// Resultado de la encuesta más reciente (todas las divisiones de ese día)
export function resumenEncuesta(respuestas: { fecha: string; estado: EstadoEncuesta; zona?: string }[]): ResumenEncuesta | null {
  if (respuestas.length === 0) return null;
  const fecha = respuestas.reduce((m, r) => (r.fecha > m ? r.fecha : m), respuestas[0].fecha);
  const r: ResumenEncuesta = { fecha, bien: 0, tocado: 0, noEstoy: 0, zonas: [] };
  const zonas = new Map<string, number>();
  for (const x of respuestas.filter((x) => x.fecha === fecha)) {
    r[x.estado]++;
    if (x.zona) zonas.set(x.zona, (zonas.get(x.zona) ?? 0) + 1);
  }
  r.zonas = [...zonas].map(([zona, cantidad]) => ({ zona, cantidad })).sort((a, b) => b.cantidad - a.cantidad);
  return r;
}

// Sesiones de los últimos días donde puede haber presentes por QR: las programadas (aunque nadie
// haya abierto la lista todavía; incluye las de hoy) y las que ya existen (p. ej. sesiones extra).
export function sesionesDeLosUltimosDias(
  horarios: Record<string, Horario[]>,
  existentes: { id: string; divisionId: string; fecha: string }[],
  ahora: Date,
  dias = DIAS_PENDIENTES,
  libres: Record<string, DiasLibres> = {},
  temporadas: Record<string, TemporadasDivision> = {},
): { id: string; divisionId: string; fecha: string }[] {
  const desde = fechaLocal(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - (dias - 1)));
  const por = new Map<string, { id: string; divisionId: string; fecha: string }>();
  for (const s of existentes) if (s.fecha >= desde) por.set(s.id, { id: s.id, divisionId: s.divisionId, fecha: s.fecha });
  for (let i = dias - 1; i >= 0; i--) {
    const dia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - i);
    const fecha = fechaLocal(dia);
    for (const [divisionId, hs] of Object.entries(horarios)) {
      if (sinActividad(libres[divisionId], temporadas[divisionId], fecha)) continue; // día libre o receso
      for (const h of entrenamientosDelDia(hs, dia)) {
        const id = idSesion(divisionId, fecha, h.hora);
        if (!por.has(id)) por.set(id, { id, divisionId, fecha });
      }
    }
  }
  return [...por.values()];
}
