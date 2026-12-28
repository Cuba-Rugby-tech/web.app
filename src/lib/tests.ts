// Tests físicos: catálogo y cálculos puros (testeables sin Firebase). Ver docs/roadmap.md.

import { colorSemaforo, esXPC, estandarPerfil } from "./semaforoTests.ts";

// Cargan tests: preparador físico, coordinación y admin (igual que cargaTests() en firestore.rules)
export const cargaTests = (p: { rol: string } | null | undefined) => !!p && ["preparador", "coordinacion", "admin"].includes(p.rol);
// Consultan tests y gimnasio (igual que veTests() en firestore.rules; staff, manager y AT, solo sus divisiones)
export const veTests = (p: { rol: string } | null | undefined) =>
  cargaTests(p) || ["staff", "manager", "at", "medico"].includes(p?.rol ?? "");

export type TestId = "bronco" | "yoyo" | "sprint10" | "sprint40" | "cmj" | "sentadilla" | "banca" | "pesoMuerto" | "dominadas";

export interface TestFisico {
  id: TestId;
  nombre: string;
  unidad: string;
  mejor: "menos" | "mas"; // menos = menor es mejor (tiempos)
  tiempo?: boolean; // se carga y muestra como m:ss (se guarda en segundos)
  decimales: number;
  ayuda: string; // ejemplo para el campo
  oculto?: boolean; // no se mide por ahora: no se muestra (los datos cargados se conservan)
}

// Catálogo (igual que testValido() en firestore.rules). Se miden los del Excel de parámetros del PF (12/2026);
// el resto queda oculto. Dominadas: peso total (corporal + lastre).
export const TESTS: TestFisico[] = [
  { id: "bronco", nombre: "Bronco", unidad: "min:seg", mejor: "menos", tiempo: true, decimales: 0, ayuda: "4:55" },
  { id: "banca", nombre: "Press plano 1RM", unidad: "kg", mejor: "mas", decimales: 1, ayuda: "100" },
  { id: "sentadilla", nombre: "Sentadilla 1RM", unidad: "kg", mejor: "mas", decimales: 1, ayuda: "140" },
  { id: "pesoMuerto", nombre: "Peso muerto 1RM", unidad: "kg", mejor: "mas", decimales: 1, ayuda: "180" },
  { id: "dominadas", nombre: "Dominadas 1RM (peso total)", unidad: "kg", mejor: "mas", decimales: 1, ayuda: "120" },
  { id: "yoyo", nombre: "Yo-Yo IR1", unidad: "m", mejor: "mas", decimales: 0, ayuda: "1640", oculto: true },
  { id: "sprint10", nombre: "Sprint 10 m", unidad: "s", mejor: "menos", decimales: 2, ayuda: "1,78", oculto: true },
  { id: "sprint40", nombre: "Sprint 40 m", unidad: "s", mejor: "menos", decimales: 2, ayuda: "5,32", oculto: true },
  { id: "cmj", nombre: "Salto CMJ", unidad: "cm", mejor: "mas", decimales: 1, ayuda: "42,5", oculto: true },
];

// Los que se muestran en pantalla
export const TESTS_VISIBLES = TESTS.filter((t) => !t.oculto);

export const testPorId = (id: string): TestFisico | undefined => TESTS.find((t) => t.id === id);

export const MESES_AL_DIA = 3; // un test cuenta "al día" si es de los últimos 3 meses

// Texto ingresado → número (tiempos "m:ss" en segundos; acepta coma decimal). null si es inválido o vacío.
export function leerValor(test: TestFisico, texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!t) return null;
  if (test.tiempo) {
    const m = /^(\d{1,2}):([0-5]\d)$/.exec(t);
    if (!m) return null;
    const s = Number(m[1]) * 60 + Number(m[2]);
    return s > 0 ? s : null;
  }
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? Math.round(n * 10 ** test.decimales) / 10 ** test.decimales : null;
}

