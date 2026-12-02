import {
  deleteField,
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  deltaJugador,
  deltaVacio,
  idSesion,
  mesDe,
  totalesSesion,
  type Asistencia,
  type MarcaAsistencia,
  type TotalesSesion,
} from "@/lib/presentismo";

// ⚠️ Regla de oro: tomar lista no le avisa nada a nadie.

export interface Sesion {
  id: string;
  divisionId: string;
  fecha: string;
  hora: string;
  lugar: string;
  temporada: string;
  asistencia: Asistencia;
  totales?: TotalesSesion;
}

const temporada = String(TEMPORADA_ACTUAL);

export async function leerSesion(id: string): Promise<Sesion | null> {
  const snap = await getDoc(doc(getDb(), "sesiones", id));
  return snap.exists() ? ({ id: snap.id, asistencia: {}, ...snap.data() } as Sesion) : null;
}

// Crea la sesión si no existe (id fijo: abrirla de nuevo no duplica)
export async function abrirSesion(datos: { divisionId: string; fecha: string; hora: string; lugar: string; uid: string }) {
  const id = idSesion(datos.divisionId, datos.fecha, datos.hora);
  const existente = await getDoc(doc(getDb(), "sesiones", id));
  if (!existente.exists()) {
    await setDoc(doc(getDb(), "sesiones", id), {
      divisionId: datos.divisionId,
      fecha: datos.fecha,
      hora: datos.hora,
      lugar: datos.lugar,
      temporada,
      creadaPor: datos.uid,
      creada: serverTimestamp(),
      asistencia: {},
    });
  }
  return id;
}

// Guarda los cambios de la lista y actualiza los totales precalculados de cada jugador.
// En una transacción, comparando contra lo que hay en la base (por si dos personas toman la misma lista).
export async function guardarCambios(
  sesion: Pick<Sesion, "id" | "divisionId" | "fecha">,
  cambios: Map<string, MarcaAsistencia | null>,
  jugadorIds: string[],
): Promise<Asistencia> {
  const db = getDb();
  const refSesion = doc(db, "sesiones", sesion.id);
  const refTotales = doc(db, "presentismoTotales", `${temporada}_${sesion.divisionId}`);
  const mes = mesDe(sesion.fecha);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(refSesion);
    if (!snap.exists()) throw new Error("La sesión no existe");
    const enBase: Asistencia = { ...(snap.data().asistencia ?? {}) };

    const cambiosSesion: Record<string, unknown> = {};
    const jugadores: Record<string, unknown> = {};
    for (const [id, marca] of cambios) {
      const d = deltaJugador(enBase[id]?.estado, marca?.estado);
      cambiosSesion[`asistencia.${id}`] = marca ?? deleteField();
      if (marca) enBase[id] = marca;
      else delete enBase[id];
      if (!deltaVacio(d)) {
        jugadores[id] = {
          sesiones: increment(d.sesiones),
          presentes: increment(d.presentes),
          justificados: increment(d.justificados),
          porMes: { [mes]: { sesiones: increment(d.sesiones), presentes: increment(d.presentes) } },
        };
      }
    }

    tx.update(refSesion, { ...cambiosSesion, totales: totalesSesion(enBase, jugadorIds), actualizada: serverTimestamp() });
    if (Object.keys(jugadores).length) {
      tx.set(refTotales, { divisionId: sesion.divisionId, temporada, jugadores }, { merge: true });
    }
    return enBase;
  });
}
