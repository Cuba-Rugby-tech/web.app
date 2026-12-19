// Calendario por división: entrenamientos (de los horarios), partidos y días libres. Funciones puras.
// Los días libres viven en divisiones/{id}.diasLibres = { "AAAA-MM-DD": motivo }.
// Inicio y fin de temporada por año: divisiones/{id}.temporadas = { "AAAA": { inicio, fin } }. Fuera del rango es
// receso (sin entrenamientos esperados). Sin dato para ese año = todo el año activo. Los partidos no se limitan.

import { entrenamientosDelDia, type Horario } from "./horarios.ts";

export type DiasLibres = Record<string, string>; // { fecha: motivo ("" = sin motivo) }

export const MAX_MOTIVO = 60;

export const esLibre = (libres: DiasLibres | undefined, fecha: string) => !!libres && fecha in libres;

export interface RangoTemporada {
  inicio: string; // AAAA-MM-DD
  fin: string; // AAAA-MM-DD
}
export type TemporadasDivision = Record<string, RangoTemporada>; // { "2027": { inicio, fin } }

// Receso: la fecha cae fuera del inicio–fin de la temporada de su año (si ese año tiene fechas cargadas)
export function enReceso(temporadas: TemporadasDivision | undefined, fecha: string) {
  const r = temporadas?.[fecha.slice(0, 4)];
  return !!r && (fecha < r.inicio || fecha > r.fin);
}

// Sin actividad: día libre o receso (no hay entrenamientos esperados)
export const sinActividad = (libres: DiasLibres | undefined, temporadas: TemporadasDivision | undefined, fecha: string) =>
  esLibre(libres, fecha) || enReceso(temporadas, fecha);

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
// Valida el rango de un año: ambas fechas del mismo año y el inicio antes o igual que el fin
export function validarRango(anio: string, r: RangoTemporada): string | null {
  if (!FECHA.test(r.inicio) || !FECHA.test(r.fin)) return "Elegí las dos fechas.";
  if (!r.inicio.startsWith(`${anio}-`) || !r.fin.startsWith(`${anio}-`)) return `Las fechas tienen que ser de ${anio}.`;
  if (r.inicio > r.fin) return "El inicio tiene que ser antes del fin.";
  return null;
}

const dosDigitos = (n: number) => String(n).padStart(2, "0");
export const aFecha = (d: Date) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
export const deFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d);
};

// Entrenamientos de una fecha, salvo que sea día libre o receso
export function entrenamientosDeFecha(
  horarios: Horario[],
  libres: DiasLibres | undefined,
  fecha: string,
  temporadas?: TemporadasDivision,
): Horario[] {
  return sinActividad(libres, temporadas, fecha) ? [] : entrenamientosDelDia(horarios, deFecha(fecha));
}

// Semanas del mes (de lunes a domingo); null = día de otro mes. mes: 1–12
export function semanasDelMes(anio: number, mes: number): (string | null)[][] {
  const primero = new Date(anio, mes - 1, 1);
  const dias = new Date(anio, mes, 0).getDate();
  const celdas: (string | null)[] = Array((primero.getDay() + 6) % 7).fill(null);
  for (let d = 1; d <= dias; d++) celdas.push(`${anio}-${dosDigitos(mes)}-${dosDigitos(d)}`);
  while (celdas.length % 7) celdas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}

export function validarMotivo(m: string): string | null {
  return m.trim().length > MAX_MOTIVO ? `El motivo puede tener hasta ${MAX_MOTIVO} caracteres.` : null;
}
