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

import { aMedicionMes, type MedicionGuardada } from "@/components/mediciones/PesoDelJugador";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { marcasTests, type FilaRankingTests } from "@/lib/rankingTests";
import { idJornada, type EstandaresPuesto, type GrupoPuesto, type PorFecha, type TestId } from "@/lib/tests";
import type { Jugador } from "@/lib/types";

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

// ---------- Ranking de tests (autorizado por los admins 12/2026) ----------

const temporadaRanking = () => String(TEMPORADA_ACTUAL);

export async function leerRankingTests(divisionId: string): Promise<FilaRankingTests[]> {
  const s = await getDocs(query(collection(getDb(), "testsRanking"), where("divisionId", "==", divisionId)));
  return s.docs
    .map((d) => ({ jugadorId: d.id, ...(d.data() as Omit<FilaRankingTests, "jugadorId">) }))
    .filter((f) => f.temporada === temporadaRanking());
}

// PF / Capitanía / admin: rearma el ranking de la división con los resultados de cada jugador (una ficha por jugador
// activo, aunque no tenga tests, para ver quién falta). Se llama al guardar o borrar una jornada y con el botón.
export async function recalcularRankingTests(divisionId: string, jugadores: Pick<Jugador, "id" | "nombre" | "apellido" | "puestoNumero">[]) {
  const [resultados, actuales] = await Promise.all([leerTestsDivision(divisionId), leerRankingTests(divisionId)]);
  const db = getDb();
  await Promise.all([
    ...jugadores.map((j) =>
      setDoc(doc(db, "testsRanking", j.id), {
        divisionId,
        temporada: temporadaRanking(),
        nombre: `${j.nombre} ${j.apellido}`,
        puesto: j.puestoNumero ?? null,
        tests: marcasTests(resultados[j.id] ?? {}, temporadaRanking()),
        actualizado: serverTimestamp(),
      }),
    ),
    ...actuales.filter((f) => !jugadores.some((j) => j.id === f.jugadorId)).map((f) => deleteDoc(doc(db, "testsRanking", f.jugadorId))),
  ]);
}

// ---------- Peso corporal para el semáforo de fuerza (X PC) ----------
// De Nutrición (jugadores/{id}/antropometria) y de las mediciones viejas / BD.UAR (jugadores/{id}/mediciones).
// Los lee quien ve tests y además puede ver esos datos (PF, staff de la división, médicos, Capitanía, admin);
// si no tiene permiso, el jugador queda sin peso y sin semáforo de fuerza.
export type PesoFechado = { fecha: string; kg: number };

export async function leerPesos(jugadorIds: string[]): Promise<Record<string, PesoFechado[]>> {
  const db = getDb();
  const deUno = async (jid: string): Promise<PesoFechado[]> => {
    const [a, m] = await Promise.all([
      getDocs(collection(db, "jugadores", jid, "antropometria")).catch(() => null),
      getDocs(collection(db, "jugadores", jid, "mediciones")).catch(() => null),
    ]);
    const xs: PesoFechado[] = [];
    a?.docs.forEach((d) => {
      const x = d.data() as { fecha?: string; pesoKg?: number | null };
      if (x.fecha && typeof x.pesoKg === "number") xs.push({ fecha: x.fecha, kg: x.pesoKg });
    });
    m?.docs.forEach((d) => {
      const x = aMedicionMes(d.data() as MedicionGuardada);
      if (typeof x.pesoKg === "number") xs.push({ fecha: x.mes, kg: x.pesoKg });
    });
    return xs;
  };
  const res = await Promise.all(jugadorIds.map(async (id) => [id, await deUno(id)] as const));
  return Object.fromEntries(res);
}
