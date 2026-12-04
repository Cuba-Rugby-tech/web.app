// Gimnasio: ejercicios, rutinas y cálculos puros (testeables sin Firebase). Ver docs/roadmap.md.
// Arman las rutinas el preparador físico, coordinación y admin (igual que cargaTests() en firestore.rules).
// El staff de la división las consulta. Los jugadores no ven nada (por ahora).

export { cargaTests as cargaGimnasio } from "./tests.ts";

export type Grupo =
  | "piernas"
  | "empuje"
  | "traccion"
  | "potencia"
  | "core"
  | "otro";
export type GrupoRutina = "todos" | "forwards" | "backs";
export type TestRM = "sentadilla" | "banca"; // tests de 1RM que existen en Tests físicos

export const GRUPOS: { id: Grupo; texto: string }[] = [
  { id: "piernas", texto: "Piernas" },
  { id: "empuje", texto: "Empuje" },
  { id: "traccion", texto: "Tracción" },
  { id: "potencia", texto: "Potencia" },
  { id: "core", texto: "Core" },
  { id: "otro", texto: "Otro" },
];

export const GRUPOS_RUTINA: { id: GrupoRutina; texto: string }[] = [
  { id: "todos", texto: "Todos" },
  { id: "forwards", texto: "Forwards" },
  { id: "backs", texto: "Backs" },
];

export interface Ejercicio {
  id: string;
  nombre: string;
  grupo: Grupo;
  test?: TestRM | null; // si la carga en % se calcula con el 1RM de ese test
  base?: boolean; // del catálogo fijo (no se borra)
}

// Catálogo fijo. El preparador físico suma otros (gimnasioEjercicios).
export const EJERCICIOS_BASE: Ejercicio[] = [
  {
    id: "sentadilla",
    nombre: "Sentadilla",
    grupo: "piernas",
    test: "sentadilla",
  },
  { id: "peso-muerto", nombre: "Peso muerto", grupo: "piernas" },
  { id: "estocadas", nombre: "Estocadas", grupo: "piernas" },
  { id: "hip-thrust", nombre: "Hip thrust", grupo: "piernas" },
  { id: "banca", nombre: "Press de banca", grupo: "empuje", test: "banca" },
  { id: "press-militar", nombre: "Press militar", grupo: "empuje" },
  { id: "dominadas", nombre: "Dominadas", grupo: "traccion" },
  { id: "remo", nombre: "Remo con barra", grupo: "traccion" },
  { id: "cargada", nombre: "Cargada de potencia", grupo: "potencia" },
  { id: "plancha", nombre: "Plancha", grupo: "core" },
].map((e) => ({
  ...e,
  grupo: e.grupo as Grupo,
  test: (e.test ?? null) as TestRM | null,
  base: true,
}));

// Base + propios, sin repetir id, ordenados por grupo y nombre
export function catalogo(propios: Ejercicio[]): Ejercicio[] {
  const ids = new Set(EJERCICIOS_BASE.map((e) => e.id));
  const orden = (g: Grupo) => GRUPOS.findIndex((x) => x.id === g);
  return [
    ...EJERCICIOS_BASE,
    ...propios
      .filter((e) => !ids.has(e.id))
      .map((e) => ({ ...e, base: false })),
  ].sort(
    (a, b) =>
      orden(a.grupo) - orden(b.grupo) || a.nombre.localeCompare(b.nombre, "es"),
  );
}

// "Press inclinado c/ mancuernas" → "press-inclinado-c-mancuernas"
export const idEjercicio = (nombre: string) =>
  nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

export const MAX_NOMBRE = 40;

export function validarEjercicio(
  nombre: string,
  existentes: Ejercicio[],
): string | null {
  const n = nombre.trim();
  if (!n) return "Escribí el nombre del ejercicio.";
  if (n.length > MAX_NOMBRE) return `Hasta ${MAX_NOMBRE} caracteres.`;
  if (!idEjercicio(n)) return "Usá letras o números en el nombre.";
  if (existentes.some((e) => e.id === idEjercicio(n)))
    return "Ya existe un ejercicio con ese nombre.";
  return null;
}

