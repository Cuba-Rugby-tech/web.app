// Resultados en vivo para las familias (sin login).
// Un link secreto por DIVISIÓN y DÍA (/resultados/?t=…) con todos los partidos de ese día: marcador, reloj y
// anotaciones minuto a minuto. El staff lo genera y lo pasa A MANO (la app no envía nada: regla de oro).
// El documento público resultados/{token} es una COPIA reducida de los partidos: nunca lleva nombres de jugadores,
// documentos, planilla, cambios, tarjetas ni lesiones. Lo actualiza el staff mientras carga el partido en vivo.
// Funciones puras (testeables sin Firebase).

import { marcador, type Evento, type Reloj } from "./partidoVivo.ts";
import { PUNTOS, type Anotacion, type Condicion, type EstadoPartido } from "./partidos.ts";

export const LARGO_TOKEN_RESULTADOS = 24;
export const MAX_PARTIDOS_DIA = 12;

// Anotación pública: solo tipo, lado y minuto (sin jugador)
export interface AnotacionPublica {
  tipo: Anotacion;
  equipo: "propio" | "rival";
  minuto: number;
}

// Un partido del día, tal como lo ven las familias
export interface PartidoPublico {
  equipo: string | null; // nombre del equipo (Primera, M15-A…)
  hora: string;
  rival: string;
  rivalId: string | null;
  condicion: Condicion;
  torneo: string | null;
  estado: EstadoPartido;
  reloj: Reloj | null;
  favor: number | null; // null = sin empezar ni resultado
  contra: number | null;
  anotaciones: AnotacionPublica[];
}

// Documento resultados/{token}
export interface LinkResultados {
  resultadosId: string; // {division}_{fecha}
  divisionId: string;
  temporada: string;
  fecha: string; // AAAA-MM-DD
  division: string; // nombre para mostrar
  partidos: Record<string, PartidoPublico>; // partidoId → partido
}

export const idResultados = (divisionId: string, fecha: string) => `${divisionId}_${fecha}`;

type PartidoBase = {
  id: string;
  equipoId?: string | null;
  fecha: string;
  hora: string;
  rival: string;
  rivalId?: string | null;
  condicion: Condicion;
  torneo?: string | null;
  estado: EstadoPartido;
  puntosFavor?: number | null;
  puntosContra?: number | null;
  reloj?: Reloj | null;
};

// Solo las anotaciones, sin jugador (las tarjetas, cambios y lesiones no salen del staff)
export function anotacionesPublicas(es: Evento[]): AnotacionPublica[] {
  return es
    .filter((e) => e.tipo in PUNTOS)
    .sort((a, b) => a.minuto - b.minuto || (a.momento ?? 0) - (b.momento ?? 0))
    .map((e) => ({ tipo: e.tipo as Anotacion, equipo: e.equipo, minuto: e.minuto }));
}

// Copia pública de un partido. eventos = undefined: no se cargaron (se conservan las anotaciones de antes).
export function partidoPublico(
  p: PartidoBase,
  nombreEquipo: (id: string | null | undefined) => string | undefined,
  eventos?: Evento[],
  antes?: PartidoPublico,
): PartidoPublico {
  const anotaciones = eventos ? anotacionesPublicas(eventos) : (antes?.anotaciones ?? []);
  const jugado = p.estado === "jugado" && p.puntosFavor != null && p.puntosContra != null;
  const conEventos = eventos ? eventos.length > 0 || (p.reloj?.marcas.length ?? 0) > 0 : false;
  let favor: number | null = antes?.favor ?? null;
  let contra: number | null = antes?.contra ?? null;
  if (jugado) {
    favor = p.puntosFavor!;
    contra = p.puntosContra!;
  } else if (eventos) {
    const m = marcador(eventos);
    favor = conEventos ? m.propio : null;
    contra = conEventos ? m.rival : null;
  }
  return {
    equipo: nombreEquipo(p.equipoId) ?? null,
    hora: p.hora,
    rival: p.rival,
    rivalId: p.rivalId ?? null,
    condicion: p.condicion,
    torneo: p.torneo ?? null,
    estado: p.estado,
    reloj: p.reloj ?? null,
    favor,
    contra,
    anotaciones,
  };
}

// Todos los partidos del día (sin eventos: conserva marcador y anotaciones que ya publicó el partido en vivo)
export function partidosDelDiaPublicos(
  partidosDelDia: PartidoBase[],
  nombreEquipo: (id: string | null | undefined) => string | undefined,
  actuales: Record<string, PartidoPublico> = {},
): Record<string, PartidoPublico> {
  return Object.fromEntries(
    [...partidosDelDia]
      .sort((a, b) => a.hora.localeCompare(b.hora))
      .slice(0, MAX_PARTIDOS_DIA)
      .map((p) => [p.id, partidoPublico(p, nombreEquipo, undefined, actuales[p.id])]),
  );
}

export const mismoPartidoPublico = (a: PartidoPublico | undefined, b: PartidoPublico) => JSON.stringify(a) === JSON.stringify(b);

// Lo que ve la familia en la tarjeta del partido
export type FasePublica = "porJugar" | "jugando" | "entretiempo" | "final" | "suspendido";

export function fasePublica(p: Pick<PartidoPublico, "estado" | "reloj">): FasePublica {
  if (p.estado === "suspendido") return "suspendido";
  if (p.estado === "jugado") return "final";
  const n = p.reloj?.marcas.length ?? 0;
  if (n === 0) return "porJugar";
  if (n >= 4) return "final";
  return n % 2 === 1 ? "jugando" : "entretiempo";
}

// Orden de la lista: primero los que se están jugando, después por jugar, y al final los terminados
export function ordenPublico(ps: Record<string, PartidoPublico>): [string, PartidoPublico][] {
  const peso: Record<FasePublica, number> = { jugando: 0, entretiempo: 0, porJugar: 1, final: 2, suspendido: 3 };
  return Object.entries(ps).sort(
    ([, a], [, b]) => peso[fasePublica(a)] - peso[fasePublica(b)] || a.hora.localeCompare(b.hora),
  );
}
