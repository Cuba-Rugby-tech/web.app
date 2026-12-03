// Presentismo: funciones puras (testeables sin Firebase). Ver docs/roadmap.md.
//  - Estados: presente · ausente · justificado (la justificada es informativa y cuenta como falta).
//  - % de asistencia = presentes ÷ sesiones (solo sesiones en las que el jugador fue marcado).

import { diaISO, entrenamientosDelDia, type Horario } from "./horarios.ts";

export type EstadoAsistencia = "presente" | "ausente" | "justificado";

export interface MarcaAsistencia {
  estado: EstadoAsistencia;
  motivo?: string;
}

export type Asistencia = Record<string, MarcaAsistencia>; // jugadorId → marca

export interface TotalesSesion {
  presentes: number;
  ausentes: number; // incluye justificados
  justificados: number;
  sinMarcar: number;
}

// Fecha local AAAA-MM-DD (no UTC: un entrenamiento a las 21:00 no puede caer al día siguiente)
export function fechaLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ID fijo de la sesión: abrir la misma sesión dos veces edita la misma, no duplica
export const idSesion = (divisionId: string, fecha: string, hora: string) =>
  `${divisionId}_${fecha}_${hora.replace(":", "-")}`;

export function totalesSesion(asistencia: Asistencia, jugadorIds: string[]): TotalesSesion {
  const t: TotalesSesion = { presentes: 0, ausentes: 0, justificados: 0, sinMarcar: 0 };
  for (const id of jugadorIds) {
    const e = asistencia[id]?.estado;
    if (e === "presente") t.presentes++;
    else if (e === "ausente") t.ausentes++;
    else if (e === "justificado") {
      t.ausentes++;
      t.justificados++;
    } else t.sinMarcar++;
  }
  return t;
}

export interface Delta {
  sesiones: number;
  presentes: number;
  justificados: number;
}

// Cambio en los totales de un jugador al pasar de un estado a otro (undefined = sin marcar)
export function deltaJugador(antes: EstadoAsistencia | undefined, despues: EstadoAsistencia | undefined): Delta {
  const valor = (e: EstadoAsistencia | undefined): Delta => ({
    sesiones: e ? 1 : 0,
    presentes: e === "presente" ? 1 : 0,
    justificados: e === "justificado" ? 1 : 0,
  });
  const a = valor(antes);
  const d = valor(despues);
  return { sesiones: d.sesiones - a.sesiones, presentes: d.presentes - a.presentes, justificados: d.justificados - a.justificados };
}

export const deltaVacio = (d: Delta) => d.sesiones === 0 && d.presentes === 0 && d.justificados === 0;

export function porcentaje(presentes: number, sesiones: number): number | null {
  return sesiones > 0 ? Math.round((presentes / sesiones) * 100) : null;
}

// Mes AAAA-MM de una fecha AAAA-MM-DD (para el desglose mensual)
export const mesDe = (fecha: string) => fecha.slice(0, 7);

// ---------- Presente por QR (etapa 2) ----------

// Divisiones con QR si el admin no lo configuró (de M17 en adelante)
export const DIVISIONES_QR_POR_DEFECTO = ["plantel", "m22", "m19", "m17"];

export const usaQR = (divisionId: string, qr?: boolean) => qr ?? DIVISIONES_QR_POR_DEFECTO.includes(divisionId);

// Se puede dar el presente desde 1 h antes hasta 2 h después del inicio
export const VENTANA_ANTES_MIN = 60;
export const VENTANA_DESPUES_MIN = 120;

const minutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

// Entrenamiento del día cuya ventana incluye "ahora" (el más cercano), o null
export function sesionEnVentana(horarios: Horario[], ahora: Date): Horario | null {
  const actual = ahora.getHours() * 60 + ahora.getMinutes();
  const posibles = entrenamientosDelDia(horarios, ahora).filter((h) => {
    const inicio = minutos(h.hora);
    return actual >= inicio - VENTANA_ANTES_MIN && actual <= inicio + VENTANA_DESPUES_MIN;
  });
  posibles.sort((a, b) => Math.abs(minutos(a.hora) - actual) - Math.abs(minutos(b.hora) - actual));
  return posibles[0] ?? null;
}

export type EstadoEncuesta = "bien" | "tocado" | "noEstoy";

export const OPCIONES_ENCUESTA: { estado: EstadoEncuesta; emoji: string; texto: string }[] = [
  { estado: "bien", emoji: "😀", texto: "Estoy bien" },
  { estado: "tocado", emoji: "😐", texto: "Tocado" },
  { estado: "noEstoy", emoji: "😣", texto: "No estoy" },
];

export const ZONAS_CUERPO = [
  "Cabeza / cuello",
  "Hombro",
  "Brazo / mano",
  "Espalda",
  "Cadera / ingle",
  "Muslo",
  "Rodilla",
  "Tobillo / pie",
  "Otra",
];

export interface Encuesta {
  estado: EstadoEncuesta;
  zona?: string;
}

// Mini encuesta: martes (post partido) y jueves (pre partido); el resto de los días, solo presente
export function preguntaEncuesta(fecha: Date): string | null {
  const dia = diaISO(fecha);
  if (dia === 2) return "¿Cómo terminaste el partido?";
  if (dia === 4) return "¿Cómo llegás al sábado?";
  return null;
}

export function encuestaValida(e: Encuesta | null, hayPregunta: boolean): boolean {
  if (!hayPregunta) return e === null;
  if (!e || !OPCIONES_ENCUESTA.some((o) => o.estado === e.estado)) return false;
  return e.estado === "bien" ? !e.zona : !!e.zona && ZONAS_CUERPO.includes(e.zona);
}

// ---------- Lista: orden y filtros ----------

export type Grupo = "forwards" | "backs";

// Forwards: puestos 1 a 8 · Backs: 9 a 15 · sin puesto: null
export function grupoDePuesto(numero: number | null | undefined): Grupo | null {
  if (!numero) return null;
  if (numero >= 1 && numero <= 8) return "forwards";
  if (numero >= 9 && numero <= 15) return "backs";
  return null;
}

// Primero los sin marcar, después ausentes / justificados y al final los presentes
// (manteniendo el orden alfabético dentro de cada grupo)
export function ordenarParaLista<T extends { id: string }>(jugadores: T[], asistencia: Asistencia): T[] {
  const rango = (id: string) => {
    const e = asistencia[id]?.estado;
    return e === "presente" ? 2 : e ? 1 : 0;
  };
  return [...jugadores].sort((a, b) => rango(a.id) - rango(b.id));
}
