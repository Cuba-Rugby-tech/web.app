// Lesiones: tipos y cálculos puros (testeables sin Firebase). Ver docs/roadmap.md.
// ⚠️ Dato de salud (Ley 25.326): acceso restringido por las reglas. Regla de oro: no se envía nada.

import { fechaLocal, ZONAS_CUERPO } from "./presentismo.ts";

export { ZONAS_CUERPO };

// Cargan y revisan lesiones (igual que gestionaLesion() en firestore.rules)
export const gestionaLesiones = (p: { rol: string } | null | undefined) =>
  !!p && ["admin", "coordinacion", "medico", "staff", "manager"].includes(p.rol);

// Notas médicas de las lesiones: solo médico / kine y admin (decisión 12/2026)
export const veNotasMedicas = (p: { rol: string } | null | undefined) => !!p && ["admin", "medico"].includes(p.rol);

// Ven la disponibilidad: quienes gestionan lesiones y el AT (desde las lesiones, sin notas) y el PF (desde el resumen)
export const veDisponibilidad = (p: { rol: string } | null | undefined) =>
  gestionaLesiones(p) || p?.rol === "at" || p?.rol === "preparador";

export type Contexto = "partido" | "entrenamiento" | "fuera";
export type Lado = "izq" | "der" | "ambos";
export type TipoLesion = "muscular" | "ligamentaria" | "osea" | "contusion" | "conmocion" | "otra";
export type EstadoLesion = "avisada" | "activa" | "alta";
export type Gravedad = "leve" | "moderada" | "grave";

export const CONTEXTOS: { valor: Contexto; texto: string }[] = [
  { valor: "partido", texto: "Partido" },
  { valor: "entrenamiento", texto: "Entrenamiento" },
  { valor: "fuera", texto: "Fuera del rugby" },
];

export const LADOS: { valor: Lado; texto: string }[] = [
  { valor: "izq", texto: "Izquierdo" },
  { valor: "der", texto: "Derecho" },
  { valor: "ambos", texto: "Ambos" },
];

export const TIPOS: { valor: TipoLesion; texto: string }[] = [
  { valor: "muscular", texto: "Muscular" },
  { valor: "ligamentaria", texto: "Ligamentaria / articular" },
  { valor: "osea", texto: "Ósea" },
  { valor: "contusion", texto: "Contusión" },
  { valor: "conmocion", texto: "Conmoción" },
  { valor: "otra", texto: "Otra" },
];

export const ESTADOS: Record<EstadoLesion, string> = {
  avisada: "Avisada",
  activa: "Activa",
  alta: "De alta",
};

// Criterio de rugby por días de baja: leve 1–7, moderada 8–28, grave más de 28
export const GRAVEDADES: Record<Gravedad, string> = {
  leve: "Leve (1–7 días)",
  moderada: "Moderada (8–28 días)",
  grave: "Grave (+28 días)",
};

export interface Lesion {
  id: string;
  jugadorId: string;
  divisionId: string;
  temporada: string;
  fecha: string; // AAAA-MM-DD
  contexto: Contexto;
  zona: string;
  lado?: Lado | null;
  tipo?: TipoLesion | null;
  estado: EstadoLesion;
  fechaAlta?: string | null;
  diasBaja?: number | null;
  diasEstimados?: number | null; // tiempo estimado de baja (lo carga el staff / médico)
  etapa?: "baja" | "recuperacion" | "apto" | null; // disponibilidad mientras está activa (sin dato = baja)
  condicion?: string | null; // con qué juega si está "apto para jugar" (ej.: "con vendaje funcional"); no es nota médica
  comentario?: string | null;
  origen: "jugador" | "staff";
}

const dia = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
};

// Días entre la lesión y el alta (o hoy, si sigue activa). Nunca negativo.
export function diasDeBaja(fecha: string, fechaAlta?: string | null, hoy: string = fechaLocal()): number {
  return Math.max(0, Math.round((dia(fechaAlta || hoy) - dia(fecha)) / 86_400_000));
}

export function gravedad(dias: number): Gravedad {
  if (dias <= 7) return "leve";
  if (dias <= 28) return "moderada";
  return "grave";
}

// Días de una lesión: los guardados al dar el alta, o los que lleva hasta hoy. Un aviso todavía no cuenta.
export function diasDe(l: Pick<Lesion, "estado" | "fecha" | "fechaAlta" | "diasBaja">, hoy?: string): number | null {
  if (l.estado === "avisada") return null;
  if (l.estado === "alta" && typeof l.diasBaja === "number") return l.diasBaja;
  return diasDeBaja(l.fecha, l.estado === "alta" ? l.fechaAlta : null, hoy);
}

// ---------- Tiempo estimado ----------

export const MAX_DIAS_ESTIMADOS = 365; // igual que lesionValida() en firestore.rules
export const SEMANAS_ESTIMADAS = [1, 2, 3, 4, 6, 8];

const sumarDias = (f: string, n: number) => new Date(dia(f) + n * 86_400_000).toISOString().slice(0, 10);

// Fecha estimada de vuelta (AAAA-MM-DD) o null si no hay estimado
export const vueltaEstimada = (l: Pick<Lesion, "fecha" | "diasEstimados">) =>
  typeof l.diasEstimados === "number" ? sumarDias(l.fecha, l.diasEstimados) : null;

// Gravedad: la activa con estimado usa el mayor entre lo estimado y lo que lleva; la de alta, lo real
export function gravedadDe(l: Pick<Lesion, "estado" | "fecha" | "fechaAlta" | "diasBaja" | "diasEstimados">, hoy?: string): Gravedad | null {
  const dias = diasDe(l, hoy);
  if (dias === null) return null;
  return gravedad(l.estado === "activa" && typeof l.diasEstimados === "number" ? Math.max(dias, l.diasEstimados) : dias);
}

