// Semáforo de tests físicos (verde / amarillo / rojo) con los parámetros por perfil del área de preparación física
// (Excel "CUBA Parametros - Perfiles", 12/2026). Fuerza en "X PC" = 1RM / peso corporal. Bronco en segundos.
// Bordes (como el informe de Bronco del PF, 12/2026): "muy bueno" es estrictamente mejor que su límite y "pobre",
// estrictamente peor que el suyo; el valor justo en cualquiera de los dos límites es amarillo (ej.: 4:55 en Terceras).

import type { TestFisico, TestId } from "./tests.ts";

export type Color = "verde" | "amarillo" | "rojo";
export type GrupoSemaforo = "primeras" | "terceras" | "medios";

export const GRUPOS_SEMAFORO: { id: GrupoSemaforo; nombre: string; numeros: number[] }[] = [
  { id: "primeras", nombre: "Primeras y Segundas", numeros: [1, 2, 3, 4, 5] },
  { id: "terceras", nombre: "Terceras y Centros", numeros: [6, 7, 8, 12, 13] },
  { id: "medios", nombre: "Medios y Wingers", numeros: [9, 10, 11, 14, 15] },
];

export const grupoSemaforo = (puesto: number | null | undefined): GrupoSemaforo | null =>
  puesto == null ? null : (GRUPOS_SEMAFORO.find((g) => g.numeros.includes(puesto))?.id ?? null);

// verde: límite de "muy bueno"; rojo: límite de "pobre"
interface Limites {
  verde: number;
  rojo: number;
}
type Parametros = Partial<Record<TestId, Limites>>;

const FUERZA_PS: Parametros = {
  banca: { verde: 1.3, rojo: 1.2 },
  sentadilla: { verde: 1.7, rojo: 1.6 },
  pesoMuerto: { verde: 2.0, rojo: 1.8 },
  dominadas: { verde: 1.3, rojo: 1.2 },
};

const PS: Record<GrupoSemaforo, Parametros> = {
  primeras: { bronco: { verde: 320, rojo: 350 }, ...FUERZA_PS },
  terceras: { bronco: { verde: 295, rojo: 305 }, ...FUERZA_PS },
  medios: { bronco: { verde: 280, rojo: 295 }, ...FUERZA_PS },
};

const M19: Record<GrupoSemaforo, Parametros> = {
  primeras: {
    bronco: { verde: 320, rojo: 350 },
    banca: { verde: 1.2, rojo: 1.0 },
    sentadilla: { verde: 1.6, rojo: 1.3 },
    pesoMuerto: { verde: 1.5, rojo: 1.2 },
    dominadas: { verde: 1.3, rojo: 1.0 },
  },
  terceras: {
    bronco: { verde: 300, rojo: 320 },
    banca: { verde: 1.2, rojo: 1.0 },
    sentadilla: { verde: 1.5, rojo: 1.3 },
    pesoMuerto: { verde: 1.5, rojo: 1.3 },
    dominadas: { verde: 1.3, rojo: 1.0 },
  },
  medios: {
    bronco: { verde: 290, rojo: 310 },
    banca: { verde: 1.2, rojo: 1.1 },
    sentadilla: { verde: 1.5, rojo: 1.1 },
    pesoMuerto: { verde: 1.5, rojo: 1.1 },
    dominadas: { verde: 1.3, rojo: 1.0 },
  },
};

// M17: sin peso muerto
const M17: Record<GrupoSemaforo, Parametros> = {
  primeras: {
    bronco: { verde: 340, rojo: 370 },
    banca: { verde: 1.2, rojo: 1.0 },
    sentadilla: { verde: 1.5, rojo: 1.2 },
    dominadas: { verde: 1.3, rojo: 1.2 },
  },
  terceras: {
    bronco: { verde: 310, rojo: 330 },
    banca: { verde: 1.2, rojo: 1.0 },
    sentadilla: { verde: 1.5, rojo: 1.3 },
    dominadas: { verde: 1.3, rojo: 1.2 },
  },
  medios: {
    bronco: { verde: 300, rojo: 320 },
    banca: { verde: 1.2, rojo: 1.1 },
    sentadilla: { verde: 1.5, rojo: 1.1 },
    dominadas: { verde: 1.3, rojo: 1.2 },
  },
};

