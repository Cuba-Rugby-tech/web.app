// Módulo Entrenamientos: biblioteca de ejercicios de campo (utilidades puras, testeables sin Firebase).
// Ejercicios: cargan AT, staff, manager, Capitanía y admin; planes: AT, Capitanía y admin. Los jugadores no ven nada.
import { entrenamientosDeFecha, type DiasLibres, type TemporadasDivision } from "./calendario.ts";
import type { Horario } from "./horarios.ts";
import { normalizarBusqueda } from "./plantel.ts";

// Categorías = acciones de juego (12/2026). Se usan en la biblioteca, la Videoteca, los bloques del plan y el KPI de
// minutos por categoría.
export const CATEGORIAS_ENTRENAMIENTO = [
  { id: "scrum", texto: "Scrum" },
  { id: "line", texto: "Line" },
  { id: "maul", texto: "Maul" },
  { id: "ruck", texto: "Ruck / Breakdown" },
  { id: "mgj", texto: "MGJ" },
  { id: "defensa", texto: "Defensa" },
  { id: "pie", texto: "Juego al pie" },
  { id: "reinicios", texto: "Salidas y reinicios" },
  { id: "destrezas", texto: "Destrezas" },
  { id: "juego", texto: "Juego condicionado" },
  { id: "fisica", texto: "Preparación física" },
] as const;

export type CategoriaEntrenamiento = (typeof CATEGORIAS_ENTRENAMIENTO)[number]["id"];

// Categorías anteriores (hasta 12/2026) → nuevas. Lo ya cargado se traduce al leerlo (sin migrar datos); al volver
// a guardarse queda con la nueva.
const CATEGORIA_ANTERIOR: Record<string, CategoriaEntrenamiento> = {
  entrada: "fisica",
  tecnica: "destrezas",
  contacto: "defensa",
  ataque: "mgj",
  fijas: "scrum",
  acondicionamiento: "fisica",
  calma: "fisica",
};

export const normalizarCategoria = (id: string): CategoriaEntrenamiento =>
  CATEGORIA_ANTERIOR[id] ?? (CATEGORIAS_ENTRENAMIENTO.some((c) => c.id === id) ? (id as CategoriaEntrenamiento) : "mgj");

export const nombreCategoria = (id: string) =>
  CATEGORIAS_ENTRENAMIENTO.find((c) => c.id === normalizarCategoria(id))?.texto ?? id;

// Documento entrenamientoEjercicios/{id}
export interface EjercicioCampo {
  id: string;
  nombre: string;
  categoria: CategoriaEntrenamiento;
  objetivo: string;
  descripcion: string;
  minutos: number | null; // duración sugerida
  jugadores: string; // ej.: "8 a 12", "Todo el plantel"
  video: string | null; // link de YouTube o Google Drive
  creadoPor: string | null; // uid de quien lo cargó (el AT edita solo los suyos); null en los anteriores
}

export type DatosEjercicioCampo = Omit<EjercicioCampo, "id" | "creadoPor">;

export const LIMITES = { nombre: 60, objetivo: 120, descripcion: 1500, jugadores: 30, video: 300 } as const;

// Solo links de YouTube o Google Drive (en la Videoteca se reproducen embebidos; en la biblioteca, en otra pestaña)
export const videoValido = (v: string) =>
  /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be|drive\.google\.com)\/\S*$/.test(v) && v.length <= LIMITES.video;

export function validarEjercicioCampo(d: DatosEjercicioCampo): string | null {
  if (!d.nombre.trim()) return "Escribí el nombre del ejercicio.";
  if (d.nombre.trim().length > LIMITES.nombre) return `El nombre puede tener hasta ${LIMITES.nombre} caracteres.`;
  if (!CATEGORIAS_ENTRENAMIENTO.some((c) => c.id === d.categoria)) return "Elegí la categoría.";
  if (d.objetivo.length > LIMITES.objetivo) return `El objetivo puede tener hasta ${LIMITES.objetivo} caracteres.`;
  if (d.descripcion.length > LIMITES.descripcion) return `La descripción puede tener hasta ${LIMITES.descripcion} caracteres.`;
  if (d.jugadores.length > LIMITES.jugadores) return `Jugadores: hasta ${LIMITES.jugadores} caracteres.`;
  if (d.minutos != null && (!Number.isInteger(d.minutos) || d.minutos < 1 || d.minutos > 120))
    return "Duración: de 1 a 120 minutos.";
  if (d.video && !videoValido(d.video)) return "El video tiene que ser un link de YouTube o de Google Drive (https://…).";
  return null;
}

