"use client";

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { idJornada, type EstandaresPuesto, type GrupoPuesto, type PorFecha, type TestId } from "@/lib/tests";

// Resultados de un jugador: { test: { fecha: valor } }
export type ResultadosJugador = Partial<Record<TestId, PorFecha>>;

export interface Jornada {
  id: string;
  divisionId: string;
  fecha: string;
  testId: TestId;
  resultados: Record<string, number>;
}

export async function leerJornadas(divisionId: string): Promise<Jornada[]> {
  const snap = await getDocs(query(collection(getDb(), "testsFisicos"), where("divisionId", "==", divisionId)));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Jornada, "id">) }));
}

// Guarda la jornada y, en la misma escritura, los resultados de cada jugador (testsJugador)
export async function guardarJornada(p: {
  divisionId: string;
  fecha: string;
  testId: TestId;
  uid: string;
  resultados: Record<string, number>;
  existente: Jornada | null;
}) {
  const db = getDb();
  const ref = doc(db, "testsFisicos", idJornada(p.divisionId, p.fecha, p.testId));
  const lote = writeBatch(db);
  if (p.existente) {
    lote.update(ref, { resultados: p.resultados, actualizada: serverTimestamp() });
  } else {
    lote.set(ref, {
      divisionId: p.divisionId,
      fecha: p.fecha,
      testId: p.testId,
      temporada: String(TEMPORADA_ACTUAL),
      resultados: p.resultados,
      creadaPor: p.uid,
      creada: serverTimestamp(),
    });
  }
  // Solo los jugadores que cambiaron (los borrados se quitan de su historial)
  const antes = p.existente?.resultados ?? {};
  const ids = new Set([...Object.keys(antes), ...Object.keys(p.resultados)]);
  for (const jid of ids) {
    if (antes[jid] === p.resultados[jid]) continue;
    lote.set(
      doc(db, "testsJugador", jid),
      {
        jugadorId: jid,
        divisionId: p.divisionId,
        resultados: { [p.testId]: { [p.fecha]: p.resultados[jid] ?? deleteField() } },
      },
      { merge: true },
    );
  }
  await lote.commit();
}

export async function leerTestsJugador(jugadorId: string): Promise<ResultadosJugador> {
  const s = await getDoc(doc(getDb(), "testsJugador", jugadorId));
  return (s.data()?.resultados ?? {}) as ResultadosJugador;
}

export async function leerTestsDivision(divisionId: string): Promise<Record<string, ResultadosJugador>> {
  const snap = await getDocs(query(collection(getDb(), "testsJugador"), where("divisionId", "==", divisionId)));
  return Object.fromEntries(snap.docs.map((d) => [d.id, (d.data().resultados ?? {}) as ResultadosJugador]));
}

export type Estandares = Partial<Record<TestId, number>>;

// Estándares de la división y, opcionales, por grupo de puesto
export interface EstandaresDivision {
  valores: Estandares;
  porPuesto: EstandaresPuesto;
}

export async function leerEstandares(divisionId: string): Promise<EstandaresDivision> {
  const s = await getDoc(doc(getDb(), "testsEstandares", divisionId));
  return { valores: (s.data()?.valores ?? {}) as Estandares, porPuesto: (s.data()?.porPuesto ?? {}) as EstandaresPuesto };
}

// Sin grupo: el de la división; con grupo: el de ese puesto (null lo borra y vuelve a usarse el de la división)
export async function guardarEstandar(divisionId: string, testId: TestId, valor: number | null, uid: string, grupo?: GrupoPuesto) {
  const v = valor ?? deleteField();
  await setDoc(
    doc(getDb(), "testsEstandares", divisionId),
    { ...(grupo ? { porPuesto: { [testId]: { [grupo]: v } } } : { valores: { [testId]: v } }), actualizada: serverTimestamp(), actualizadaPor: uid },
    { merge: true },
  );
}

// Borra la jornada y quita esos resultados del historial de cada jugador
export async function borrarJornada(j: Jornada, uid: string) {
  await guardarJornada({ divisionId: j.divisionId, fecha: j.fecha, testId: j.testId, uid, resultados: {}, existente: j });
  await deleteDoc(doc(getDb(), "testsFisicos", j.id));
}