// Plantel y M22 usan los del Plantel superior; el resto de las divisiones, sin semáforo
const POR_DIVISION: Record<string, Record<GrupoSemaforo, Parametros>> = { plantel: PS, m22: PS, m19: M19, m17: M17 };

export const limitesDe = (divisionId: string, puesto: number | null | undefined, testId: TestId): Limites | null => {
  const g = grupoSemaforo(puesto);
  return (g && POR_DIVISION[divisionId]?.[g]?.[testId]) || null;
};

// ¿El test se mide en veces el peso corporal?
export const esXPC = (t: Pick<TestFisico, "unidad">) => t.unidad === "kg";

// Valor que se compara: el del test (bronco) o el 1RM / peso corporal (fuerza). null si falta el peso.
export function valorSemaforo(t: Pick<TestFisico, "unidad">, valor: number, pesoKg: number | null | undefined): number | null {
  if (!esXPC(t)) return valor;
  return typeof pesoKg === "number" && pesoKg > 0 ? valor / pesoKg : null;
}

// Color según el perfil; null si la división, el puesto o el test no tienen parámetros, o falta el peso
export function colorSemaforo(
  t: Pick<TestFisico, "id" | "mejor" | "unidad">,
  divisionId: string,
  puesto: number | null | undefined,
  valor: number,
  pesoKg?: number | null,
): Color | null {
  const l = limitesDe(divisionId, puesto, t.id);
  if (!l) return null;
  const v = valorSemaforo(t, valor, pesoKg);
  if (v === null) return null;
  const r = Math.round(v * 1000) / 1000; // evita errores de coma flotante en el límite
  if (t.mejor === "menos") return r < l.verde ? "verde" : r > l.rojo ? "rojo" : "amarillo";
  return r > l.verde ? "verde" : r < l.rojo ? "rojo" : "amarillo";
}

// Peso más cercano a la fecha del test (pesos: [{ fecha AAAA-MM-DD o AAAA-MM, kg }])
export function pesoCercano(pesos: { fecha: string; kg: number }[], fecha: string): number | null {
  const dia = (f: string) => Date.parse(f.length === 7 ? `${f}-15` : f);
  const d = dia(fecha);
  let mejor: { dif: number; kg: number } | null = null;
  for (const p of pesos) {
    if (!(p.kg > 0)) continue;
    const dif = Math.abs(dia(p.fecha) - d);
    if (Number.isNaN(dif)) continue;
    if (!mejor || dif < mejor.dif) mejor = { dif, kg: p.kg };
  }
  return mejor?.kg ?? null;
}

// ¿La división tiene parámetros para ese test (en algún grupo)?
export const tieneSemaforo = (divisionId: string, testId: TestId) =>
  GRUPOS_SEMAFORO.some((g) => !!POR_DIVISION[divisionId]?.[g.id]?.[testId]);

export const NOMBRE_COLOR: Record<Color, string> = { verde: "Muy bueno", amarillo: "Regular", rojo: "Pobre" };

// ---------- Estándar por perfil (validado 12/2026) ----------
// El estándar de cada jugador es el límite de "Muy bueno" de su división y su grupo de puesto: cumple = verde.
// limite: en segundos (Bronco) o en veces el peso corporal (fuerza); valor: en unidades del test (kg = límite × peso;
// null si falta el peso). null si la división, el puesto o el test no tienen parámetros (se usa el estándar manual).
export interface EstandarPerfil {
  grupo: GrupoSemaforo;
  limite: number;
  valor: number | null;
}

export function estandarPerfil(
  t: Pick<TestFisico, "id" | "unidad">,
  divisionId: string,
  puesto: number | null | undefined,
  pesoKg?: number | null,
): EstandarPerfil | null {
  const l = limitesDe(divisionId, puesto, t.id);
  const grupo = grupoSemaforo(puesto);
  if (!l || !grupo) return null;
  if (!esXPC(t)) return { grupo, limite: l.verde, valor: l.verde };
  const valor = typeof pesoKg === "number" && pesoKg > 0 ? Math.round(l.verde * pesoKg * 10) / 10 : null;
  return { grupo, limite: l.verde, valor };
}

export const nombreGrupoSemaforo = (g: GrupoSemaforo) => GRUPOS_SEMAFORO.find((x) => x.id === g)!.nombre;

// "1,3 X PC"
export const textoXPC = (v: number) => `${v.toLocaleString("es-AR", { maximumFractionDigits: 2 })} X PC`;
