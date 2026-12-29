// Disponibilidad y aptitud: estado de cada jugador a partir de sus lesiones abiertas y del apto médico anual.
// Funciones puras (testeables sin Firebase). Ver docs/roadmap.md.
// ⚠️ Dato de salud: lo ven quienes gestionan lesiones. Regla de oro: no se envía nada.

import { textoTipo, type Lesion } from "./lesiones.ts";

export type Etapa = "baja" | "recuperacion" | "apto";
export type EstadoDisponibilidad = "disponible" | "recuperacion" | "lesionado" | "revisar" | "noApto" | "tocado";

export const ETAPAS: { valor: Etapa; texto: string; ayuda: string }[] = [
  { valor: "baja", texto: "Baja", ayuda: "No entrena ni compite" },
  { valor: "recuperacion", texto: "Recuperación", ayuda: "Entrena diferenciado, no compite" },
  { valor: "apto", texto: "Apto para jugar", ayuda: "Juega con condiciones (vendaje, cuidado especial)" },
];

// Condición con la que juega un jugador "tocado" (ej.: "con vendaje funcional en tobillo")
export const MAX_CONDICION = 120;

export const ESTADOS_DISPONIBILIDAD: Record<EstadoDisponibilidad, { texto: string; emoji: string; ayuda: string }> = {
  disponible: { texto: "Disponible", emoji: "🟢", ayuda: "Apto para entrenar y competir" },
  recuperacion: { texto: "En recuperación", emoji: "🟡", ayuda: "Entrena diferenciado, no compite" },
  lesionado: { texto: "Lesionado", emoji: "🔴", ayuda: "No entrena ni compite" },
  revisar: { texto: "A revisar", emoji: "🟢", ayuda: "Avisó una lesión que falta revisar" },
  noApto: { texto: "No apto", emoji: "⛔", ayuda: "Apto médico vencido" },
  tocado: { texto: "Tocado (no 100%)", emoji: "🟠", ayuda: "Juega con condiciones (vendaje, cuidado especial)" },
};

// Orden de prioridad (el peor primero) y de las listas
export const ORDEN_DISPONIBILIDAD: EstadoDisponibilidad[] = ["lesionado", "recuperacion", "noApto", "tocado", "revisar", "disponible"];

export const DIAS_AVISO_APTO = 30;

const dia = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
};
export const diasHasta = (desde: string, hasta: string) => Math.round((dia(hasta) - dia(desde)) / 86_400_000);

export type EstadoApto = "vigente" | "porVencer" | "vencido" | "sinCargar";

// El apto vale hasta la fecha inclusive
export function estadoApto(aptoHasta: string | null | undefined, hoy: string): EstadoApto {
  if (!aptoHasta) return "sinCargar";
  if (aptoHasta < hoy) return "vencido";
  return diasHasta(hoy, aptoHasta) <= DIAS_AVISO_APTO ? "porVencer" : "vigente";
}

export interface Disponibilidad {
  estado: EstadoDisponibilidad;
  apto: EstadoApto;
  lesion: Lesion | null; // la lesión que define el estado (si hay)
}

// Estado del jugador. Prioridad: lesionado > recuperación > no apto > tocado > a revisar > disponible.
// Sin apto cargado no bloquea (se muestra aparte para completarlo).
export function disponibilidad(lesiones: Lesion[], aptoHasta: string | null | undefined, hoy: string): Disponibilidad {
  const activas = lesiones.filter((l) => l.estado === "activa");
  const baja = activas.find((l) => (l.etapa ?? "baja") === "baja");
  const recup = activas.find((l) => l.etapa === "recuperacion");
  const tocado = activas.find((l) => l.etapa === "apto");
  const aviso = lesiones.find((l) => l.estado === "avisada");
  const apto = estadoApto(aptoHasta, hoy);
  if (baja) return { estado: "lesionado", apto, lesion: baja };
  if (recup) return { estado: "recuperacion", apto, lesion: recup };
  if (apto === "vencido") return { estado: "noApto", apto, lesion: null };
  if (tocado) return { estado: "tocado", apto, lesion: tocado };
  if (aviso) return { estado: "revisar", apto, lesion: aviso };
  return { estado: "disponible", apto, lesion: null };
}

