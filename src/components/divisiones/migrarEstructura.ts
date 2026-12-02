import { collection, doc, getDocs, writeBatch, type DocumentReference } from "firebase/firestore";

import {
  CATEGORIA_UAR_DE_ID_VIEJO,
  DIVISIONES,
  EQUIPOS_INICIALES,
  equipoMigrado,
  MIGRACION_DIVISIONES,
  TEMPORADA_ACTUAL,
} from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

// Pasa los datos de la estructura vieja (categorías UAR como divisiones) a la del club.
// Idempotente: si se corre dos veces, la segunda no encuentra nada para cambiar.

const IDS_NUEVOS = new Set(DIVISIONES.map((d) => d.id));

export interface PlanMigracion {
  jugadores: { id: string; de: string; a: string; categoriaUAR: string; equipoDe: string | null; equipoA: string | null }[];
  usuarios: { uid: string; nombre: string; de: string[]; a: string[] }[];
  autorizaciones: { email: string; de: string[]; a: string[] }[];
  equiposCrear: { id: string; nombre: string; orden: number; divisionId: string }[];
  equiposBorrar: string[];
  divisionesBorrar: string[];
}

export function planVacio(p: PlanMigracion): boolean {
  return (
    p.jugadores.length + p.usuarios.length + p.autorizaciones.length + p.equiposCrear.length +
      p.equiposBorrar.length + p.divisionesBorrar.length ===
    0
  );
}

const migrarLista = (lista: string[]) => [...new Set(lista.map((d) => MIGRACION_DIVISIONES[d] ?? d))].sort();

export async function planificarMigracion(): Promise<PlanMigracion> {
  const db = getDb();
  const temporada = String(TEMPORADA_ACTUAL);
  const [jug, usu, aut, div, equ] = await Promise.all([
    getDocs(collection(db, "jugadores")),
    getDocs(collection(db, "users")),
    getDocs(collection(db, "autorizaciones")),
    getDocs(collection(db, "divisiones")),
    getDocs(collection(db, "temporadas", temporada, "equipos")),
  ]);

  const jugadores: PlanMigracion["jugadores"] = [];
  for (const d of jug.docs) {
    const j = d.data();
    const de = String(j.divisionActual ?? "");
    const a = MIGRACION_DIVISIONES[de];
    // Pendiente si está en una división vieja o todavía no tiene la categoría UAR guardada
    if (!a || (IDS_NUEVOS.has(de) && j.categoriaUAR)) continue;
    const equipoDe = (j.equipoActual as string | null | undefined) ?? null;
    jugadores.push({
      id: d.id,
      de,
      a,
      categoriaUAR: j.categoriaUAR ?? CATEGORIA_UAR_DE_ID_VIEJO[de] ?? de.toUpperCase(),
      equipoDe,
      equipoA: a === "plantel" ? equipoMigrado(equipoDe) : null,
    });
  }

  const usuarios: PlanMigracion["usuarios"] = usu.docs.flatMap((d) => {
    const u = d.data();
    const de = (u.divisiones as string[] | undefined) ?? [];
    const a = migrarLista(de);
    return de.length && JSON.stringify([...de].sort()) !== JSON.stringify(a)
      ? [{ uid: d.id, nombre: String(u.nombre ?? u.email), de, a }]
      : [];
  });

  const autorizaciones: PlanMigracion["autorizaciones"] = aut.docs.flatMap((d) => {
    const de = (d.data().divisiones as string[] | undefined) ?? [];
    const a = migrarLista(de);
    return de.length && JSON.stringify([...de].sort()) !== JSON.stringify(a) ? [{ email: d.id, de, a }] : [];
  });

  const existentes = new Set(equ.docs.map((d) => d.id));
  const equiposCrear = Object.entries(EQUIPOS_INICIALES).flatMap(([divisionId, lista]) =>
    lista.filter((e) => !existentes.has(e.id)).map((e) => ({ ...e, divisionId })),
  );
  const equiposBorrar = equ.docs.filter((d) => d.id.startsWith("mayores-")).map((d) => d.id);
  const divisionesBorrar = div.docs.map((d) => d.id).filter((id) => !IDS_NUEVOS.has(id));

  return { jugadores, usuarios, autorizaciones, equiposCrear, equiposBorrar, divisionesBorrar };
}

type Op = { tipo: "set"; ref: DocumentReference; datos: Record<string, unknown> } | { tipo: "delete"; ref: DocumentReference };

export async function aplicarMigracion(plan: PlanMigracion, onProgreso: (hechas: number, total: number) => void) {
  const db = getDb();
  const temporada = String(TEMPORADA_ACTUAL);
  const ops: Op[] = [];

  // 1) Divisiones y equipos nuevos primero
  for (const d of DIVISIONES) ops.push({ tipo: "set", ref: doc(db, "divisiones", d.id), datos: { nombre: d.nombre, orden: d.orden } });
  for (const e of plan.equiposCrear) {
    ops.push({
      tipo: "set",
      ref: doc(db, "temporadas", temporada, "equipos", e.id),
      datos: { divisionId: e.divisionId, nombre: e.nombre, orden: e.orden },
    });
  }
  // 2) Jugadores (división, categoría UAR y equipo) + su temporada
  for (const j of plan.jugadores) {
    ops.push({
      tipo: "set",
      ref: doc(db, "jugadores", j.id),
      datos: { divisionActual: j.a, categoriaUAR: j.categoriaUAR, equipoActual: j.equipoA },
    });
    ops.push({
      tipo: "set",
      ref: doc(db, "jugadores", j.id, "temporadas", temporada),
      datos: { divisionId: j.a, equipoId: j.equipoA },
    });
  }
  // 3) Staff y autorizaciones
  for (const u of plan.usuarios) ops.push({ tipo: "set", ref: doc(db, "users", u.uid), datos: { divisiones: u.a } });
  for (const a of plan.autorizaciones) ops.push({ tipo: "set", ref: doc(db, "autorizaciones", a.email), datos: { divisiones: a.a } });
  // 4) Lo viejo, al final
  for (const id of plan.equiposBorrar) ops.push({ tipo: "delete", ref: doc(db, "temporadas", temporada, "equipos", id) });
  for (const id of plan.divisionesBorrar) ops.push({ tipo: "delete", ref: doc(db, "divisiones", id) });

  const LOTE = 100;
  for (let i = 0; i < ops.length; i += LOTE) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + LOTE)) {
      if (op.tipo === "set") batch.set(op.ref, op.datos, { merge: true });
      else batch.delete(op.ref);
    }
    await batch.commit();
    onProgreso(Math.min(i + LOTE, ops.length), ops.length);
  }
  return ops.length;
}