// Línea de la rutina: series × repeticiones con carga en kg o en % del 1RM (o sin carga: peso corporal)
export interface LineaRutina {
  ejercicioId: string;
  series: number;
  reps: number;
  kg?: number | null;
  pct?: number | null;
}

export interface Rutina {
  id: string;
  divisionId: string;
  temporada: string;
  nombre: string;
  grupo: GrupoRutina;
  dias: number[]; // 1 = lunes … 7 = domingo
  ejercicios: LineaRutina[];
}

export const MAX_EJERCICIOS = 15;

const entero = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

// (igual que rutinaValida() en firestore.rules)
// Con el catálogo, además controla que el % del 1RM se use solo en ejercicios con test de 1RM.
export function validarRutina(
  r: Pick<Rutina, "nombre" | "grupo" | "dias" | "ejercicios">,
  ejercicios?: Ejercicio[],
): string | null {
  if (!r.nombre.trim()) return "Escribí el nombre de la rutina.";
  if (r.nombre.trim().length > MAX_NOMBRE)
    return `El nombre puede tener hasta ${MAX_NOMBRE} caracteres.`;
  if (!GRUPOS_RUTINA.some((g) => g.id === r.grupo))
    return "Elegí para quién es la rutina.";
  if (
    r.dias.some((d) => !entero(d, 1, 7)) ||
    new Set(r.dias).size !== r.dias.length
  )
    return "Revisá los días.";
  if (r.ejercicios.length === 0) return "Agregá al menos un ejercicio.";
  if (r.ejercicios.length > MAX_EJERCICIOS)
    return `Hasta ${MAX_EJERCICIOS} ejercicios por rutina.`;
  for (const l of r.ejercicios) {
    if (!l.ejercicioId) return "Elegí el ejercicio en cada fila.";
    if (!entero(l.series, 1, 10)) return "Series: de 1 a 10.";
    if (!entero(l.reps, 1, 50)) return "Repeticiones: de 1 a 50.";
    if (l.kg != null && l.pct != null)
      return "Cada ejercicio va en kg o en %, no los dos.";
    if (l.kg != null && !(typeof l.kg === "number" && l.kg > 0 && l.kg <= 500))
      return "Carga: de 0,5 a 500 kg.";
    if (l.pct != null && !entero(l.pct, 30, 110))
      return "Porcentaje del 1RM: de 30 a 110.";
    const e = ejercicios?.find((x) => x.id === l.ejercicioId);
    if (l.pct != null && e && !e.test)
      return `${e.nombre}: el % del 1RM solo se puede usar en Sentadilla y Press de banca (los que tienen test).`;
  }
  return null;
}

// Kg a usar con un % del 1RM, redondeado a 2,5 kg (los discos más chicos son de 1,25 por lado)
export const kgDesdePct = (pct: number, rm: number) =>
  Math.round((rm * pct) / 100 / 2.5) * 2.5;

// "4 × 6 · 80%" / "3 × 10 · 40 kg" / "3 × 12"
export function textoLinea(l: LineaRutina): string {
  const base = `${l.series} × ${l.reps}`;
  if (l.pct != null) return `${base} · ${l.pct}%`;
  if (l.kg != null) return `${base} · ${l.kg.toLocaleString("es-AR")} kg`;
  return base;
}

// Rutinas para un jugador según su puesto (1–8 forwards, 9–15 backs; sin puesto: todas)
export function rutinasPara(
  rutinas: Rutina[],
  tipo: "forward" | "back" | null,
): Rutina[] {
  return rutinas.filter(
    (r) =>
      r.grupo === "todos" ||
      !tipo ||
      r.grupo === (tipo === "forward" ? "forwards" : "backs"),
  );
}

// ---------- Sesiones (PR B) ----------
// Una sesión = división + fecha + rutina. El PF registra por jugador lo que hizo y el RPE de la sesión (1–10).
// Carga del día = Σ series × repeticiones × kg. Carga interna = RPE × duración (minutos).

