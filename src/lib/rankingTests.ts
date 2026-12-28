// Ranking de tests físicos (autorizado por los admins 12/2026): por test, el mejor resultado de la temporada de cada
// jugador de la división. Lo ven los jugadores de la división (nombre, puesto y valor) y quienes ya ven los tests.
// Se guarda precalculado en testsRanking/{jugadorId} cuando el PF carga una jornada (no hay servidor).
// Las burbujas (camada, línea y puesto) son las mismas que el ranking de gimnasio.

import { lineaDe, type IdLinea } from "./ranking.ts";
import { TESTS, TESTS_VISIBLES, type PorFecha, type TestFisico, type TestId } from "./tests.ts";

export interface MarcaTest {
  valor: number;
  fecha: string;
}

export interface FilaRankingTests {
  jugadorId: string;
  divisionId: string;
  temporada: string;
  nombre: string;
  puesto: number | null;
  tests: Partial<Record<TestId, MarcaTest>>;
}

export interface PuestoRankingTest {
  pos: number; // empatados comparten posición
  jugadorId: string;
  nombre: string;
  puesto: number | null;
  marca: MarcaTest;
}

const esMejor = (t: Pick<TestFisico, "mejor">, a: number, b: number) => (t.mejor === "menos" ? a < b : a > b);

// Mejor resultado de un test en la temporada (fechas de ese año); null si no hay
export function mejorDeTemporada(t: Pick<TestFisico, "mejor">, porFecha: PorFecha | undefined, temporada: string): MarcaTest | null {
  let m: MarcaTest | null = null;
  for (const [fecha, valor] of Object.entries(porFecha ?? {})) {
    if (!fecha.startsWith(`${temporada}-`) || typeof valor !== "number") continue;
    if (!m || esMejor(t, valor, m.valor) || (valor === m.valor && fecha > m.fecha)) m = { valor, fecha };
  }
  return m;
}

// Mejores de la temporada de todos los tests de un jugador
export function marcasTests(resultados: Partial<Record<TestId, PorFecha>>, temporada: string): Partial<Record<TestId, MarcaTest>> {
  const out: Partial<Record<TestId, MarcaTest>> = {};
  for (const t of TESTS) {
    const m = mejorDeTemporada(t, resultados[t.id], temporada);
    if (m) out[t.id] = m;
  }
  return out;
}

export type FiltroRanking = { linea: IdLinea } | { puesto: number } | null;

// ---------- Comparación genérica (gimnasio y tests usan la misma pantalla) ----------

export interface MarcaComparable {
  valor: number;
  fecha: string;
  detalle?: string; // ej.: "130 kg × 5"
}

export interface FilaComparable {
  jugadorId: string;
  nombre: string;
  puesto: number | null;
  marcas: Record<string, MarcaComparable | undefined>;
}

export interface PuestoComparable {
  pos: number; // empatados comparten posición
  jugadorId: string;
  nombre: string;
  puesto: number | null;
  marca: MarcaComparable;
}

export const filtrar = (filas: FilaComparable[], filtro: FiltroRanking) =>
  !filtro ? filas : filas.filter((f) => ("linea" in filtro ? lineaDe(f.puesto)?.id === filtro.linea : f.puesto === filtro.puesto));

// Lista ordenada de una marca (lo mejor primero); con filtro, solo esa línea o ese número de puesto
export function rankingMarcas(filas: FilaComparable[], id: string, mejor: "mas" | "menos", filtro: FiltroRanking = null): PuestoComparable[] {
  const lista = filtrar(filas, filtro)
    .filter((f) => f.marcas?.[id])
    .map((f) => ({ jugadorId: f.jugadorId, nombre: f.nombre, puesto: f.puesto, marca: f.marcas[id]! }))
    .sort((a, b) => (mejor === "menos" ? a.marca.valor - b.marca.valor : b.marca.valor - a.marca.valor) || a.nombre.localeCompare(b.nombre, "es"));
  return lista.map((x, i) => ({
    ...x,
    pos: i > 0 && lista[i - 1].marca.valor === x.marca.valor ? lista.findIndex((y) => y.marca.valor === x.marca.valor) + 1 : i + 1,
  }));
}

export const comparablesDeTests = (filas: FilaRankingTests[]): FilaComparable[] =>
  filas.map((f) => ({ jugadorId: f.jugadorId, nombre: f.nombre, puesto: f.puesto, marcas: { ...f.tests } }));

// Lista ordenada de un test (lo mejor primero); con filtro, solo esa línea o ese número de puesto
export const rankingTest = (filas: FilaRankingTests[], t: Pick<TestFisico, "id" | "mejor">, filtro: FiltroRanking = null): PuestoRankingTest[] =>
  rankingMarcas(comparablesDeTests(filas), t.id, t.mejor, filtro) as PuestoRankingTest[];

// "Santiago López" → "Santiago L."
export const nombreCorto = (nombre: string) => {
  const ps = nombre.trim().split(/\s+/);
  return ps.length > 1 ? `${ps[0]} ${ps.at(-1)!.charAt(0)}.` : nombre;
};

// Tests con al menos un resultado (para elegir en la pantalla), en el orden de TESTS
export const testsConMarcas = (filas: FilaRankingTests[]) => TESTS_VISIBLES.filter((t) => filas.some((f) => f.tests?.[t.id]));
