// Organigrama R-360: estructura del proyecto (quién encabeza, qué áreas participan y sus referentes).
// Cada nodo es una persona (nombre y rol, nunca contactos) o un grupo (área, rama o división).
// Lo ve cualquiera con el link; solo lo editan los admins iniciales (ver firestore.rules).

import { ADMINS_SEMILLA } from "./admins.ts";

export const RAIZ = "raiz";

export interface NodoOrganigrama {
  tipo: "persona" | "grupo";
  padre: string; // id de un grupo o "raiz"
  orden: number;
  n?: string; // persona: nombre ("" = a definir)
  r?: string; // persona: rol
  jefe?: boolean; // persona: responsable (se marca en azul)
  principal?: boolean; // persona en una división: visible con la tarjeta cerrada
  t?: string; // grupo: título
  division?: boolean; // grupo: tarjeta desplegable
  acento?: boolean; // grupo de primer nivel: encabezado azul
}

export type Nodos = Record<string, NodoOrganigrama>;

export const MAX = { n: 80, r: 120, t: 60 } as const;

export function editaOrganigrama(email: string | null | undefined): boolean {
  return !!email && ADMINS_SEMILLA.includes(email.toLowerCase());
}

const orden = (d: NodoOrganigrama | undefined) => (d && Number.isFinite(d.orden) ? d.orden : 0);

// Padre efectivo: si el padre no existe o no es un grupo, el nodo cuelga de la raíz
export function padreDe(nodos: Nodos, id: string): string {
  const p = nodos[id]?.padre;
  return p && p !== id && nodos[p]?.tipo === "grupo" ? p : RAIZ;
}

export function hijos(nodos: Nodos, padre: string): string[] {
  return Object.keys(nodos)
    .filter((id) => padreDe(nodos, id) === padre)
    .sort((a, b) => orden(nodos[a]) - orden(nodos[b]) || (a < b ? -1 : 1));
}

// El nodo y todo lo que tiene adentro (sin repetir si hubiera ciclos)
export function descendientes(nodos: Nodos, id: string): string[] {
  const r = [id];
  for (let i = 0; i < r.length; i++) for (const k of hijos(nodos, r[i])) if (!r.includes(k)) r.push(k);
  return r;
}

// Grupos ordenados alfabéticamente por título (sin distinguir mayúsculas ni acentos)
export function porNombre(nodos: Nodos, ids: string[]): string[] {
  const titulo = (id: string) => (nodos[id]?.t || "").trim();
  return [...ids].sort((a, b) => titulo(a).localeCompare(titulo(b), "es", { sensitivity: "base" }) || (a < b ? -1 : 1));
}

export function ultimoOrden(nodos: Nodos, padre: string): number {
  const h = hijos(nodos, padre);
  return h.length ? orden(nodos[h[h.length - 1]]) + 1 : 1;
}

// Orden para dejar un nodo justo antes de otro hermano
export function ordenAntesDe(nodos: Nodos, id: string, antesDe: string): number {
  const h = hijos(nodos, padreDe(nodos, antesDe)).filter((k) => k !== id);
  const i = h.indexOf(antesDe);
  return i <= 0 ? orden(nodos[antesDe]) - 1 : (orden(nodos[h[i - 1]]) + orden(nodos[antesDe])) / 2;
}

// Destinos para "Mover a…": la raíz y los grupos, sin el propio nodo ni sus descendientes
export function lugares(nodos: Nodos, excluir: string[] = []): [string, string][] {
  const out: [string, string][] = [[RAIZ, "Arriba de todo"]];
  const rec = (p: string, nivel: number) => {
    for (const k of hijos(nodos, p)) {
      if (nodos[k].tipo !== "grupo" || excluir.includes(k) || nivel > 8) continue;
      out.push([k, "— ".repeat(nivel) + (nodos[k].t || "Sin nombre")]);
      rec(k, nivel + 1);
    }
  };
  rec(RAIZ, 1);
  return out;
}

export function puedeMover(nodos: Nodos, id: string, destino: string): boolean {
  return !descendientes(nodos, id).includes(destino);
}

// Valida un nodo (mismas reglas que firestore.rules). Devuelve el nodo limpio o null.
export function nodoValido(x: unknown): NodoOrganigrama | null {
  if (!x || typeof x !== "object") return null;
  const d = x as Record<string, unknown>;
  const permitidos = ["tipo", "n", "r", "t", "padre", "orden", "jefe", "principal", "division", "acento"];
  if (Object.keys(d).some((k) => !permitidos.includes(k))) return null;
  if (d.tipo !== "persona" && d.tipo !== "grupo") return null;
  if (typeof d.padre !== "string" || !d.padre || d.padre.length > 100) return null;
  if (typeof d.orden !== "number" || !Number.isFinite(d.orden)) return null;
  for (const [k, max] of Object.entries(MAX)) {
    if (k in d && (typeof d[k] !== "string" || (d[k] as string).length > max)) return null;
  }
  for (const k of ["jefe", "principal", "division", "acento"]) {
    if (k in d && typeof d[k] !== "boolean") return null;
  }
  return d as unknown as NodoOrganigrama;
}

// Importación del organigrama anterior: JSON { id: nodo } o [{ id, data }]
export function leerImportacion(texto: string): { nodos: Nodos; descartados: number } {
  const crudo: unknown = JSON.parse(texto);
  const pares: [string, unknown][] = Array.isArray(crudo)
    ? crudo.map((e) => [String((e as { id?: unknown })?.id ?? ""), (e as { data?: unknown })?.data])
    : Object.entries((crudo ?? {}) as Record<string, unknown>);
  const nodos: Nodos = {};
  let descartados = 0;
  for (const [id, x] of pares) {
    const d = nodoValido(x);
    if (d && /^[A-Za-z0-9_-]{1,100}$/.test(id)) nodos[id] = d;
    else descartados++;
  }
  return { nodos, descartados };
}