// "Tocado" juega y entrena (con condiciones): al armar el equipo se muestra la marca 🟠, no se lo trata como no apto
export const puedeCompetir = (e: EstadoDisponibilidad) => e === "disponible" || e === "tocado";
export const puedeEntrenar = (e: EstadoDisponibilidad) =>
  e === "disponible" || e === "recuperacion" || e === "revisar" || e === "tocado";

export interface JugadorDisponibilidad {
  id: string;
  divisionActual: string;
  aptoHasta?: string | null;
}

export type FilaDisponibilidad = Disponibilidad & { jugadorId: string; divisionId: string; aptoHasta: string | null };

// Estado de cada jugador (lesiones agrupadas por jugador), ordenado del peor al mejor
export function disponibilidadDe(jugadores: JugadorDisponibilidad[], lesiones: Lesion[], hoy: string): FilaDisponibilidad[] {
  const por = new Map<string, Lesion[]>();
  for (const l of lesiones) if (l.estado !== "alta") por.set(l.jugadorId, [...(por.get(l.jugadorId) ?? []), l]);
  return jugadores
    .map((j) => ({ ...disponibilidad(por.get(j.id) ?? [], j.aptoHasta, hoy), jugadorId: j.id, divisionId: j.divisionActual, aptoHasta: j.aptoHasta ?? null }))
    .sort((a, b) => ORDEN_DISPONIBILIDAD.indexOf(a.estado) - ORDEN_DISPONIBILIDAD.indexOf(b.estado));
}

// Condición con la que juega un jugador "tocado" (vacía si no la cargaron o si se leyó del resumen, como el PF)
export const condicionDe = (f: Pick<Disponibilidad, "estado" | "lesion">) =>
  f.estado === "tocado" ? (f.lesion?.condicion ?? null) : null;

// Texto para el tooltip del semáforo: lo básico de la lesión y, si está tocado, la condición
// (desde el resumen, como el PF, la zona ya trae ese texto)
export const textoDetalle = (f: Pick<Disponibilidad, "estado" | "lesion">) =>
  f.lesion
    ? [f.lesion.id.startsWith("resumen-") ? f.lesion.zona : detalleLesion(f.lesion), condicionDe(f)].filter(Boolean).join(" · ") || null
    : null;

// { jugadorId: condición } de los tocados con condición cargada
export function condicionesDe(filas: FilaDisponibilidad[]): Record<string, string> {
  const r: Record<string, string> = {};
  for (const f of filas) {
    const c = condicionDe(f);
    if (c) r[f.jugadorId] = c;
  }
  return r;
}

export interface ResumenDisponibilidad {
  total: number;
  porEstado: Record<EstadoDisponibilidad, number>;
  pctDisponible: number | null;
  aptoPorVencer: number;
  aptoSinCargar: number;
}

export function resumenDisponibilidad(filas: FilaDisponibilidad[]): ResumenDisponibilidad {
  const porEstado = Object.fromEntries(ORDEN_DISPONIBILIDAD.map((e) => [e, 0])) as Record<EstadoDisponibilidad, number>;
  for (const f of filas) porEstado[f.estado]++;
  return {
    total: filas.length,
    porEstado,
    pctDisponible: filas.length ? Math.round((porEstado.disponible / filas.length) * 100) : null,
    aptoPorVencer: filas.filter((f) => f.apto === "porVencer").length,
    aptoSinCargar: filas.filter((f) => f.apto === "sinCargar").length,
  };
}

// Fecha del apto: AAAA-MM-DD, no más de 2 años adelante (vale un año; margen para cargarlo antes)
export function validarApto(f: string, hoy: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return "Elegí la fecha de vencimiento.";
  if (diasHasta(hoy, f) > 731) return "La fecha es demasiado lejana (el apto vale un año).";
  return null;
}

