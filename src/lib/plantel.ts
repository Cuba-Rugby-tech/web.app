// Utilidades puras del plantel (testeables sin Firebase).
import type { Jugador } from "./types";
import { vistaDe } from "./estructura.ts";

export function edad(fechaNac: string, hoy: Date = new Date()): number | null {
  const m = fechaNac.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let e = hoy.getFullYear() - anio;
  if (hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia)) e--;
  return e;
}

// Sin acentos y en minúsculas, para buscar "perez" y encontrar "Pérez"
export function normalizarBusqueda(t: string): string {
  return t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

// Buscador de jugadores: por apellido / nombre (sin acentos, en cualquier orden) o por DNI (con o sin puntos)
export function coincideJugador(j: Pick<Jugador, "id" | "apellido" | "nombre">, texto: string): boolean {
  const q = normalizarBusqueda(texto);
  if (!q) return true;
  const dni = q.replace(/[.\s]/g, "");
  if (/^\d+$/.test(dni)) return j.id.replace(/\D/g, "").includes(dni);
  const nombre = normalizarBusqueda(`${j.apellido} ${j.nombre}`);
  return q.split(/\s+/).every((p) => nombre.includes(p));
}

export const PRIMERA_LINEA = "primera-linea";

// Valor del filtro de puesto: número 1–15 o "primera-linea" (genérico sin número)
export function clavePuesto(j: Pick<Jugador, "puestoNumero" | "puestoNombre">): string {
  if (j.puestoNumero !== null) return String(j.puestoNumero);
  return /primera l[ií]nea/i.test(j.puestoNombre) ? PRIMERA_LINEA : "";
}

export interface Filtros {
  division: string; // "" = todas · id de VISTA (ej.: "plantel" incluye M22)
  puesto: string; // "" = todos
  texto: string;
  equipo?: string; // "" o ausente = todos; "sin-equipo" = sin equipo asignado
}

export function filtrarJugadores(jugadores: Jugador[], f: Filtros): Jugador[] {
  return jugadores
    .filter((j) => !f.division || vistaDe(j.divisionActual).id === f.division)
    .filter((j) => !f.puesto || clavePuesto(j) === f.puesto)
    .filter(
      (j) =>
        !f.equipo ||
        (f.equipo === "sin-equipo" ? !j.equipoActual : j.equipoActual === f.equipo),
    )
    .filter((j) => coincideJugador(j, f.texto))
    .sort((a, b) => a.apellido.localeCompare(b.apellido, "es") || a.nombre.localeCompare(b.nombre, "es"));
}

// Por vista (Plantel incluye M22)
export function contarPorDivision(jugadores: Jugador[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const j of jugadores) c[vistaDe(j.divisionActual).id] = (c[vistaDe(j.divisionActual).id] ?? 0) + 1;
  return c;
}

export function textoPuesto(j: Pick<Jugador, "puestoNumero" | "puestoNombre">): string {
  return j.puestoNumero !== null ? `${j.puestoNumero} · ${j.puestoNombre}` : j.puestoNombre || "—";
}

// Iniciales para el avatar cuando el jugador no tiene foto (ej.: "JP")
export const iniciales = (j: { nombre: string; apellido: string }) =>
  `${j.nombre.trim()[0] ?? ""}${j.apellido.trim()[0] ?? ""}`.toUpperCase();
