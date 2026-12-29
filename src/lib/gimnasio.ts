// Gimnasio: ejercicios, rutinas y cálculos puros (testeables sin Firebase). Ver docs/roadmap.md.
// Arman las rutinas el preparador físico, coordinación y admin (igual que cargaTests() en firestore.rules).
// El staff de la división las consulta. Los jugadores no ven nada (por ahora).

import { videoValido } from "./entrenamientos.ts";
import { normalizarBusqueda } from "./plantel.ts";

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
  video?: string | null; // link de YouTube o Drive (gimnasioDetalles)
  nota?: string | null; // nota técnica del PF (gimnasioDetalles)
}

// Video y nota de un ejercicio (del catálogo fijo o propio): gimnasioDetalles/{ejercicioId}
export interface DetalleEjercicio {
  video: string | null;
  nota: string | null;
}

export const MAX_NOTA = 200;

export function validarDetalle(d: DetalleEjercicio): string | null {
  if (d.video && !videoValido(d.video)) return "El video tiene que ser un link de YouTube o de Google Drive (https://…).";
  if (d.nota && d.nota.length > MAX_NOTA) return `La nota, hasta ${MAX_NOTA} caracteres.`;
  return null;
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
  // Ampliación 12/2026 (id = idEjercicio(nombre), así no se duplica si el PF ya lo había creado)
  { id: "sentadilla-frontal", nombre: "Sentadilla frontal", grupo: "piernas" },
  { id: "sentadilla-bulgara", nombre: "Sentadilla búlgara", grupo: "piernas" },
  { id: "peso-muerto-rumano", nombre: "Peso muerto rumano", grupo: "piernas" },
  { id: "peso-muerto-con-trap-bar", nombre: "Peso muerto con trap bar", grupo: "piernas" },
  { id: "prensa", nombre: "Prensa", grupo: "piernas" },
  { id: "step-up-al-cajon", nombre: "Step up al cajón", grupo: "piernas" },
  { id: "nordic-curl", nombre: "Nordic curl", grupo: "piernas" },
  { id: "curl-femoral", nombre: "Curl femoral", grupo: "piernas" },
  { id: "elevacion-de-gemelos", nombre: "Elevación de gemelos", grupo: "piernas" },
  { id: "press-inclinado", nombre: "Press inclinado", grupo: "empuje" },
  { id: "press-de-banca-con-mancuernas", nombre: "Press de banca con mancuernas", grupo: "empuje" },
  { id: "press-inclinado-con-mancuernas", nombre: "Press inclinado con mancuernas", grupo: "empuje" },
  { id: "fondos-en-paralelas", nombre: "Fondos en paralelas", grupo: "empuje" },
  { id: "flexiones-de-brazos", nombre: "Flexiones de brazos", grupo: "empuje" },
  { id: "push-press", nombre: "Push press", grupo: "empuje" },
  { id: "landmine-press", nombre: "Landmine press", grupo: "empuje" },
  { id: "dominadas-supinas", nombre: "Dominadas supinas", grupo: "traccion" },
  { id: "remo-con-mancuerna", nombre: "Remo con mancuerna", grupo: "traccion" },
  { id: "remo-invertido", nombre: "Remo invertido", grupo: "traccion" },
  { id: "jalon-al-pecho", nombre: "Jalón al pecho", grupo: "traccion" },
  { id: "face-pull", nombre: "Face pull", grupo: "traccion" },
  { id: "remo-en-polea-baja", nombre: "Remo en polea baja", grupo: "traccion" },
  { id: "encogimientos-trapecio", nombre: "Encogimientos (trapecio)", grupo: "traccion" },
  { id: "arranque-de-potencia", nombre: "Arranque de potencia", grupo: "potencia" },
  { id: "colgada-hang-clean", nombre: "Colgada (hang clean)", grupo: "potencia" },
  { id: "jerk", nombre: "Jerk", grupo: "potencia" },
  { id: "salto-al-cajon", nombre: "Salto al cajón", grupo: "potencia" },
  { id: "saltos-con-vallas", nombre: "Saltos con vallas", grupo: "potencia" },
  { id: "salto-en-largo", nombre: "Salto en largo", grupo: "potencia" },
  { id: "lanzamiento-de-balon-medicinal", nombre: "Lanzamiento de balón medicinal", grupo: "potencia" },
  { id: "sentadilla-con-salto", nombre: "Sentadilla con salto", grupo: "potencia" },
  { id: "trineo-empuje", nombre: "Trineo (empuje)", grupo: "potencia" },
  { id: "plancha-lateral", nombre: "Plancha lateral", grupo: "core" },
  { id: "pallof-press", nombre: "Pallof press", grupo: "core" },
  { id: "rueda-abdominal", nombre: "Rueda abdominal", grupo: "core" },
  { id: "rotacion-rusa", nombre: "Rotación rusa", grupo: "core" },
  { id: "dead-bug", nombre: "Dead bug", grupo: "core" },
  { id: "elevacion-de-piernas-colgado", nombre: "Elevación de piernas colgado", grupo: "core" },
  { id: "carga-de-granjero-farmer-walk", nombre: "Carga de granjero (farmer walk)", grupo: "core" },
  { id: "lenador-en-polea", nombre: "Leñador en polea", grupo: "core" },
  { id: "movilidad-de-cadera", nombre: "Movilidad de cadera", grupo: "otro" },
  { id: "movilidad-de-hombros", nombre: "Movilidad de hombros", grupo: "otro" },
  { id: "foam-roller", nombre: "Foam roller", grupo: "otro" },
  { id: "cuello-isometricos", nombre: "Cuello (isométricos)", grupo: "otro" },
  { id: "rotadores-de-hombro-con-banda", nombre: "Rotadores de hombro con banda", grupo: "otro" },
  { id: "bicicleta-remo-ergometro", nombre: "Bicicleta / remo ergómetro", grupo: "otro" },
  // Acondicionamiento (12/2026): pasadas por tiempo o por metros, al % de intensidad, con pausa
  { id: "pasadas", nombre: "Pasadas", grupo: "otro" },
].map((e) => ({
  ...e,
  grupo: e.grupo as Grupo,
  test: (e.test ?? null) as TestRM | null,
  base: true,
}));

