"use client";

import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";

import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import type { DatosPartido, Partido, Planilla } from "@/lib/partidos";

// Partidos de la temporada de una o varias divisiones (el staff solo puede leer las suyas)
export async function leerPartidos(divisiones: string[]): Promise<Partido[]> {
  if (!divisiones.length) return [];
  const lotes: string[][] = [];
  for (let i = 0; i < divisiones.length; i += 10) lotes.push(divisiones.slice(i, i + 10));
  const snaps = await Promise.all(
    lotes.map((ds) =>
      getDocs(
        query(collection(getDb(), "partidos"), where("divisionId", "in", ds), where("temporada", "==", String(TEMPORADA_ACTUAL))),
      ),
    ),
  );
  return snaps.flatMap((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Partido, "id">) })));
}

// Saca los ceros de cada línea (la planilla queda más chica)
function limpiarPlanilla(p: Planilla): Planilla {
  return Object.fromEntries(
    Object.entries(p).map(([jid, l]) => [jid, Object.fromEntries(Object.entries(l).filter(([k, v]) => k === "camiseta" || (v !== undefined && v !== 0 && v !== false)))]),
  ) as Planilla;
}

export async function guardarPartido(p: {
  id: string | null;
  divisionId: string;
  equipoId: string | null;
  datos: DatosPartido;
  planilla: Planilla;
  uid: string;
}) {
  const jugado = p.datos.estado === "jugado";
  const campos = {
    equipoId: p.equipoId,
    fecha: p.datos.fecha,
    hora: p.datos.hora,
    rival: p.datos.rival.trim(),
    condicion: p.datos.condicion,
    lugar: p.datos.lugar?.trim() || null,
    torneo: p.datos.torneo?.trim() || null,
    estado: p.datos.estado,
    puntosFavor: jugado ? (p.datos.puntosFavor ?? null) : null,
    puntosContra: jugado ? (p.datos.puntosContra ?? null) : null,
    planilla: limpiarPlanilla(p.planilla), // se puede armar antes del partido
  };
  const db = getDb();
  if (p.id) {
    await updateDoc(doc(db, "partidos", p.id), { ...campos, actualizado: serverTimestamp() });
    return p.id;
  }
  const ref = await addDoc(collection(db, "partidos"), {
    ...campos,
    divisionId: p.divisionId,
    temporada: String(TEMPORADA_ACTUAL),
    creadoPor: p.uid,
    creado: serverTimestamp(),
  });
  return ref.id;
}

export const borrarPartido = (id: string) => deleteDoc(doc(getDb(), "partidos", id));
