// Pase de año de los jugadores (12/2026): la categoría UAR sube un año por temporada y la división sale de ella.
// Así M22 (M20–M22) y M19 (M18–M19) mantienen a los que no terminaron; Mayores (Primera, Pre) queda igual.
import { divisionDeCategoriaUAR } from "./estructura.ts";

const ULTIMA_JUVENIL = 22; // después de M22 viene Mayores

// "M18" + 1 → "M19"; "M22" + 1 → "Mayores"; "Mayores" queda; lo desconocido → null (no se toca)
export function categoriaSiguiente(categoria: string, anios = 1): string | null {
  const c = categoria.trim();
  if (/^mayores$/i.test(c)) return "Mayores";
  const m = /^m(\d{1,2})$/i.exec(c);
  if (!m) return null;
  const n = Number(m[1]) + anios;
  return n > ULTIMA_JUVENIL ? "Mayores" : `M${n}`;
}

export interface JugadorPase {
  divisionActual: string;
  categoriaUAR?: string;
  categoriaAnio?: number; // año al que corresponde la categoría (sin dato: no se pasa, no se sabe de qué año es)
  equipoActual?: string | null;
}

export interface CambioPase {
  categoriaUAR: string;
  categoriaAnio: number;
  divisionActual: string;
  equipoActual: string | null;
}

// Qué le cambia al jugador para la temporada `anio`; null si no hay nada que hacer.
// Si cambia de división queda sin equipo; si no, conserva el suyo.
export function paseDe(j: JugadorPase, anio: number): CambioPase | null {
  // Sin categoriaAnio no se sabe de qué año es la categoría: no se adivina (12/2026 subió a todos un año de más)
  const desde = j.categoriaAnio;
  if (!j.categoriaUAR || desde === undefined || desde >= anio) return null;
  const categoria = categoriaSiguiente(j.categoriaUAR, anio - desde);
  if (!categoria) return null;
  const division = divisionDeCategoriaUAR(categoria) ?? j.divisionActual;
  const equipo = division === j.divisionActual ? (j.equipoActual ?? null) : null;
  return { categoriaUAR: categoria, categoriaAnio: anio, divisionActual: division, equipoActual: equipo };
}