// Base + propios, sin repetir id, ordenados por grupo y nombre, con su video y nota (si tienen)
export function catalogo(
  propios: Ejercicio[],
  detalles: Record<string, DetalleEjercicio> = {},
): Ejercicio[] {
  const ids = new Set(EJERCICIOS_BASE.map((e) => e.id));
  const orden = (g: Grupo) => GRUPOS.findIndex((x) => x.id === g);
  const conDetalle = (e: Ejercicio): Ejercicio => ({
    ...e,
    video: detalles[e.id]?.video ?? null,
    nota: detalles[e.id]?.nota ?? null,
  });
  return [
    ...EJERCICIOS_BASE,
    ...propios
      .filter((e) => !ids.has(e.id))
      .map((e) => ({ ...e, base: false })),
  ]
    .map(conDetalle)
    .sort(
    (a, b) =>
      orden(a.grupo) - orden(b.grupo) || a.nombre.localeCompare(b.nombre, "es"),
  );
}

// Buscador de ejercicios: todas las palabras escritas (sin tildes ni mayúsculas); primero los que empiezan así
export function buscarEjercicios(ejercicios: Ejercicio[], texto: string): Ejercicio[] {
  const q = normalizarBusqueda(texto);
  if (!q) return ejercicios;
  const palabras = q.split(/\s+/);
  const n = (e: Ejercicio) => normalizarBusqueda(e.nombre);
  return ejercicios
    .filter((e) => palabras.every((p) => n(e).includes(p)))
    .sort((a, b) => Number(n(b).startsWith(q)) - Number(n(a).startsWith(q)));
}

// Videoteca de gimnasio (12/2026): por texto y grupo muscular; primero los que tienen video o nota
export function videoteca(ejercicios: Ejercicio[], texto: string, grupo: Grupo | ""): Ejercicio[] {
  const conAyuda = (e: Ejercicio) => Number(!!e.video) * 2 + Number(!!e.nota);
  return buscarEjercicios(ejercicios, texto)
    .filter((e) => !grupo || e.grupo === grupo)
    .sort((a, b) => conAyuda(b) - conAyuda(a));
}

// Los que todavía no tienen video, separados entre los que se usan en alguna rutina (los más urgentes) y el resto
export function faltanVideo(ejercicios: Ejercicio[], rutinas: Pick<Rutina, "ejercicios">[]) {
  const usados = new Set(rutinas.flatMap((r) => r.ejercicios.map((l) => l.ejercicioId)));
  const faltan = ejercicios.filter((e) => !e.video);
  return {
    enRutinas: faltan.filter((e) => usados.has(e.id)),
    resto: faltan.filter((e) => !usados.has(e.id)),
  };
}