export function formatoValor(test: TestFisico, v: number): string {
  if (test.tiempo) {
    const s = Math.round(v);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  return v.toLocaleString("es-AR", { maximumFractionDigits: test.decimales });
}

export const conUnidad = (test: TestFisico, v: number) => (test.tiempo ? formatoValor(test, v) : `${formatoValor(test, v)} ${test.unidad}`);

export const esMejor = (test: TestFisico, a: number, b: number) => (test.mejor === "menos" ? a < b : a > b);

// Resultados de un jugador en un test: { "AAAA-MM-DD": valor }
export type PorFecha = Record<string, number>;

export interface Resumen {
  ultimo: { fecha: string; valor: number };
  anterior: { fecha: string; valor: number } | null;
  mejor: { fecha: string; valor: number };
  cantidad: number;
}

export function resumenTest(test: TestFisico, porFecha: PorFecha | undefined): Resumen | null {
  const xs = Object.entries(porFecha ?? {})
    .filter(([, v]) => typeof v === "number")
    .map(([fecha, valor]) => ({ fecha, valor }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (xs.length === 0) return null;
  const mejor = xs.reduce((m, x) => (esMejor(test, x.valor, m.valor) ? x : m), xs[0]);
  return { ultimo: xs[xs.length - 1], anterior: xs.length > 1 ? xs[xs.length - 2] : null, mejor, cantidad: xs.length };
}

// Mejora (+) o empeora (−) respecto del anterior, en la dirección del test
export function mejora(test: TestFisico, r: Resumen): number | null {
  if (!r.anterior) return null;
  const d = r.ultimo.valor - r.anterior.valor;
  return test.mejor === "menos" ? -d : d;
}

// ¿Cumple el estándar de la división? (null si no hay estándar)
export function cumpleEstandar(test: TestFisico, valor: number, estandar?: number | null): boolean | null {
  if (typeof estandar !== "number") return null;
  return test.mejor === "menos" ? valor <= estandar : valor >= estandar;
}

// ¿El último test es de los últimos N meses?
export function alDia(fecha: string, hoy: string, meses = MESES_AL_DIA): boolean {
  const [a, m, d] = hoy.split("-").map(Number);
  const limite = new Date(Date.UTC(a, m - 1 - meses, d)).toISOString().slice(0, 10);
  return fecha >= limite;
}

export const idJornada = (divisionId: string, fecha: string, testId: TestId) => `${divisionId}_${fecha}_${testId}`;

// ---------- Resumen para el Inicio (se calcula en el navegador: jugadores activos + sus resultados) ----------

export interface FilaTestInicio {
  jugadorId: string;
  divisionId: string; // división actual del jugador
  ultimo: { fecha: string; valor: number } | null;
  alDia: boolean; // último test dentro de los últimos MESES_AL_DIA meses
  estandar: number | null; // el de su puesto o, si no hay, el de su división
  debajo: boolean; // al día y no cumple el estándar
}

export interface ResumenTestInicio {
  filas: FilaTestInicio[];
  total: number; // jugadores activos
  alDia: number;
  debajo: number;
  promedio: number | null; // de los últimos resultados al día
}

export function resumenTestInicio(
  test: TestFisico,
  jugadores: { id: string; divisionId: string; puestoNumero?: number | null }[],
  resultados: Record<string, Partial<Record<TestId, PorFecha>> | undefined>,
  estandares: Record<string, Partial<Record<TestId, number>> | undefined>,
  hoy: string,
  porPuesto: Record<string, EstandaresPuesto | undefined> = {},
): ResumenTestInicio {
  const filas = jugadores.map((j): FilaTestInicio => {
    const r = resumenTest(test, resultados[j.id]?.[test.id]);
    const ultimo = r?.ultimo ?? null;
    const alDiaJ = !!ultimo && alDia(ultimo.fecha, hoy);
    // Bronco con parámetros por perfil: el estándar es el límite de "Muy bueno" (en el Inicio, la fuerza sigue con el
    // estándar manual porque haría falta el peso de cada jugador)
    const perfil = esXPC(test) ? null : estandarPerfil(test, j.divisionId, j.puestoNumero);
    if (perfil) {
      const color = ultimo ? colorSemaforo(test, j.divisionId, j.puestoNumero, ultimo.valor) : null;
      return { jugadorId: j.id, divisionId: j.divisionId, ultimo, alDia: alDiaJ, estandar: perfil.valor, debajo: alDiaJ && color !== "verde" };
    }
    const estandar = estandarDe(test.id, estandares[j.divisionId], porPuesto[j.divisionId], j.puestoNumero ?? null);
    return { jugadorId: j.id, divisionId: j.divisionId, ultimo, alDia: alDiaJ, estandar, debajo: alDiaJ && cumpleEstandar(test, ultimo!.valor, estandar) === false };
  });
  const alDiaXs = filas.filter((f) => f.alDia);
  return {
    filas,
    total: filas.length,
    alDia: alDiaXs.length,
    debajo: filas.filter((f) => f.debajo).length,
    promedio: alDiaXs.length ? alDiaXs.reduce((s, f) => s + f.ultimo!.valor, 0) / alDiaXs.length : null,
  };
}

// ---------- Filtro por puesto ----------
// Forwards / Backs y grupos por línea. "Primera línea" sin número entra en Pilares y Hooker.
// Sin puesto: solo aparece en "Todos".

export type GrupoPuesto = "forwards" | "backs" | "pilares" | "hooker" | "segunda" | "tercera" | "medio" | "apertura" | "centros" | "back3";

export const GRUPOS_PUESTO: { id: GrupoPuesto; nombre: string; numeros: number[] }[] = [
  { id: "forwards", nombre: "Forwards", numeros: [1, 2, 3, 4, 5, 6, 7, 8] },
  { id: "backs", nombre: "Backs", numeros: [9, 10, 11, 12, 13, 14, 15] },
  { id: "pilares", nombre: "Pilares", numeros: [1, 3] },
  { id: "hooker", nombre: "Hooker", numeros: [2] },
  { id: "segunda", nombre: "2ª línea", numeros: [4, 5] },
  { id: "tercera", nombre: "3ª línea", numeros: [6, 7, 8] },
  { id: "medio", nombre: "Medio scrum", numeros: [9] },
  { id: "apertura", nombre: "Apertura", numeros: [10] },
  { id: "centros", nombre: "Centros", numeros: [12, 13] },
  { id: "back3", nombre: "Back 3", numeros: [11, 14, 15] },
];

export function enGrupoPuesto(j: { puestoNumero: number | null; puestoNombre: string }, grupo: GrupoPuesto | ""): boolean {
  if (!grupo) return true;
  if (j.puestoNumero !== null) return GRUPOS_PUESTO.find((g) => g.id === grupo)!.numeros.includes(j.puestoNumero);
  return /primera l[ií]nea/i.test(j.puestoNombre ?? "") && ["forwards", "pilares", "hooker"].includes(grupo);
}

// ---------- Estándar por puesto ----------
// El PF puede cargar un estándar por grupo de línea (no Forwards / Backs, que se superponen).
// Cada jugador se compara con el de su puesto; si no hay (o no tiene número de puesto), con el de la división.

export const GRUPOS_LINEA = GRUPOS_PUESTO.filter((g) => g.id !== "forwards" && g.id !== "backs");
export const esGrupoLinea = (g: GrupoPuesto | ""): boolean => GRUPOS_LINEA.some((x) => x.id === g);

export type EstandaresPuesto = Partial<Record<TestId, Partial<Record<GrupoPuesto, number>>>>;

export function grupoLinea(puestoNumero: number | null): GrupoPuesto | null {
  if (puestoNumero === null) return null;
  return GRUPOS_LINEA.find((g) => g.numeros.includes(puestoNumero))?.id ?? null;
}

export function estandarDe(
  testId: TestId,
  valores: Partial<Record<TestId, number>> | undefined,
  porPuesto: EstandaresPuesto | undefined,
  puestoNumero: number | null,
): number | null {
  const g = grupoLinea(puestoNumero);
  const p = g ? porPuesto?.[testId]?.[g] : undefined;
  return typeof p === "number" ? p : (valores?.[testId] ?? null);
}
