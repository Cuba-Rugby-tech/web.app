// Ranking de gimnasio (12/2026, autorizado por los admins): por ejercicio, el mejor 1RM estimado de la temporada
// de cada jugador. Lo ven los jugadores de la división (solo nombre y valores) y quienes ya ven el gimnasio.
// Dos listas: la camada (división) y los pares por línea (según el puesto).

import { epley, lineasDeAviso, type AvisoGimnasio, type LineaHecha, type SesionGimnasio } from "./gimnasio.ts";

export interface Marca {
  rm: number; // 1RM estimado (Epley)
  kg: number;
  reps: number;
  fecha: string;
}

export type Marcas = Record<string, Marca>; // { ejercicioId: mejor marca }

export interface FilaRanking {
  jugadorId: string;
  divisionId: string;
  temporada: string;
  nombre: string;
  puesto: number | null;
  ejercicios: Marcas;
}

export const MAX_EJERCICIOS_RANKING = 60;

export type IdLinea = "primera" | "segunda" | "tercera" | "medios" | "centros" | "backtres";
export const LINEAS: { id: IdLinea; texto: string; puestos: number[] }[] = [
  { id: "primera", texto: "Primera línea", puestos: [1, 2, 3] },
  { id: "segunda", texto: "Segunda línea", puestos: [4, 5] },
  { id: "tercera", texto: "Tercera línea", puestos: [6, 7, 8] },
  { id: "medios", texto: "Medios", puestos: [9, 10] },
  { id: "centros", texto: "Centros", puestos: [12, 13] },
  { id: "backtres", texto: "Back tres", puestos: [11, 14, 15] },
];

export const lineaDe = (puesto: number | null | undefined) =>
  puesto == null ? null : (LINEAS.find((l) => l.puestos.includes(puesto)) ?? null);

const mejor = (a: Marca | undefined, b: Marca) =>
  !a || b.rm > a.rm || (b.rm === a.rm && b.fecha > a.fecha) ? b : a;

// Mejores marcas de un conjunto de líneas hechas (solo con kg y de 1 a 10 repeticiones)
export function marcasDeLineas(lineas: LineaHecha[], fecha: string, previas: Marcas = {}): Marcas {
  const m: Marcas = { ...previas };
  for (const l of lineas) {
    if (l.kg === null || l.series < 1) continue;
    const rm = epley(l.kg, l.reps);
    if (rm === null) continue;
    m[l.ejercicioId] = mejor(m[l.ejercicioId], { rm, kg: l.kg, reps: l.reps, fecha });
  }
  return m;
}

// Une dos conjuntos quedándose con la mejor marca de cada ejercicio
export function combinarMarcas(a: Marcas, b: Marcas): Marcas {
  const m: Marcas = { ...a };
  for (const [id, x] of Object.entries(b)) m[id] = mejor(m[id], x);
  return m;
}

// Marcas de la temporada de cada jugador desde las sesiones del PF y los avisos con series
export function marcasDeTemporada(
  sesiones: Pick<SesionGimnasio, "fecha" | "registros">[],
  avisos: Pick<AvisoGimnasio, "jugadorId" | "fecha" | "ejercicios">[],
  temporada: string,
): Record<string, Marcas> {
  const r: Record<string, Marcas> = {};
  for (const s of sesiones) {
    if (!s.fecha.startsWith(`${temporada}-`)) continue;
    for (const [jid, reg] of Object.entries(s.registros ?? {}))
      r[jid] = marcasDeLineas(reg.ejercicios ?? [], s.fecha, r[jid]);
  }
  for (const a of avisos) {
    if (!a.fecha.startsWith(`${temporada}-`) || !a.ejercicios?.length) continue;
    r[a.jugadorId] = marcasDeLineas(lineasDeAviso(a), a.fecha, r[a.jugadorId]);
  }
  return r;
}

export interface PuestoRanking {
  pos: number; // empatados comparten posición
  jugadorId: string;
  nombre: string;
  puesto: number | null;
  marca: Marca;
}

// Lista ordenada de un ejercicio (de mayor a menor 1RM estimado); con `linea`, solo esos puestos
export function ranking(filas: FilaRanking[], ejercicioId: string, linea?: IdLinea | null): PuestoRanking[] {
  const lista = filas
    .filter((f) => f.ejercicios?.[ejercicioId] && (!linea || lineaDe(f.puesto)?.id === linea))
    .map((f) => ({ jugadorId: f.jugadorId, nombre: f.nombre, puesto: f.puesto, marca: f.ejercicios[ejercicioId] }))
    .sort((a, b) => b.marca.rm - a.marca.rm || a.nombre.localeCompare(b.nombre, "es"));
  return lista.map((x, i) => ({
    ...x,
    pos: i > 0 && lista[i - 1].marca.rm === x.marca.rm ? lista.findIndex((y) => y.marca.rm === x.marca.rm) + 1 : i + 1,
  }));
}

// Ejercicios con al menos una marca (para elegir en la pantalla)
export const ejerciciosConMarcas = (filas: FilaRanking[]) =>
  [...new Set(filas.flatMap((f) => Object.keys(f.ejercicios ?? {})))];
