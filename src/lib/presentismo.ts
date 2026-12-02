// Presentismo: funciones puras (testeables sin Firebase). Ver docs/roadmap.md.
//  - Estados: presente · ausente · justificado (la justificada es informativa y cuenta como falta).
//  - % de asistencia = presentes ÷ sesiones (solo sesiones en las que el jugador fue marcado).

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