// Sigue activa y ya pasó el tiempo estimado
export function superoEstimado(l: Pick<Lesion, "estado" | "fecha" | "diasEstimados">, hoy?: string): boolean {
  return l.estado === "activa" && typeof l.diasEstimados === "number" && diasDeBaja(l.fecha, null, hoy) > l.diasEstimados;
}

export const textoContexto = (c: Contexto) => CONTEXTOS.find((x) => x.valor === c)?.texto ?? c;
export const textoTipo = (t?: TipoLesion | null) => (t ? (TIPOS.find((x) => x.valor === t)?.texto ?? t) : null);
export const textoLado = (l?: Lado | null) => (l ? (LADOS.find((x) => x.valor === l)?.texto ?? l) : null);
export const textoZona = (l: Pick<Lesion, "zona" | "lado">) =>
  l.lado && l.lado !== "ambos" ? `${l.zona} (${l.lado === "izq" ? "izq." : "der."})` : l.zona;

// Avisadas primero (hay que revisarlas), después activas y de alta; dentro de cada grupo, la más reciente primero
const ORDEN_ESTADO: Record<EstadoLesion, number> = { avisada: 0, activa: 1, alta: 2 };
export function ordenarLesiones<T extends Pick<Lesion, "estado" | "fecha">>(ls: T[]): T[] {
  return [...ls].sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || b.fecha.localeCompare(a.fecha));
}

export interface ErrorLesion {
  error: string;
}

// Validación del formulario (las reglas lo vuelven a validar)
export function validarLesion(
  d: { fecha: string; zona: string; contexto?: Contexto | null; estado: EstadoLesion; fechaAlta?: string | null; comentario?: string | null; diasEstimados?: number | null; condicion?: string | null },
  hoy: string = fechaLocal(),
): ErrorLesion | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) return { error: "Elegí la fecha de la lesión." };
  if (d.fecha > hoy) return { error: "La fecha no puede ser futura." };
  if (!d.contexto) return { error: "Elegí dónde fue (partido, entrenamiento o fuera del rugby)." };
  if (!d.zona) return { error: "Elegí la zona del cuerpo." };
  if (d.estado === "alta") {
    if (!d.fechaAlta) return { error: "Elegí la fecha de alta." };
    if (d.fechaAlta < d.fecha) return { error: "El alta no puede ser anterior a la lesión." };
    if (d.fechaAlta > hoy) return { error: "El alta no puede ser futura." };
  }
  if (d.diasEstimados != null && (!Number.isInteger(d.diasEstimados) || d.diasEstimados < 1 || d.diasEstimados > MAX_DIAS_ESTIMADOS))
    return { error: `El tiempo estimado tiene que ser entre 1 y ${MAX_DIAS_ESTIMADOS} días.` };
  if ((d.comentario ?? "").length > 500) return { error: "El comentario es muy largo (máximo 500 caracteres)." };
  if ((d.condicion ?? "").length > 120) return { error: "La condición es muy larga (máximo 120 caracteres)." };
  return null;
}

// ---------- Resumen para el Inicio (se calcula con las lesiones de la temporada: son pocas) ----------

export interface ResumenLesiones {
  activas: (Lesion & { dias: number })[]; // la de más días primero
  avisadas: Lesion[]; // avisos sin revisar
  temporada: (Lesion & { dias: number; gravedad: Gravedad })[]; // revisadas de la temporada (para el detalle)
  total: number; // revisadas de la temporada (activas + de alta)
  porGravedad: Record<Gravedad, number>;
  promedioDias: number | null; // de las dadas de alta
  porContexto: Record<Contexto, number>;
  zonas: { zona: string; cantidad: number }[]; // las 3 más frecuentes
}

// activas y avisadas: todas las abiertas (aunque sean de otra temporada); el resto, solo de la temporada
export function resumenLesiones(ls: Lesion[], temporada: string, hoy?: string): ResumenLesiones {
  const r: ResumenLesiones = {
    activas: [],
    avisadas: [],
    temporada: [],
    total: 0,
    porGravedad: { leve: 0, moderada: 0, grave: 0 },
    promedioDias: null,
    porContexto: { partido: 0, entrenamiento: 0, fuera: 0 },
    zonas: [],
  };
  const zonas = new Map<string, number>();
  let diasAlta = 0;
  let altas = 0;
  for (const l of ls) {
    if (l.estado === "avisada") {
      r.avisadas.push(l);
      continue;
    }
    const dias = diasDe(l, hoy) ?? 0;
    if (l.estado === "activa") r.activas.push({ ...l, dias });
    if (l.temporada !== temporada) continue;
    const g = gravedadDe(l, hoy) ?? gravedad(dias);
    r.temporada.push({ ...l, dias, gravedad: g });
    r.total++;
    r.porGravedad[g]++;
    if (l.contexto in r.porContexto) r.porContexto[l.contexto]++;
    zonas.set(l.zona, (zonas.get(l.zona) ?? 0) + 1);
    if (l.estado === "alta") {
      diasAlta += dias;
      altas++;
    }
  }
  r.activas.sort((a, b) => b.dias - a.dias);
  r.temporada.sort((a, b) => b.fecha.localeCompare(a.fecha));
  r.promedioDias = altas ? Math.round(diasAlta / altas) : null;
  r.zonas = [...zonas]
    .map(([zona, cantidad]) => ({ zona, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || a.zona.localeCompare(b.zona))
    .slice(0, 3);
  return r;
}
