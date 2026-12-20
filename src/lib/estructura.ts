// Estructura del club (ver docs/diseno-jugadores.md)

// Dominio de Google Workspace del club: solo estas cuentas pueden entrar (OAuth "Interno")
export const DOMINIO_CLUB = "cuba.org.ar";

// Temporada = año calendario: cambia sola el 1/1 (igual que temporadaActual() en firestore.rules, hora de Argentina).
// Lo que tiene fecha (partidos, planes, convocatorias) queda en la temporada de su fecha: se planifica a futuro.
export const TEMPORADA_ACTUAL = new Date().getFullYear();
export const temporadaDe = (fecha: string) => Number(fecha.slice(0, 4));

// Divisiones del CLUB (no las categorías UAR)
export const DIVISIONES = [
  { id: "plantel", nombre: "Plantel", orden: 1 },
  { id: "m22", nombre: "M22", orden: 2 },
  { id: "m19", nombre: "M19", orden: 3 },
  { id: "m17", nombre: "M17", orden: 4 },
  { id: "m16", nombre: "M16", orden: 5 },
  { id: "m15", nombre: "M15", orden: 6 },
  ...[14, 13, 12, 11, 10, 9, 8, 7, 6].map((n, i) => ({ id: `m${n}`, nombre: `M${n}`, orden: 7 + i })),
];

// Ramas: agrupan las divisiones para mostrarlas ordenadas
export const RAMAS = [
  { id: "plantel", nombre: "Plantel", divisiones: ["plantel", "m22"] },
  { id: "juveniles", nombre: "Juveniles", divisiones: ["m19", "m17", "m16", "m15"] },
  { id: "infantiles", nombre: "Infantiles", divisiones: ["m14", "m13", "m12", "m11", "m10", "m9", "m8", "m7", "m6"] },
];

export const ramaDeDivision = (id: string) => RAMAS.find((r) => r.divisiones.includes(id));

export const nombreDivision = (id: string) => DIVISIONES.find((d) => d.id === id)?.nombre ?? id.toUpperCase();

// Vistas: cómo se MUESTRAN las divisiones en filtros y tableros. Plantel y M22 se ven juntas como "Plantel".
// Es solo visual: los datos, el presentismo, los tests, el staff y la ficha siguen por división.
export const VISTAS: { id: string; nombre: string; divisiones: string[] }[] = [
  { id: "plantel", nombre: "Plantel", divisiones: ["plantel", "m22"] },
  ...DIVISIONES.filter((d) => !["plantel", "m22"].includes(d.id)).map((d) => ({ id: d.id, nombre: d.nombre, divisiones: [d.id] })),
];

export const vistaDe = (divisionId: string) =>
  VISTAS.find((v) => v.divisiones.includes(divisionId)) ?? { id: divisionId, nombre: nombreDivision(divisionId), divisiones: [divisionId] };

export const nombreVista = (divisionId: string) => vistaDe(divisionId).nombre;

// Categoría UAR (BD.UAR) → división del club
const CATEGORIA_UAR_A_DIVISION: Record<string, string> = {
  mayores: "plantel",
  m22: "m22",
  m21: "m22",
  m20: "m22",
  m19: "m19",
  m18: "m19",
  m17: "m17",
  m16: "m16",
  m15: "m15",
  // Infantiles: cada categoría es su división
  ...Object.fromEntries([14, 13, 12, 11, 10, 9, 8, 7, 6].map((n) => [`m${n}`, `m${n}`])),
};

export function divisionDeCategoriaUAR(categoria: string): string | null {
  return CATEGORIA_UAR_A_DIVISION[categoria.trim().toLowerCase()] ?? null;
}

// Equipos con los que arranca cada división (después se editan en /admin/divisiones/)
export const EQUIPOS_INICIALES: Record<string, { id: string; nombre: string; orden: number }[]> = {
  plantel: ["Primera", "Intermedia", "Pre A", "Pre B", "Pre C", "Pre D", "Pre E", "Pre F"].map((nombre, i) => ({
    id: `plantel-${slug(nombre)}`,
    nombre,
    orden: i + 1,
  })),
};

export function slug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------- Migración desde la estructura anterior (categorías UAR) ----------
// División vieja (categoría UAR usada como división) → división nueva
export const MIGRACION_DIVISIONES: Record<string, string> = {
  mayores: "plantel",
  m22: "m22",
  m21: "m22",
  m20: "m22",
  m19: "m19",
  m18: "m19",
};

// Nombre de la categoría UAR a partir del id viejo
export const CATEGORIA_UAR_DE_ID_VIEJO: Record<string, string> = {
  mayores: "Mayores",
  m22: "M22",
  m21: "M21",
  m20: "M20",
  m19: "M19",
  m18: "M18",
};

// Equipo viejo → equipo nuevo (mayores-pre-a → plantel-pre-a)
export function equipoMigrado(equipoId: string | null | undefined): string | null {
  if (!equipoId) return null;
  return equipoId.startsWith("mayores-") ? `plantel-${equipoId.slice("mayores-".length)}` : equipoId;
}