export interface LineaHecha {
  ejercicioId: string;
  series: number;
  reps: number;
  kg: number | null; // null = sin carga
}

export interface Registro {
  rpe: number | null;
  ejercicios: LineaHecha[];
}

export interface SesionGimnasio {
  id: string;
  divisionId: string;
  fecha: string;
  rutinaId: string;
  rutinaNombre: string;
  temporada: string;
  duracion: number | null; // minutos
  registros: Record<string, Registro>; // { jugadorId: registro }
}

export const MAX_DURACION = 300;
export const DURACIONES_GIMNASIO = [45, 60, 75, 90];
export const RPES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const idSesion = (divisionId: string, fecha: string, rutinaId: string) =>
  `${divisionId}_${fecha}_${rutinaId}`;

// Lo planificado para un jugador: el % se pasa a kg con su 1RM (si no tiene, queda sin kg para que lo complete el PF)
export function planificado(
  rutina: Pick<Rutina, "ejercicios">,
  catalogo: Ejercicio[],
  rm: (test: TestRM) => number | null,
): LineaHecha[] {
  return rutina.ejercicios.map((l) => {
    const test = catalogo.find((e) => e.id === l.ejercicioId)?.test;
    const base = l.pct != null && test ? rm(test) : null;
    return {
      ejercicioId: l.ejercicioId,
      series: l.series,
      reps: l.reps,
      kg: l.kg ?? (l.pct != null && base ? kgDesdePct(l.pct, base) : null),
    };
  });
}

export const tonelaje = (r: Pick<Registro, "ejercicios">) =>
  r.ejercicios.reduce((s, l) => s + l.series * l.reps * (l.kg ?? 0), 0);

export const cargaInterna = (
  rpe: number | null | undefined,
  duracion: number | null | undefined,
) => (rpe && duracion ? rpe * duracion : null);

export function validarRegistro(r: Registro): string | null {
  if (r.rpe !== null && !entero(r.rpe, 1, 10)) return "RPE: de 1 a 10.";
  if (r.ejercicios.length === 0 || r.ejercicios.length > MAX_EJERCICIOS)
    return "Revisá los ejercicios.";
  for (const l of r.ejercicios) {
    if (!entero(l.series, 0, 10)) return "Series: de 0 a 10.";
    if (!entero(l.reps, 0, 50)) return "Repeticiones: de 0 a 50.";
    if (l.kg !== null && !(typeof l.kg === "number" && l.kg > 0 && l.kg <= 500))
      return "Carga: de 0,5 a 500 kg (o vacío si es sin carga).";
  }
  return null;
}

export const validarDuracion = (d: number | null) =>
  d === null || entero(d, 1, MAX_DURACION)
    ? null
    : `Duración: de 1 a ${MAX_DURACION} minutos.`;

// Jugadores que hacen la rutina según su puesto (los que no tienen puesto, siempre)
export function jugadoresDeRutina<J>(
  jugadores: J[],
  rutina: Pick<Rutina, "grupo">,
  tipo: (j: J) => "forward" | "back" | null,
): J[] {
  if (rutina.grupo === "todos") return jugadores;
  return jugadores.filter((j) => {
    const t = tipo(j);
    return !t || t === (rutina.grupo === "forwards" ? "forward" : "back");
  });
}

// Resumen de la sesión: cuántos registrados, RPE promedio, carga interna promedio y carga total
export function resumenSesion(
  s: Pick<SesionGimnasio, "registros" | "duracion">,
) {
  const rs = Object.values(s.registros ?? {});
  const rpes = rs
    .map((r) => r.rpe)
    .filter((x): x is number => typeof x === "number");
  const rpe = rpes.length
    ? rpes.reduce((a, b) => a + b, 0) / rpes.length
    : null;
  return {
    jugadores: rs.length,
    rpe,
    cargaInterna:
      rpe !== null && s.duracion ? Math.round(rpe * s.duracion) : null,
    tonelaje: rs.reduce((t, r) => t + tonelaje(r), 0),
  };
}