// ---------- Videoteca: reproducir el video dentro de la app ----------

export interface VideoEmbebido {
  fuente: "youtube" | "drive";
  embed: string; // src del iframe
  miniatura: string | null; // solo YouTube (Drive requiere permisos para la miniatura)
}

// Convierte un link de YouTube (watch, youtu.be, shorts, embed, live) o de Drive (/file/d/ID, open?id=ID) en el
// reproductor embebible. null si no se reconoce (se sigue pudiendo abrir en otra pestaña).
export function videoEmbebido(link: string): VideoEmbebido | null {
  let u: URL;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, "");
  const idValido = (id: string | null | undefined) => (id && /^[\w-]{6,}$/.test(id) ? id : null);
  if (host === "youtube.com" || host === "youtu.be") {
    const partes = u.pathname.split("/").filter(Boolean);
    const id = idValido(
      host === "youtu.be"
        ? partes[0]
        : ["shorts", "embed", "live"].includes(partes[0])
          ? partes[1]
          : u.searchParams.get("v"),
    );
    if (!id) return null;
    const t = Number.parseInt((u.searchParams.get("t") ?? u.searchParams.get("start") ?? "").replace(/s$/, ""), 10);
    return {
      fuente: "youtube",
      embed: `https://www.youtube-nocookie.com/embed/${id}${t > 0 ? `?start=${t}` : ""}`,
      miniatura: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }
  if (host === "drive.google.com") {
    const m = u.pathname.match(/^\/file\/d\/([^/]+)/);
    const id = idValido(m ? m[1] : u.searchParams.get("id"));
    if (!id) return null;
    return { fuente: "drive", embed: `https://drive.google.com/file/d/${id}/preview`, miniatura: null };
  }
  return null;
}

