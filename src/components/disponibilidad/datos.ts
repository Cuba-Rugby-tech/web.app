"use client";

import { collection, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import type { Lesion } from "@/lib/lesiones";

// Lesiones abiertas (activas o avisadas) de las divisiones dadas. El staff debe filtrar por sus divisiones.
export async function leerLesionesAbiertas(divisiones: string[]): Promise<Lesion[]> {
  if (!divisiones.length) return [];
  const lotes: string[][] = [];
  for (let i = 0; i < divisiones.length; i += 10) lotes.push(divisiones.slice(i, i + 10));
  const snaps = await Promise.all(
    lotes.map((ds) =>
      getDocs(query(collection(getDb(), "lesiones"), where("estado", "in", ["activa", "avisada"]), where("divisionId", "in", ds))),
    ),
  );
  return snaps.flatMap((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }) as Lesion));
}

// Apto médico anual: fecha de vencimiento (null = borrar)
export async function guardarApto(jugadorId: string, aptoHasta: string | null, uid: string) {
  await updateDoc(doc(getDb(), "jugadores", jugadorId), { aptoHasta, aptoPor: uid, aptoActualizado: serverTimestamp() });
}
