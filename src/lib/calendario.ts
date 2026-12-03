// Calendario por división: entrenamientos (de los horarios), partidos y días libres. Funciones puras.
// Los días libres viven en divisiones/{id}.diasLibres = { "AAAA-MM-DD": motivo }.

import { entrenamientosDelDia, type Horario } from "./horarios.ts";

export type DiasLibres = Record<string, string>; // { fecha: motivo ("" = sin motivo) }

export const MAX_MOTIVO = 60;

export const esLibre = (libres: DiasLibres | undefined, fecha: string) => !!libres && fecha in libres;

const dosDigitos = (n: number) => String(n).padStart(2, "0");
export const aFecha = (d: Date) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
export const deFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d);
};

// Entrenamientos de una fecha, salvo que sea día libre
export function entrenamientosDeFecha(horarios: Horario[], libres: DiasLibres | undefined, fecha: string): Horario[] {
  return esLibre(libres, fecha) ? [] : entrenamientosDelDia(horarios, deFecha(fecha));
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
