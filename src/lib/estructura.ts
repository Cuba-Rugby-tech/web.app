// Estructura base del club (ver docs/diseno-jugadores.md)

// Dominio de Google Workspace del club: solo estas cuentas pueden entrar (OAuth "Interno")
export const DOMINIO_CLUB = "cuba.org.ar";

export const TEMPORADA_ACTUAL = 2026;

export const DIVISIONES = [
  { id: "mayores", nombre: "Mayores", orden: 1 },
  { id: "m22", nombre: "M22", orden: 2 },
  { id: "m21", nombre: "M21", orden: 3 },
  { id: "m20", nombre: "M20", orden: 4 },
  { id: "m19", nombre: "M19", orden: 5 },
  { id: "m18", nombre: "M18", orden: 6 },
];

export const EQUIPOS_MAYORES = [
  { id: "mayores-primera", nombre: "Primera", orden: 1 },
  { id: "mayores-intermedia", nombre: "Intermedia", orden: 2 },
  { id: "mayores-pre-a", nombre: "Pre A", orden: 3 },
  { id: "mayores-pre-b", nombre: "Pre B", orden: 4 },
  { id: "mayores-pre-c", nombre: "Pre C", orden: 5 },
];