// Búsqueda en YouTube para que el PF elija el video (la app no elige ni carga ninguno)
export const busquedaYoutube = (nombre: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${nombre} técnica ejercicio gimnasio`)}`;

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

// Línea de la rutina: series × repeticiones con carga en kg o en % del 1RM (o sin carga: peso corporal).
// Opcional (12/2026, ideas de Spectrum Coach): bloque (Entrada en calor, Fuerza…), superserie con la línea anterior,
// rango de repeticiones (8-10), segundos en vez de repeticiones (15″) y por lado (4/4).
export interface LineaRutina {
  ejercicioId: string;
  series: number;
  reps: number; // repeticiones o segundos (seg)
  kg?: number | null;
  pct?: number | null;
  bloque?: string | null;
  junto?: boolean; // en superserie con la línea anterior
  repsMax?: number | null; // rango: reps–repsMax
  seg?: boolean;
  lado?: boolean;
  // Pasadas / acondicionamiento (12/2026): metros en vez de repeticiones, % de intensidad (no es del 1RM)
  // y pausa entre series en segundos o "el doble del tiempo de la pasada". La pausa sirve para cualquier línea.
  m?: boolean; // reps = metros
  int?: number | null; // % de intensidad
  pausa?: number | null; // segundos
  pausaDoble?: boolean;
  // Planificación en varias semanas (12/2026, idea de Spectrum Coach): series, reps y carga de cada semana
  // (la semana 1 es la misma que la línea). La carga va en la unidad de la línea (kg, % o % de intensidad); sin carga, null.
  prog?: SemanaLinea[] | null;
}

export interface SemanaLinea {
  series: number;
  reps: number;
  carga: number | null;
}

export const MAX_BLOQUE = 24;
export const BLOQUES_SUGERIDOS = ["Entrada en calor", "Movilidad", "Potencia", "Fuerza", "Accesorios", "Core"];
export const MAX_SEGUNDOS = 600;
export const MAX_METROS = 5000;
export const MAX_PAUSA = 600;

// Tope de las repeticiones según la unidad de la línea (reps, segundos o metros)
export const maxReps = (l: { seg?: boolean; m?: boolean }) => (l.m ? MAX_METROS : l.seg ? MAX_SEGUNDOS : 50);
const nombreUnidad = (l: { seg?: boolean; m?: boolean }) => (l.m ? "Metros" : l.seg ? "Segundos" : "Repeticiones");
// La línea no lleva kg (por tiempo o por metros)
export const sinKg = (l: { seg?: boolean; m?: boolean }) => !!(l.seg || l.m);

// 15 → 15″ · 150 → 2′30″ · 60 → 1′
export function textoSegundos(s: number): string {
  if (s < 60) return `${s}″`;
  const r = s % 60;
  return `${Math.floor(s / 60)}′${r ? `${String(r).padStart(2, "0")}″` : ""}`;
}
// "8" · "8-10" · "2′30″" · "100 m"
export const textoCantidad = (l: Pick<LineaRutina, "reps" | "repsMax" | "seg" | "m">, reps = l.reps) =>
  l.seg
    ? l.repsMax
      ? l.repsMax < 60
        ? `${reps}-${l.repsMax}″`
        : `${textoSegundos(reps)}-${textoSegundos(l.repsMax)}`
      : textoSegundos(reps)
    : `${reps}${l.repsMax ? `-${l.repsMax}` : ""}${l.m ? " m" : ""}`;

// Bloques consecutivos con la etiqueta de cada línea: A, B1, B2, C… (las superseries comparten letra)
export function estructura(
  lineas: LineaRutina[],
): { bloque: string | null; lineas: { i: number; etiqueta: string }[] }[] {
  const letras: number[] = []; // letra de cada línea (0 = A)
  lineas.forEach((l, i) => letras.push(i === 0 ? 0 : l.junto ? letras[i - 1] : letras[i - 1] + 1));
  const etiqueta = (i: number) => {
    const letra = String.fromCharCode(65 + (letras[i] % 26));
    const grupo = letras.flatMap((x, j) => (x === letras[i] ? [j] : []));
    return grupo.length > 1 ? `${letra}${grupo.indexOf(i) + 1}` : letra;
  };
  const bloques: { bloque: string | null; lineas: { i: number; etiqueta: string }[] }[] = [];
  lineas.forEach((l, i) => {
    const b = l.bloque?.trim() || null;
    const ultimo = bloques[bloques.length - 1];
    if (ultimo && ultimo.bloque === b) ultimo.lineas.push({ i, etiqueta: etiqueta(i) });
    else bloques.push({ bloque: b, lineas: [{ i, etiqueta: etiqueta(i) }] });
  });
  return bloques;
}

export interface Rutina {
  id: string;
  divisionId: string;
  temporada: string;
  nombre: string;
  grupo: GrupoRutina;
  dias: number[]; // 1 = lunes … 7 = domingo
  ejercicios: LineaRutina[];
  // Planificación en varias semanas (opcional): cantidad de semanas (2 a 8) y lunes en que empieza
  semanas?: number | null;
  inicio?: string | null;
}

export const MAX_SEMANAS_PLAN = 8;

// Semana del plan para una fecha (1 = la del inicio). Antes del inicio vale la 1; después del final, la última.
export function semanaDelPlan(
  r: Pick<Rutina, "semanas" | "inicio">,
  fecha: string,
): { n: number; total: number; estado: "antes" | "en curso" | "terminado" } | null {
  if (!r.semanas || !r.inicio) return null;
  const dias = Math.round((Date.parse(`${lunesDe(fecha)}T12:00:00Z`) - Date.parse(`${r.inicio}T12:00:00Z`)) / 86400000);
  const n = Math.floor(dias / 7) + 1;
  return {
    n: Math.min(r.semanas, Math.max(1, n)),
    total: r.semanas,
    estado: n < 1 ? "antes" : n > r.semanas ? "terminado" : "en curso",
  };
}

// La línea con lo de la semana n (si tiene progresión; si cambian las reps, sin rango)
export function lineaDeSemana(l: LineaRutina, n: number): LineaRutina {
  const w = l.prog?.[n - 1];
  if (!w) return l;
  return {
    ...l,
    series: w.series,
    reps: w.reps,
    // El rango (8-10) queda si esa semana no cambian las reps
    repsMax: w.reps === l.reps ? (l.repsMax ?? null) : null,
    kg: l.kg != null ? w.carga : null,
    pct: l.pct != null ? w.carga : null,
    int: l.int != null ? w.carga : null,
  };
}

// La rutina como se hace en la semana de esa fecha (sin plan, queda igual)
export function rutinaDeSemana<R extends Pick<Rutina, "semanas" | "inicio" | "ejercicios">>(r: R, fecha: string): R {
  const s = semanaDelPlan(r, fecha);
  return s ? { ...r, ejercicios: r.ejercicios.map((l) => lineaDeSemana(l, s.n)) } : r;
}

// "4×8 70% → 4×6 75% → 3×5 80%"
export function textoProgresion(l: LineaRutina): string | null {
  if (!l.prog?.length) return null;
  const u = l.pct != null || l.int != null ? "%" : l.kg != null ? " kg" : "";
  return l.prog
    .map((w) => `${w.series}×${textoCantidad({ ...l, repsMax: null }, w.reps)}${w.carga != null && u ? ` ${w.carga.toLocaleString("es-AR")}${u}` : ""}`)
    .join(" → ");
}

export function validarPlan(r: Pick<Rutina, "semanas" | "inicio" | "ejercicios">): string | null {
  if (r.semanas == null && r.inicio == null) {
    return r.ejercicios.some((l) => l.prog?.length) ? "Elegí la cantidad de semanas del plan." : null;
  }
  if (!entero(r.semanas, 2, MAX_SEMANAS_PLAN)) return `Plan: de 2 a ${MAX_SEMANAS_PLAN} semanas.`;
  if (!r.inicio || !/^\d{4}-\d{2}-\d{2}$/.test(r.inicio) || lunesDe(r.inicio) !== r.inicio)
    return "El plan empieza un lunes: elegí la fecha.";
  for (const l of r.ejercicios) {
    if (!l.prog) continue;
    if (l.prog.length !== r.semanas) return "Completá todas las semanas de cada ejercicio.";
    for (const w of l.prog) {
      if (!entero(w.series, 1, 10)) return "Series: de 1 a 10 (en cada semana).";
      if (!entero(w.reps, 1, maxReps(l))) return `${nombreUnidad(l)}: de 1 a ${maxReps(l)} (en cada semana).`;
      if (l.pct != null && !entero(w.carga, 30, 110)) return "Porcentaje del 1RM: de 30 a 110 (en cada semana).";
      if (l.int != null && !entero(w.carga, 30, 100)) return "Intensidad: de 30 a 100 % (en cada semana).";
      if (l.kg != null && !(typeof w.carga === "number" && w.carga > 0 && w.carga <= 500))
        return "Carga: de 0,5 a 500 kg (en cada semana).";
    }
  }
  return null;
}

// Rutina individual (readaptación, trabajo extra): asignada a un jugador, con vencimiento opcional
export interface RutinaIndividual extends Rutina {
  jugadorId: string;
  hasta: string | null; // AAAA-MM-DD inclusive; null = sin vencimiento
}

export const vigente = (r: { hasta: string | null }, hoy: string) => !r.hasta || r.hasta >= hoy;

export function validarHasta(hasta: string | null): string | null {
  return hasta && !/^\d{4}-\d{2}-\d{2}$/.test(hasta) ? "Revisá la fecha de vencimiento." : null;
}

export const MAX_EJERCICIOS = 20;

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
  if (r.ejercicios[0].junto) return "El primer ejercicio no puede ir en superserie con el anterior.";
  if (r.ejercicios.length > MAX_EJERCICIOS)
    return `Hasta ${MAX_EJERCICIOS} ejercicios por rutina.`;
  for (const l of r.ejercicios) {
    if (!l.ejercicioId) return "Elegí el ejercicio en cada fila.";
    if (!entero(l.series, 1, 10)) return "Series: de 1 a 10.";
    if (l.seg && l.m) return "Cada ejercicio va en segundos o en metros, no los dos.";
    if (!entero(l.reps, 1, maxReps(l))) return `${nombreUnidad(l)}: de 1 a ${maxReps(l)}.`;
    if (l.repsMax != null && !entero(l.repsMax, l.reps + 1, maxReps(l)))
      return "En el rango, el segundo número tiene que ser mayor (ej.: 8-10).";
    if ([l.kg, l.pct, l.int].filter((x) => x != null).length > 1)
      return "Cada ejercicio va en kg, en % del 1RM o en % de intensidad: uno solo (no los dos).";
    if (l.int != null && !entero(l.int, 30, 100)) return "Intensidad: de 30 a 100 %.";
    if (l.m && (l.kg != null || l.pct != null)) return "Por metros va sin kg (podés usar el % de intensidad).";
    if (l.pausa != null && !entero(l.pausa, 5, MAX_PAUSA)) return `Pausa: de 5 a ${MAX_PAUSA} segundos.`;
    if (l.pausa != null && l.pausaDoble) return "La pausa va en segundos o el doble de la pasada, no los dos.";
    if (l.pausaDoble && !l.seg && !l.m) return "“El doble de la pasada” es para pasadas por tiempo o por metros.";
    if ((l.bloque ?? "").trim().length > MAX_BLOQUE)
      return `El nombre del bloque, hasta ${MAX_BLOQUE} caracteres.`;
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

// "4 × 6 · 80%" / "3 × 10 · 40 kg" / "3 × 12" / "3 × 8-10" / "2 × 15″" / "2 × 4 por lado"
// Pasadas: "5 × 2′30″ · al 60% · pausa 1′" / "6 × 100 m · al 75% · pausa: el doble"
export function textoLinea(l: LineaRutina): string {
  let t = `${l.series} × ${textoCantidad(l)}${l.lado ? " por lado" : ""}`;
  if (l.pct != null) t += ` · ${l.pct}%`;
  else if (l.kg != null) t += ` · ${l.kg.toLocaleString("es-AR")} kg`;
  else if (l.int != null) t += ` · al ${l.int}%`;
  const p = textoPausa(l);
  return p ? `${t} · ${p}` : t;
}

export const textoPausa = (l: Pick<LineaRutina, "pausa" | "pausaDoble">) =>
  l.pausaDoble ? "pausa: el doble" : l.pausa ? `pausa ${textoSegundos(l.pausa)}` : null;

// Pausa después de una serie (segundos): la de la línea; "el doble" solo se sabe en las pasadas por tiempo
export const pausaDeSerie = (l: Pick<LineaRutina, "pausa" | "pausaDoble" | "seg">, reps: number) =>
  l.pausa ?? (l.pausaDoble && l.seg && reps > 0 ? Math.min(MAX_PAUSA, reps * 2) : null);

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
      // Con segundos o metros no hay tonelaje: queda sin kg
      kg: sinKg(l) ? null : (l.kg ?? (l.pct != null && base ? kgDesdePct(l.pct, base) : null)),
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
    // Sin kg puede ser tiempo o metros (pasadas)
    if (!entero(l.reps, 0, l.kg === null ? MAX_METROS : 50))
      return l.kg === null ? `Repeticiones: de 0 a ${MAX_METROS}.` : "Repeticiones: de 0 a 50.";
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

// ---------- KPIs (PR C) ----------
// Totales por semana (lunes a domingo) y división, precalculados al guardar: gimnasioSemanas/{division}_{lunes}.

export const OBJETIVO_SEMANAL = 2; // sesiones por semana, por defecto (lo cambia el PF por división)
export const SEMANAS_FICHA = 4;
export const MESES_EJERCICIOS = 3;

const aFecha = (f: string) => new Date(`${f}T12:00:00Z`);
const aTexto = (d: Date) => d.toISOString().slice(0, 10);

// Lunes de la semana de la fecha (AAAA-MM-DD)
export function lunesDe(fecha: string): string {
  const d = aFecha(fecha);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return aTexto(d);
}

// Tablero: abre en la semana pasada (completa), salvo los lunes si ya hay sesiones cargadas esta semana
export const abreEnSemanaActual = (hoy: string, totalesActual: Record<string, unknown> | undefined): boolean =>
  lunesDe(hoy) === hoy && Object.keys(totalesActual ?? {}).length > 0;

export function sumarDias(fecha: string, dias: number): string {
  const d = aFecha(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return aTexto(d);
}

export const idSemana = (divisionId: string, lunes: string) =>
  `${divisionId}_${lunes}`;

export interface TotalJugador {
  sesiones: number;
  carga: number; // kg
  cargaInterna: number; // RPE × minutos (solo las sesiones con RPE y duración)
  claves?: string[]; // fecha_rutina de cada sesión (para no contar dos veces el aviso del jugador)
}

// Totales por jugador de un conjunto de sesiones (las de una semana)
export function totalesSemana(
  sesiones: (Pick<SesionGimnasio, "registros" | "duracion"> &
    Partial<Pick<SesionGimnasio, "fecha" | "rutinaId">>)[],
): Record<string, TotalJugador> {
  const t: Record<string, TotalJugador> = {};
  for (const s of sesiones)
    for (const [jid, r] of Object.entries(s.registros ?? {})) {
      const x = (t[jid] ??= { sesiones: 0, carga: 0, cargaInterna: 0, claves: [] });
      x.sesiones++;
      x.carga += tonelaje(r);
      x.cargaInterna += cargaInterna(r.rpe, s.duracion) ?? 0;
      if (s.fecha && s.rutinaId) x.claves!.push(`${s.fecha}_${s.rutinaId}`);
    }
  return t;
}

// ---------- Avisos del jugador (ampliación autorizada 12/2026) ----------
// El jugador avisa que hizo una rutina (fecha, RPE y minutos opcionales). Cuenta directo para los KPIs,
// sin confirmación del PF. Si el PF también lo registró en la sesión de esa rutina y fecha, cuenta una sola vez.

export const DIAS_AVISO = 7; // hasta 7 días atrás

export interface AvisoGimnasio {
  id: string;
  jugadorId: string;
  divisionId: string;
  rutinaId: string;
  rutinaNombre: string;
  fecha: string;
  semana: string; // lunes de la fecha
  rpe: number | null;
  minutos: number | null;
  // Wellness (12/2026, opcional): 1 a 5, siempre 5 = bien (en estrés, 5 = muy bajo)
  sueno?: number | null;
  energia?: number | null;
  estres?: number | null;
  // Registro serie por serie (12/2026, opcional): lo que el jugador hizo en el gimnasio
  ejercicios?: EjercicioHecho[] | null;
}

// ---------- Registro serie por serie (12/2026, idea de Spectrum Coach) ----------
// El jugador entrena con la rutina en el celular: por serie carga reps (o segundos) y kg, y opcional las
// repeticiones en reserva (RIR). Solo se guardan las series que tildó. Se guarda dentro del aviso.

export interface SerieHecha {
  reps: number; // repeticiones o segundos (si el ejercicio es por tiempo)
  kg: number | null; // null = sin carga
  rir?: number | null; // repeticiones en reserva (0 a 5)
}

export interface EjercicioHecho {
  ejercicioId: string;
  seg?: boolean;
  m?: boolean; // metros (pasadas)
  series: SerieHecha[];
}

export const MAX_SERIES_HECHAS = 10;
export const RIRS = [0, 1, 2, 3, 4, 5];
export const DESCANSOS = [60, 90, 120]; // segundos

export function validarEjerciciosHechos(xs: EjercicioHecho[]): string | null {
  if (xs.length > MAX_EJERCICIOS) return `Hasta ${MAX_EJERCICIOS} ejercicios.`;
  for (const x of xs) {
    if (!x.ejercicioId || x.series.length === 0 || x.series.length > MAX_SERIES_HECHAS)
      return `Cada ejercicio, de 1 a ${MAX_SERIES_HECHAS} series.`;
    for (const s of x.series) {
      if (!entero(s.reps, 1, maxReps(x))) return `${nombreUnidad(x)}: de 1 a ${maxReps(x)}.`;
      if (sinKg(x) && s.kg !== null) return "Por tiempo o por metros va sin kg.";
      if (s.kg !== null && !(typeof s.kg === "number" && s.kg > 0 && s.kg <= 500))
        return "Carga: de 0,5 a 500 kg (o vacío si es sin carga).";
      if (s.rir != null && !entero(s.rir, 0, 5)) return "RIR: de 0 a 5.";
    }
  }
  return null;
}

// Las series del aviso como líneas de sesión (una por serie) para el tonelaje y los máximos
export const lineasDeAviso = (a: Pick<AvisoGimnasio, "ejercicios">): LineaHecha[] =>
  (a.ejercicios ?? []).flatMap((x) =>
    x.series.map((s) => ({ ejercicioId: x.ejercicioId, series: 1, reps: s.reps, kg: sinKg(x) ? null : s.kg })),
  );

// % del 1RM de una serie (redondeado), si el ejercicio tiene test y el jugador tiene 1RM
export const pctDe1RM = (kg: number | null, rm: number | null) =>
  kg && rm ? Math.round((kg / rm) * 100) : null;

export interface MaximoEjercicio {
  ejercicioId: string;
  mejorKg: number;
  reps: number;
  fecha: string;
  rmEstimado: number | null;
  historial: { fecha: string; kg: number; reps: number }[]; // mejor serie de cada sesión, de la más vieja a la última
  delta: number | null; // última sesión contra la anterior (kg)
}

// Mis máximos: mejor serie por ejercicio en los avisos del jugador, con su historial
export function maximosDelJugador(avisos: Pick<AvisoGimnasio, "fecha" | "ejercicios">[]): MaximoEjercicio[] {
  const m = new Map<string, MaximoEjercicio>();
  for (const a of [...avisos].sort((x, y) => x.fecha.localeCompare(y.fecha))) {
    for (const x of a.ejercicios ?? []) {
      if (sinKg(x)) continue;
      const conKg = x.series.filter((s): s is SerieHecha & { kg: number } => s.kg !== null && s.reps >= 1);
      if (!conKg.length) continue;
      const mejor = conKg.reduce((b, s) => (s.kg > b.kg || (s.kg === b.kg && s.reps > b.reps) ? s : b));
      const rm = Math.max(...conKg.map((s) => epley(s.kg, s.reps) ?? 0)) || null;
      const e = m.get(x.ejercicioId) ?? {
        ejercicioId: x.ejercicioId, mejorKg: 0, reps: 0, fecha: a.fecha, rmEstimado: null, historial: [], delta: null,
      };
      e.historial.push({ fecha: a.fecha, kg: mejor.kg, reps: mejor.reps });
      if (mejor.kg > e.mejorKg || (mejor.kg === e.mejorKg && mejor.reps >= e.reps))
        Object.assign(e, { mejorKg: mejor.kg, reps: mejor.reps, fecha: a.fecha });
      if (rm !== null && (e.rmEstimado === null || rm > e.rmEstimado)) e.rmEstimado = rm;
      m.set(x.ejercicioId, e);
    }
  }
  return [...m.values()].map((e) => {
    const h = e.historial;
    return { ...e, delta: h.length > 1 ? h[h.length - 1].kg - h[h.length - 2].kg : null };
  });
}

export type ClaveWellness = "sueno" | "energia" | "estres";
export const WELLNESS: { id: ClaveWellness; corto: string; pregunta: string; malo: string; bueno: string }[] = [
  { id: "sueno", corto: "Sueño", pregunta: "¿Cómo dormiste?", malo: "Muy mal", bueno: "Muy bien" },
  { id: "energia", corto: "Energía", pregunta: "¿Cómo está tu energía?", malo: "Agotado", bueno: "A tope" },
  { id: "estres", corto: "Estrés", pregunta: "¿Tu nivel de estrés?", malo: "Muy alto", bueno: "Muy bajo" },
];
export const WELLNESS_BAJO = 2.5; // promedio en este valor o menos: alerta

// Promedio de cada pregunta en los avisos que la respondieron (null si ninguno)
export function promedioWellness(
  avisos: Pick<AvisoGimnasio, ClaveWellness>[],
): Record<ClaveWellness, number | null> & { n: number } {
  const prom = (k: ClaveWellness) => {
    const xs = avisos.map((a) => a[k]).filter((v): v is number => typeof v === "number");
    return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
  };
  return {
    sueno: prom("sueno"),
    energia: prom("energia"),
    estres: prom("estres"),
    n: avisos.filter((a) => WELLNESS.some((w) => typeof a[w.id] === "number")).length,
  };
}

export const idAviso = (jugadorId: string, fecha: string, rutinaId: string) =>
  `${jugadorId}_${fecha}_${rutinaId}`;

export function validarAviso(
  a: Pick<AvisoGimnasio, "fecha" | "rpe" | "minutos" | ClaveWellness>,
  hoy: string,
): string | null {
  if (WELLNESS.some((w) => a[w.id] != null && !entero(a[w.id], 1, 5)))
    return "Sueño, energía y estrés: de 1 a 5.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.fecha) || a.fecha > hoy || a.fecha < sumarDias(hoy, -DIAS_AVISO))
    return `Fecha: de hoy hasta ${DIAS_AVISO} días atrás.`;
  if (a.rpe !== null && !entero(a.rpe, 1, 10)) return "Esfuerzo (RPE): de 1 a 10.";
  if (a.minutos !== null && !entero(a.minutos, 1, MAX_DURACION))
    return `Minutos: de 1 a ${MAX_DURACION}.`;
  return null;
}

// Suma a los totales de la semana los avisos que el PF no registró en la sesión
export function totalesConAvisos(
  totales: Record<string, TotalJugador>,
  avisos: AvisoGimnasio[],
): Record<string, TotalJugador> {
  const t: Record<string, TotalJugador> = Object.fromEntries(
    Object.entries(totales).map(([jid, x]) => [jid, { ...x, claves: [...(x.claves ?? [])] }]),
  );
  for (const a of avisos) {
    const clave = `${a.fecha}_${a.rutinaId}`;
    const x = (t[a.jugadorId] ??= { sesiones: 0, carga: 0, cargaInterna: 0, claves: [] });
    if (x.claves!.includes(clave)) continue;
    x.claves!.push(clave);
    x.sesiones++;
    x.carga += tonelaje({ ejercicios: lineasDeAviso(a) });
    x.cargaInterna += cargaInterna(a.rpe, a.minutos) ?? 0;
  }
  return t;
}

// Para la ficha: los avisos como sesiones del jugador (con sus series, si las registró), salvo los que ya están registrados
export function sesionesConAvisos(
  sesiones: SesionGimnasio[],
  avisos: AvisoGimnasio[],
): SesionGimnasio[] {
  const extra = avisos
    .filter(
      (a) =>
        !sesiones.some(
          (s) => s.fecha === a.fecha && s.rutinaId === a.rutinaId && s.registros?.[a.jugadorId],
        ),
    )
    .map((a) => ({
      id: `aviso_${a.id}`,
      divisionId: a.divisionId,
      fecha: a.fecha,
      rutinaId: a.rutinaId,
      rutinaNombre: a.rutinaNombre,
      temporada: "",
      duracion: a.minutos,
      registros: { [a.jugadorId]: { rpe: a.rpe, ejercicios: lineasDeAviso(a) } },
    }));
  return [...sesiones, ...extra];
}

export interface FilaGimnasio {
  jugadorId: string;
  divisionId: string;
  sesiones: number;
  objetivo: number;
  cumple: boolean;
  cargaInterna: number;
}

// Resumen de una semana: quién cumple el objetivo y la carga interna promedio de los que entrenaron
export function resumenSemana(
  jugadores: { id: string; divisionId: string }[],
  semana: Record<string, TotalJugador>, // totales de la semana, de todas las divisiones
  objetivos: Record<string, number>,
) {
  const filas: FilaGimnasio[] = jugadores.map((j) => {
    const t = semana[j.id];
    const objetivo = objetivos[j.divisionId] ?? OBJETIVO_SEMANAL;
    return {
      jugadorId: j.id,
      divisionId: j.divisionId,
      sesiones: t?.sesiones ?? 0,
      objetivo,
      cumple: (t?.sesiones ?? 0) >= objetivo,
      cargaInterna: t?.cargaInterna ?? 0,
    };
  });
  return { filas, ...promedios(filas) };
}

export function promedios(filas: FilaGimnasio[]) {
  const entrenaron = filas.filter((f) => f.sesiones > 0 && f.cargaInterna > 0);
  return {
    total: filas.length,
    cumplen: filas.filter((f) => f.cumple).length,
    cargaInterna: entrenaron.length
      ? Math.round(
          entrenaron.reduce((s, f) => s + f.cargaInterna, 0) /
            entrenaron.length,
        )
      : null,
  };
}

// Variación % contra la semana anterior (null si no hay con qué comparar)
export const variacion = (actual: number | null, anterior: number | null) =>
  actual === null || !anterior
    ? null
    : Math.round(((actual - anterior) / anterior) * 100);

export const VARIACION_PICO = 30; // ▲ 30 % o más contra la semana anterior: aviso de pico de carga

// 1RM estimado (Epley). Solo con 1 a 10 repeticiones (con más, la estimación no sirve).
export const epley = (kg: number, reps: number) =>
  reps >= 1 && reps <= 10 && kg > 0
    ? Math.round(kg * (1 + reps / 30) * 2) / 2
    : null;

export interface EjercicioJugador {
  ejercicioId: string;
  mejorKg: number;
  reps: number; // de la serie con el mejor kg
  fecha: string;
  rmEstimado: number | null; // mejor 1RM estimado (Epley) del período
}

// Mejor kg y 1RM estimado por ejercicio de un jugador desde una fecha (sesiones de su división)
export function ejerciciosDelJugador(
  sesiones: Pick<SesionGimnasio, "fecha" | "registros">[],
  jugadorId: string,
  desde: string,
): EjercicioJugador[] {
  const m = new Map<string, EjercicioJugador>();
  for (const s of sesiones) {
    if (s.fecha < desde) continue;
    for (const l of s.registros?.[jugadorId]?.ejercicios ?? []) {
      if (l.kg === null || l.series < 1 || l.reps < 1) continue;
      const rm = epley(l.kg, l.reps);
      const x = m.get(l.ejercicioId);
      if (!x)
        m.set(l.ejercicioId, {
          ejercicioId: l.ejercicioId,
          mejorKg: l.kg,
          reps: l.reps,
          fecha: s.fecha,
          rmEstimado: rm,
        });
      else {
        if (l.kg > x.mejorKg || (l.kg === x.mejorKg && s.fecha > x.fecha))
          Object.assign(x, { mejorKg: l.kg, reps: l.reps, fecha: s.fecha });
        if (rm !== null && (x.rmEstimado === null || rm > x.rmEstimado))
          x.rmEstimado = rm;
      }
    }
  }
  return [...m.values()];
}

// Últimas N semanas de un jugador (de la más vieja a la actual): sesiones y carga interna
export function semanasDelJugador(
  sesiones: Pick<SesionGimnasio, "fecha" | "registros" | "duracion">[],
  jugadorId: string,
  hoy: string,
  n = SEMANAS_FICHA,
) {
  const actual = lunesDe(hoy);
  return Array.from({ length: n }, (_, i) => {
    const lunes = sumarDias(actual, -7 * (n - 1 - i));
    const t = totalesSemana(sesiones.filter((s) => lunesDe(s.fecha) === lunes))[
      jugadorId
    ];
    return {
      lunes,
      sesiones: t?.sesiones ?? 0,
      cargaInterna: t?.cargaInterna ?? 0,
    };
  });
}

// Adherencia (idea de Spectrum Coach): sesiones de las últimas `semanas` semanas completas (sin la actual),
// con tope en el objetivo de cada semana (una semana de más no tapa una de menos), ÷ objetivo × semanas.
// `fechas`: una por sesión hecha (sin repetir la misma sesión).
export const SEMANAS_ADHERENCIA = 4;

export function adherencia(
  fechas: string[],
  objetivo: number,
  hoy: string,
  semanas = SEMANAS_ADHERENCIA,
): { pct: number | null; hechas: number; esperadas: number } {
  const esperadas = objetivo * semanas;
  if (!esperadas) return { pct: null, hechas: 0, esperadas: 0 };
  const actual = lunesDe(hoy);
  let hechas = 0;
  for (let i = 1; i <= semanas; i++) {
    const lunes = sumarDias(actual, -7 * i);
    hechas += Math.min(objetivo, fechas.filter((f) => lunesDe(f) === lunes).length);
  }
  return { pct: Math.round((hechas / esperadas) * 100), hechas, esperadas };
}
