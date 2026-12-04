"use client";

import {
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import { sumarMeses } from "@/lib/mediciones";

// Perfil mensual: cada medición va en jugadores/{id}/mediciones/{AAAA-MM} y, en la misma escritura,
// en el resumen medicionesMes/{division}_{AAAA-MM} (para el KPI y para no leer jugador por jugador).

export type MedidosMes = Record<
  string,
  { pesoKg: number | null; estaturaM: number | null }
>;

export async function leerMes(
  divisionId: string,
  mes: string,
): Promise<MedidosMes> {
  const s = await getDoc(doc(getDb(), "medicionesMes", `${divisionId}_${mes}`));
  return (s.data()?.jugadores ?? {}) as MedidosMes;
}

// Resúmenes de los últimos n meses hasta `mes` (incluido): { mes: medidos }
export async function leerMeses(
  divisionId: string,
  mes: string,
  n: number,
): Promise<Record<string, MedidosMes>> {
  const meses = Array.from({ length: n }, (_, i) => sumarMeses(mes, -i));
  const xs = await Promise.all(meses.map((m) => leerMes(divisionId, m)));
  return Object.fromEntries(meses.map((m, i) => [m, xs[i]]));
}

export async function guardarMedicion(p: {
  jugadorId: string;
  divisionId: string;
  mes: string;
  pesoKg: number | null;
  estaturaM: number | null;
  uid: string;
}) {
  const db = getDb();
  const lote = writeBatch(db);
  lote.set(doc(db, "jugadores", p.jugadorId, "mediciones", p.mes), {
    mes: p.mes,
    pesoKg: p.pesoKg,
    estaturaM: p.estaturaM,
    fuente: "R-360",
    fecha: serverTimestamp(),
    cargadoPor: p.uid,
  });
  lote.set(
    doc(db, "medicionesMes", `${p.divisionId}_${p.mes}`),
    {
      divisionId: p.divisionId,
      mes: p.mes,
      jugadores: {
        [p.jugadorId]: { pesoKg: p.pesoKg, estaturaM: p.estaturaM },
      },
      actualizada: serverTimestamp(),
    },
    { merge: true },
  );
  await lote.commit();
}

export async function borrarMedicion(p: {
  jugadorId: string;
  divisionId: string;
  mes: string;
}) {
  const db = getDb();
  const lote = writeBatch(db);
  lote.delete(doc(db, "jugadores", p.jugadorId, "mediciones", p.mes));
  lote.set(
    doc(db, "medicionesMes", `${p.divisionId}_${p.mes}`),
    {
      divisionId: p.divisionId,
      mes: p.mes,
      jugadores: { [p.jugadorId]: deleteField() },
      actualizada: serverTimestamp(),
    },
    { merge: true },
  );
  await lote.commit();
}