// Buscador (nombre, objetivo o descripción, sin acentos) y filtro por categoría
export function filtrarEjerciciosCampo(lista: EjercicioCampo[], texto: string, categoria: string): EjercicioCampo[] {
  const t = normalizarBusqueda(texto);
  return lista
    .filter((e) => !categoria || e.categoria === categoria)
    .filter((e) => !t || normalizarBusqueda(`${e.nombre} ${e.objetivo} ${e.descripcion}`).includes(t))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// Permisos (las Security Rules lo vuelven a validar)
type ConRol = { rol: string } | null | undefined;
export const cargaEntrenamientos = (p: ConRol) => !!p && ["admin", "coordinacion", "at"].includes(p.rol);
// Cargan ejercicios (biblioteca y Videoteca): AT, staff, manager, Capitanía y admin (compartidos para todo el club)
export const cargaEjercicios = (p: ConRol) => cargaEntrenamientos(p) || (!!p && ["staff", "manager"].includes(p.rol));
// Editan/borran un ejercicio: Capitanía y admin, todos; AT, staff y manager, solo los que cargaron
export const editaEjercicio = (p: ConRol, uid: string, e: { creadoPor: string | null }) =>
  !!p &&
  (p.rol === "admin" ||
    p.rol === "coordinacion" ||
    (["at", "staff", "manager"].includes(p.rol) && !!e.creadoPor && e.creadoPor === uid));
export const veEntrenamientos = (p: ConRol) => cargaEntrenamientos(p) || (!!p && ["staff", "manager"].includes(p.rol));

// ---------- Plan por sesión ----------

// Bloque del plan: un ejercicio de la biblioteca (ejercicioId) o texto libre (ejercicioId = null)
export interface BloquePlan {
  ejercicioId: string | null;
  nombre: string; // copia del nombre al planificar (si después cambia o se borra, el plan no se rompe)
  categoria: CategoriaEntrenamiento;
  minutos: number;
  nota: string;
}

// Documento entrenamientoPlanes/{division}_{fecha}_{HH-MM} (mismo id que la sesión de presentismo)
export interface PlanSesion {
  id: string;
  divisionId: string;
  fecha: string;
  hora: string;
  bloques: BloquePlan[];
}

export const MAX_BLOQUES = 20;
export const MAX_NOTA = 200;

export const idPlan = (divisionId: string, fecha: string, hora: string) => `${divisionId}_${fecha}_${hora.replace(":", "-")}`;

export function validarPlan(bloques: BloquePlan[]): string | null {
  if (bloques.length === 0) return "Agregá al menos un bloque.";
  if (bloques.length > MAX_BLOQUES) return `Hasta ${MAX_BLOQUES} bloques por plan.`;
  for (const b of bloques) {
    if (!b.nombre.trim()) return "Elegí el ejercicio o escribí qué se hace en cada bloque.";
    if (b.nombre.trim().length > LIMITES.nombre) return `El nombre de un bloque puede tener hasta ${LIMITES.nombre} caracteres.`;
    if (!CATEGORIAS_ENTRENAMIENTO.some((c) => c.id === b.categoria)) return "Elegí la categoría de cada bloque.";
    if (!Number.isInteger(b.minutos) || b.minutos < 1 || b.minutos > 120) return "Minutos de cada bloque: de 1 a 120.";
    if (b.nota.length > MAX_NOTA) return `La nota de un bloque puede tener hasta ${MAX_NOTA} caracteres.`;
  }
  return null;
}

// Resumen de un plan para el KPI del mes (entrenamientoMes/{division}_{AAAA-MM}.planes[idPlan])
export interface ResumenPlan {
  minutos: Partial<Record<CategoriaEntrenamiento, number>>;
  ejercicios: string[]; // ids de la biblioteca usados (sin repetir)
}

export function resumenPlan(bloques: BloquePlan[]): ResumenPlan {
  const minutos: Partial<Record<CategoriaEntrenamiento, number>> = {};
  for (const b of bloques) minutos[b.categoria] = (minutos[b.categoria] ?? 0) + b.minutos;
  const ejercicios = [...new Set(bloques.map((b) => b.ejercicioId).filter((x): x is string => !!x))];
  return { minutos, ejercicios };
}

export const totalMinutos = (r: { minutos: Partial<Record<string, number>> }) =>
  Object.values(r.minutos).reduce<number>((a, n) => a + (n ?? 0), 0);

export interface KpisEntrenamiento {
  programados: number; // entrenamientos del mes hasta hoy (sin días libres)
  planificados: number; // de esos, con plan
  pct: number | null;
  minutos: { categoria: CategoriaEntrenamiento; minutos: number }[]; // todos los planes del mes, de mayor a menor
  total: number;
  masUsados: { ejercicioId: string; veces: number }[];
}

// programados: ids de las sesiones del mes hasta hoy (de los horarios, sin días libres)
export function kpisEntrenamiento(planes: Record<string, ResumenPlan>, programados: string[], top = 5): KpisEntrenamiento {
  const planificados = programados.filter((id) => id in planes).length;
  const porCat: Partial<Record<CategoriaEntrenamiento, number>> = {};
  const usos: Record<string, number> = {};
  for (const r of Object.values(planes)) {
    for (const [c, n] of Object.entries(r.minutos)) {
      const cat = normalizarCategoria(c);
      porCat[cat] = (porCat[cat] ?? 0) + (n ?? 0);
    }
    for (const e of r.ejercicios) usos[e] = (usos[e] ?? 0) + 1;
  }
  const minutos = CATEGORIAS_ENTRENAMIENTO.map((c) => ({ categoria: c.id, minutos: porCat[c.id] ?? 0 }))
    .filter((m) => m.minutos > 0)
    .sort((a, b) => b.minutos - a.minutos);
  return {
    programados: programados.length,
    planificados,
    pct: programados.length ? Math.round((planificados / programados.length) * 100) : null,
    minutos,
    total: minutos.reduce((a, m) => a + m.minutos, 0),
    masUsados: Object.entries(usos)
      .map(([ejercicioId, veces]) => ({ ejercicioId, veces }))
      .sort((a, b) => b.veces - a.veces || a.ejercicioId.localeCompare(b.ejercicioId))
      .slice(0, top),
  };
}

// El plan más reciente anterior a una sesión (para "Copiar plan anterior"), entre los ids de los resúmenes del mes
export function planAnterior(ids: string[], actual: string): string | null {
  return ids.filter((id) => id < actual).sort().at(-1) ?? null;
}

// Entrenamientos de un mes (AAAA-MM), hasta una fecha inclusive, sin días libres: [{ id, fecha, hora, lugar }]
export function sesionesDelMes(
  divisionId: string,
  horarios: Horario[],
  libres: DiasLibres | undefined,
  mes: string,
  hasta?: string,
  temporadas?: TemporadasDivision,
) {
  const [a, m] = mes.split("-").map(Number);
  const dias = new Date(a, m, 0).getDate();
  const out: { id: string; fecha: string; hora: string; lugar: string }[] = [];
  for (let d = 1; d <= dias; d++) {
    const fecha = `${mes}-${String(d).padStart(2, "0")}`;
    if (hasta && fecha > hasta) break;
    for (const h of entrenamientosDeFecha(horarios, libres, fecha, temporadas))
      out.push({ id: idPlan(divisionId, fecha, h.hora), fecha, hora: h.hora, lugar: h.lugar });
  }
  return out;
}

// Planes por sesión: cargan el AT (sus divisiones), Capitanía y admin; consultan staff y manager de la división
export const cargaPlanes = (p: { rol: string; divisiones?: string[] } | null | undefined, divisionId: string) =>
  !!p && (["admin", "coordinacion"].includes(p.rol) || (p.rol === "at" && (p.divisiones ?? []).includes(divisionId)));

// ---------- Plantillas de plan ----------
// Un plan sin fecha que se asigna a sesiones de una o varias divisiones (se copia: editar la plantilla no cambia lo
// asignado). Las ve todo el club que ve Entrenamientos; las arman AT, Capitanía y admin; cada uno edita las suyas.

export const MAX_NOMBRE_PLANTILLA = 60;
export const DIAS_ASIGNAR = 28; // sesiones que se ofrecen al asignar (desde hoy)

// Documento entrenamientoPlantillas/{id}
export interface PlantillaPlan {
  id: string;
  nombre: string;
  bloques: BloquePlan[];
  creadoPor: string;
}

export function validarPlantilla(nombre: string, bloques: BloquePlan[]): string | null {
  if (!nombre.trim()) return "Poné un nombre.";
  if (nombre.trim().length > MAX_NOMBRE_PLANTILLA) return `El nombre puede tener hasta ${MAX_NOMBRE_PLANTILLA} caracteres.`;
  return validarPlan(bloques);
}

export const editaPlantilla = (p: ConRol, uid: string, t: { creadoPor: string }) =>
  !!p && (p.rol === "admin" || p.rol === "coordinacion" || (p.rol === "at" && t.creadoPor === uid));

export interface SesionDivision {
  id: string;
  divisionId: string;
  fecha: string;
  hora: string;
  lugar: string;
}

// Próximas sesiones (desde hoy, `dias` días) de varias divisiones, por fecha y hora
export function sesionesProximas(
  divisiones: { id: string; horarios: Horario[]; libres?: DiasLibres; temporadas?: TemporadasDivision }[],
  hoy: string,
  dias = DIAS_ASIGNAR,
): SesionDivision[] {
  const out: SesionDivision[] = [];
  const [a, m, d] = hoy.split("-").map(Number);
  for (let i = 0; i < dias; i++) {
    const x = new Date(a, m - 1, d + i);
    const fecha = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    for (const div of divisiones)
      for (const h of entrenamientosDeFecha(div.horarios, div.libres, fecha, div.temporadas))
        out.push({ id: idPlan(div.id, fecha, h.hora), divisionId: div.id, fecha, hora: h.hora, lugar: h.lugar });
  }
  return out.sort((x, y) => x.fecha.localeCompare(y.fecha) || x.hora.localeCompare(y.hora) || x.divisionId.localeCompare(y.divisionId));
}
