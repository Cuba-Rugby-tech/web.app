// Partido en vivo: reloj, eventos, marcador, quién está en cancha, minutos jugados y bonus URBA.
// Funciones puras (testeables sin Firebase). Modelo tomado de la Ficha de Partido (eventos por separado,
// varias personas cargando a la vez). Ver docs/roadmap.md.

import { PUNTOS, TITULARES, type Anotacion, type LineaPlanilla, type Planilla } from "./partidos.ts";

export type TipoEvento = Anotacion | "amarilla" | "roja" | "cambio" | "lesion";
export type Lado = "propio" | "rival";

export interface Evento {
  id: string;
  tipo: TipoEvento;
  equipo: Lado;
  jugadorId?: string | null; // autor; en un cambio, el que sale
  entraId?: string | null; // en un cambio, el que entra
  periodo: number; // 1 = 1T, 2 = 2T
  minuto: number; // minuto de juego (el 2T sigue: 40 + n)
  momento?: number; // ms (para ordenar los del mismo minuto)
}

// Reloj: marcas = [inicio 1T, fin 1T, inicio 2T, fin 2T] en ms
export interface Reloj {
  duracion: number; // minutos por tiempo
  marcas: number[];
}

export const TIEMPOS = 2;
export const MINUTOS_AMARILLA = 10;
export const DURACIONES = [30, 35, 40];

export const TEXTO_EVENTO: Record<TipoEvento, string> = {
  tries: "Try",
  conversiones: "Conversión",
  penales: "Penal",
  drops: "Drop",
  amarilla: "Amarilla",
  roja: "Roja",
  cambio: "Cambio",
  lesion: "Lesión",
};

export type EstadoReloj = "previa" | "jugando" | "entretiempo" | "terminado";

export function estadoReloj(r?: Reloj | null): { estado: EstadoReloj; periodo: number } {
  const n = r?.marcas.length ?? 0;
  if (n === 0) return { estado: "previa", periodo: 1 };
  if (n >= TIEMPOS * 2) return { estado: "terminado", periodo: TIEMPOS };
  return n % 2 === 1 ? { estado: "jugando", periodo: (n + 1) / 2 } : { estado: "entretiempo", periodo: n / 2 };
}

// Tiempo transcurrido del período en curso (ms) y minuto de juego
export function tiempoDeJuego(r: Reloj | null | undefined, ahora: number): { periodo: number; ms: number; minuto: number } {
  const { estado, periodo } = estadoReloj(r);
  const duracion = r?.duracion ?? 40;
  const base = (periodo - 1) * duracion;
  if (!r || estado === "previa") return { periodo: 1, ms: 0, minuto: 0 };
  const inicio = r.marcas[(periodo - 1) * 2];
  const fin = estado === "jugando" ? ahora : r.marcas[(periodo - 1) * 2 + 1];
  const ms = Math.max(0, fin - inicio);
  return { periodo, ms, minuto: base + Math.floor(ms / 60000) };
}

export const reloj = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

const ordenar = (es: Evento[]) => [...es].sort((a, b) => a.minuto - b.minuto || (a.momento ?? 0) - (b.momento ?? 0));

export function marcador(es: Evento[]) {
  const m = { propio: 0, rival: 0, triesPropio: 0, triesRival: 0 };
  for (const e of es) {
    if (!(e.tipo in PUNTOS)) continue;
    const pts = PUNTOS[e.tipo as Anotacion];
    if (e.equipo === "propio") m.propio += pts;
    else m.rival += pts;
    if (e.tipo === "tries" && e.equipo === "propio") m.triesPropio++;
    if (e.tipo === "tries" && e.equipo === "rival") m.triesRival++;
  }
  return m;
}

// Quiénes están en cancha (titulares, cambios y rojas; las amarillas cumplen afuera aparte)
export function enCancha(p: Planilla, es: Evento[]): Set<string> {
  const c = new Set(Object.keys(p).filter((jid) => p[jid].camiseta <= TITULARES));
  for (const e of ordenar(es)) {
    if (e.equipo !== "propio") continue;
    if (e.tipo === "cambio") {
      if (e.jugadorId) c.delete(e.jugadorId);
      if (e.entraId) c.add(e.entraId);
    }
    if (e.tipo === "roja" && e.jugadorId) c.delete(e.jugadorId);
  }
  return c;
}

// Amarillas que todavía se cumplen: { jugadorId, vuelve (minuto de juego) }
export function amarillasActivas(es: Evento[], minuto: number) {
  return es
    .filter((e) => e.equipo === "propio" && e.tipo === "amarilla" && e.jugadorId && minuto < e.minuto + MINUTOS_AMARILLA)
    .map((e) => ({ jugadorId: e.jugadorId!, vuelve: e.minuto + MINUTOS_AMARILLA }));
}

// Minutos jugados por jugador: titulares desde el 0, cambios y rojas cortan; fin = duración total
export function minutosJugados(p: Planilla, es: Evento[], duracion: number): Record<string, number> {
  const total = duracion * TIEMPOS;
  const desde = new Map<string, number>();
  const min: Record<string, number> = {};
  for (const jid of Object.keys(p)) if (p[jid].camiseta <= TITULARES) desde.set(jid, 0);
  const sale = (jid: string, m: number) => {
    if (!desde.has(jid)) return;
    min[jid] = (min[jid] ?? 0) + Math.max(0, Math.min(m, total) - desde.get(jid)!);
    desde.delete(jid);
  };
  for (const e of ordenar(es)) {
    if (e.equipo !== "propio") continue;
    if (e.tipo === "cambio") {
      if (e.jugadorId) sale(e.jugadorId, e.minuto);
      if (e.entraId && !desde.has(e.entraId)) desde.set(e.entraId, Math.min(e.minuto, total));
    }
    if (e.tipo === "roja" && e.jugadorId) sale(e.jugadorId, e.minuto);
  }
  for (const jid of [...desde.keys()]) sale(jid, total);
  return min;
}

// Bonus URBA. Ofensivo: 3 tries o más que el rival. Defensivo: perder por 7 puntos o menos.
export const DIFERENCIA_TRIES_BONUS = 3;
export const DIFERENCIA_PUNTOS_BONUS = 7;
export function bonus(m: ReturnType<typeof marcador>) {
  return {
    ofensivo: m.triesPropio - m.triesRival >= DIFERENCIA_TRIES_BONUS,
    defensivo: m.propio < m.rival && m.rival - m.propio <= DIFERENCIA_PUNTOS_BONUS,
  };
}

// Planilla final: estadísticas de cada jugador, quién entró y minutos jugados
export function planillaFinal(p: Planilla, es: Evento[], duracion: number): Planilla {
  const mins = minutosJugados(p, es, duracion);
  const entraron = new Set(es.filter((e) => e.equipo === "propio" && e.tipo === "cambio" && e.entraId).map((e) => e.entraId!));
  const nueva: Planilla = {};
  for (const [jid, l] of Object.entries(p)) {
    const linea: LineaPlanilla = { camiseta: l.camiseta };
    if (l.camiseta > TITULARES) linea.entro = entraron.has(jid);
    for (const e of es) {
      if (e.equipo !== "propio" || e.jugadorId !== jid) continue;
      if (e.tipo in PUNTOS) linea[e.tipo as Anotacion] = (linea[e.tipo as Anotacion] ?? 0) + 1;
      if (e.tipo === "amarilla") linea.amarilla = (linea.amarilla ?? 0) + 1;
      if (e.tipo === "roja") linea.roja = 1;
    }
    linea.minutos = mins[jid] ?? 0;
    nueva[jid] = linea;
  }
  return nueva;
}
