// Utilidades puras para armar los equipos de Mayores (testeables sin Firebase).
import { nombreDivision } from "./estructura.ts";
import type { Jugador } from "./types";

// Nombre completo del equipo para mostrar: "División-Equipo" (M22-B, M19-A). En Plantel, solo el equipo (Primera).
// Si el admin ya lo escribió con la división adelante, no se repite.
export function nombreCompletoEquipo(divisionId: string, nombre: string): string {
  if (divisionId === "plantel") return nombre;
  const div = nombreDivision(divisionId);
  return nombre.toUpperCase().startsWith(div.toUpperCase()) ? nombre : `${div}-${nombre}`;
}

export const SIN_EQUIPO = "sin-equipo";

// Forwards: 1 a 8 (incluye "Primera línea" sin número). Backs: 9 a 15.
export function tipoPuesto(j: Pick<Jugador, "puestoNumero" | "puestoNombre">): "forward" | "back" | null {
  if (j.puestoNumero !== null) return j.puestoNumero <= 8 ? "forward" : "back";
  return /primera l[ií]nea/i.test(j.puestoNombre) ? "forward" : null;
}

// Equipo efectivo: el cambio pendiente (si hay) o el guardado
export function equipoDe(j: Jugador, cambios: Map<string, string | null>): string {
  const e = cambios.has(j.id) ? cambios.get(j.id) : j.equipoActual;
  return e ?? SIN_EQUIPO;
}

export function agruparPorEquipo(
  jugadores: Jugador[],
  equipos: string[],
  cambios: Map<string, string | null>,
): Record<string, Jugador[]> {
  const grupos: Record<string, Jugador[]> = Object.fromEntries([...equipos, SIN_EQUIPO].map((e) => [e, []]));
  for (const j of jugadores) {
    const e = equipoDe(j, cambios);
    (grupos[e] ?? grupos[SIN_EQUIPO]).push(j);
  }
  for (const lista of Object.values(grupos)) {
    lista.sort((a, b) => (a.puestoNumero ?? 99) - (b.puestoNumero ?? 99) || a.apellido.localeCompare(b.apellido, "es"));
  }
  return grupos;
}

export function resumenPuestos(jugadores: Jugador[]): { forwards: number; backs: number; sinPuesto: number } {
  const r = { forwards: 0, backs: 0, sinPuesto: 0 };
  for (const j of jugadores) {
    const t = tipoPuesto(j);
    if (t === "forward") r.forwards++;
    else if (t === "back") r.backs++;
    else r.sinPuesto++;
  }
  return r;
}

// Registra un cambio; si vuelve al valor guardado, se descarta
export function registrarCambio(
  cambios: Map<string, string | null>,
  j: Jugador,
  nuevo: string | null,
): Map<string, string | null> {
  const siguiente = new Map(cambios);
  if ((j.equipoActual ?? null) === nuevo) siguiente.delete(j.id);
  else siguiente.set(j.id, nuevo);
  return siguiente;
}
