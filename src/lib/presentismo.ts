// Presentismo: funciones puras (testeables sin Firebase). Ver docs/roadmap.md.
//  - Estados: presente · ausente · justificado (la justificada es informativa y cuenta como falta).
//  - Justificado por lesión (lesion: true): no cuenta, ni como presente ni como falta.
//  - % de asistencia = presentes ÷ sesiones (solo sesiones en las que el jugador fue marcado y que cuentan).

import { diaISO, entrenamientosDelDia, type Horario } from "./horarios.ts";

export type EstadoAsistencia = "presente" | "ausente" | "justificado";

export interface MarcaAsistencia {
  estado: EstadoAsistencia;
  motivo?: string;
  lesion?: boolean; // solo con "justificado": ausente por lesión, no cuenta para el %
}

export const MOTIVO_LESION = "Lesión";

// ¿La marca cuenta para el % de asistencia?
export const cuenta = (m: MarcaAsistencia | undefined) => !!m && !(m.estado === "justificado" && m.lesion);

export type Asistencia = Record<string, MarcaAsistencia>; // jugadorId → marca

export interface TotalesSesion {
  presentes: number;
  ausentes: number; // incluye justificados (no los lesionados)
  justificados: number;
  lesionados: number; // justificados por lesión: no cuentan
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
  const t: TotalesSesion = { presentes: 0, ausentes: 0, justificados: 0, lesionados: 0, sinMarcar: 0 };
  for (const id of jugadorIds) {
    const m = asistencia[id];
    const e = m?.estado;
    if (m && !cuenta(m)) t.lesionados++;
    else if (e === "presente") t.presentes++;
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

// Cambio en los totales de un jugador al pasar de una marca a otra (undefined = sin marcar).
// Acepta el estado solo o la marca completa (con lesion: true no cuenta).
type Entrada = EstadoAsistencia | MarcaAsistencia | undefined;
export function deltaJugador(antes: Entrada, despues: Entrada): Delta {
  const valor = (x: Entrada): Delta => {
    const m = typeof x === "string" ? { estado: x } : x;
    if (!cuenta(m)) return { sesiones: 0, presentes: 0, justificados: 0 };
    return { sesiones: 1, presentes: m!.estado === "presente" ? 1 : 0, justificados: m!.estado === "justificado" ? 1 : 0 };
  };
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

// Mini encuesta en cada presente por QR: martes (post partido), jueves (pre partido) y el resto de los días, general
export function preguntaEncuesta(fecha: Date): string {
  const dia = diaISO(fecha);
  if (dia === 2) return "¿Cómo terminaste el partido?";
  if (dia === 4) return "¿Cómo llegás al sábado?";
  return "¿Cómo estás hoy?";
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

// ---------- Asistencia por jugador (desde los totales de cada división) ----------

interface TotalesDeJugador {
  sesiones?: number;
  presentes?: number;
  justificados?: number;
  porMes?: Record<string, { sesiones?: number; presentes?: number }>;
}

export interface AsistenciaCalculada {
  jugadorId: string;
  divisionId: string; // la división donde tuvo más sesiones
  sesiones: number;
  presentes: number;
  justificados: number;
  porMes: Record<string, { sesiones: number; presentes: number }>;
}

// Suma lo de cada jugador en todas las divisiones (por si cambió de división durante la temporada)
export function asistenciaPorJugador(divisiones: { divisionId: string; jugadores?: Record<string, TotalesDeJugador> }[]): AsistenciaCalculada[] {
  const por = new Map<string, AsistenciaCalculada & { maxSesiones: number }>();
  for (const { divisionId, jugadores } of divisiones) {
    for (const [jid, t] of Object.entries(jugadores ?? {})) {
      const a = por.get(jid) ?? { jugadorId: jid, divisionId, sesiones: 0, presentes: 0, justificados: 0, porMes: {}, maxSesiones: -1 };
      a.sesiones += t.sesiones ?? 0;
      a.presentes += t.presentes ?? 0;
      a.justificados += t.justificados ?? 0;
      for (const [mes, m] of Object.entries(t.porMes ?? {})) {
        const x = (a.porMes[mes] ??= { sesiones: 0, presentes: 0 });
        x.sesiones += m.sesiones ?? 0;
        x.presentes += m.presentes ?? 0;
      }
      if ((t.sesiones ?? 0) > a.maxSesiones) {
        a.maxSesiones = t.sesiones ?? 0;
        a.divisionId = divisionId;
      }
      por.set(jid, a);
    }
  }
  return [...por.values()].map((a) => ({
    jugadorId: a.jugadorId,
    divisionId: a.divisionId,
    sesiones: a.sesiones,
    presentes: a.presentes,
    justificados: a.justificados,
    porMes: a.porMes,
  }));
}
