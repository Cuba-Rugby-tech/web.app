// Horarios de entrenamiento por división (divisiones/{id}.horarios). Funciones puras, testeables.

export interface Horario {
  dia: number; // 1 = lunes … 7 = domingo (ISO)
  hora: string; // "HH:MM"
  lugar: string;
}

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const nombreDia = (dia: number) => DIAS[dia - 1] ?? "?";

// Sugerencias de lugares (sedes del club); se puede escribir otro
export const LUGARES_SUGERIDOS = [
  "Villa de Mayo · Cancha principal",
  "Villa de Mayo · Cancha Dumas",
  "Villa de Mayo · Cancha Bernie Miguens",
  "Villa de Mayo · Gimnasio",
  "Sede Viamonte · Gimnasio",
  "Sede Palermo",
];

export function horarioValido(h: Horario): string | null {
  if (!Number.isInteger(h.dia) || h.dia < 1 || h.dia > 7) return "Elegí el día";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h.hora)) return "Hora inválida (HH:MM)";
  if (!h.lugar.trim()) return "Completá el lugar";
  return null;
}

export function ordenarHorarios(hs: Horario[]): Horario[] {
  return [...hs].sort((a, b) => a.dia - b.dia || a.hora.localeCompare(b.hora));
}

// Día ISO (1 = lunes … 7 = domingo) de una fecha
export const diaISO = (fecha: Date) => fecha.getDay() || 7;

// Entrenamientos programados para una fecha
export function entrenamientosDelDia(hs: Horario[], fecha: Date): Horario[] {
  return ordenarHorarios(hs.filter((h) => h.dia === diaISO(fecha)));
}

export const textoHorario = (h: Horario) => `${nombreDia(h.dia)} ${h.hora} · ${h.lugar}`;