// ---------- Resumen de disponibilidad (disponibilidad/{división}) ----------
// Solo el estado de cada jugador con lesión abierta, sin zona, tipo ni comentario: lo lee el preparador físico,
// que no ve las lesiones (decisión 12/2026). Se actualiza al cargar, editar o borrar una lesión.

export type EstadoResumen = "lesionado" | "recuperacion" | "tocado" | "revisar";

// Estado por las lesiones abiertas del jugador (sin el apto, que sale de la ficha) y la lesión que lo define.
// null = sin lesiones abiertas.
export function lesionDelEstado<T extends Pick<Lesion, "estado" | "etapa">>(lesiones: T[]): { estado: EstadoResumen; lesion: T } | null {
  const activas = lesiones.filter((l) => l.estado === "activa");
  const de = (estado: EstadoResumen, lesion: T | undefined) => (lesion ? { estado, lesion } : null);
  return (
    de("lesionado", activas.find((l) => (l.etapa ?? "baja") === "baja")) ??
    de("recuperacion", activas.find((l) => l.etapa === "recuperacion")) ??
    de("tocado", activas.find((l) => l.etapa === "apto")) ??
    de("revisar", lesiones.find((l) => l.estado === "avisada"))
  );
}

export function estadoPorLesiones(lesiones: Pick<Lesion, "estado" | "etapa">[]): EstadoResumen | null {
  return lesionDelEstado(lesiones)?.estado ?? null;
}

// Lo básico de la lesión para el PF (decisión 12/2026): tipo + zona + lado, ej. "Ligamentaria / articular · Tobillo / pie
// (der.)". Sin comentario, condición, fechas ni notas médicas.
export const MAX_DETALLE = 80;
export function detalleLesion(l: Pick<Lesion, "tipo" | "zona" | "lado">): string {
  const lado = l.lado === "izq" ? " (izq.)" : l.lado === "der" ? " (der.)" : l.lado === "ambos" ? " (ambos)" : "";
  return [textoTipo(l.tipo), l.zona ? `${l.zona}${lado}` : null].filter(Boolean).join(" · ").slice(0, MAX_DETALLE);
}

// Resumen de una división: { jugadorId: estado } y { jugadorId: lo básico de la lesión que define el estado }
export function resumenCompleto(lesiones: Lesion[]): { jugadores: Record<string, EstadoResumen>; detalle: Record<string, string> } {
  const por = new Map<string, Lesion[]>();
  for (const l of lesiones) if (l.estado !== "alta") por.set(l.jugadorId, [...(por.get(l.jugadorId) ?? []), l]);
  const jugadores: Record<string, EstadoResumen> = {};
  const detalle: Record<string, string> = {};
  for (const [jid, ls] of por) {
    const r = lesionDelEstado(ls);
    if (!r) continue;
    jugadores[jid] = r.estado;
    const d = detalleLesion(r.lesion);
    if (d) detalle[jid] = d;
  }
  return { jugadores, detalle };
}

// { jugadorId: estado } a partir de las lesiones de una división
export const resumenDeLesiones = (lesiones: Lesion[]) => resumenCompleto(lesiones).jugadores;

export const mismoResumen = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);

// Lesiones mínimas armadas desde el resumen, para usar disponibilidadDe igual que con las reales. En `zona` va lo
// básico de la lesión (detalle, si está: los resúmenes viejos no lo tienen); nada más.
export function lesionesDeResumen(divisionId: string, jugadores: Record<string, string>, detalle: Record<string, string> = {}): Lesion[] {
  return Object.entries(jugadores).map(([jugadorId, e]): Lesion => ({
    id: `resumen-${jugadorId}`,
    jugadorId,
    divisionId,
    temporada: "",
    fecha: "",
    contexto: "fuera",
    zona: typeof detalle[jugadorId] === "string" ? detalle[jugadorId] : "",
    estado: e === "revisar" ? "avisada" : "activa",
    etapa: e === "recuperacion" ? "recuperacion" : e === "tocado" ? "apto" : "baja",
    origen: "staff",
  }));
}
