import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  where,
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
  type Encuesta,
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
      const d = deltaJugador(enBase[id], marca ?? undefined);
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
      // Copia por jugador, para que cada uno vea solo lo suyo
      for (const [id, totales] of Object.entries(jugadores)) {
        tx.set(
          doc(db, "presentismoJugador", `${temporada}_${id}`),
          { jugadorId: id, divisionId: sesion.divisionId, temporada, ...(totales as object) },
          { merge: true },
        );
      }
    }
    return enBase;
  });
}

// Borra una sesión tomada por error (staff y manager de la división, Capitanía y admin).
// Primero quita las marcas (así se descuentan de los totales) y los presentes por QR; después la sesión.
export async function borrarSesion(sesion: Pick<Sesion, "id" | "divisionId" | "fecha">) {
  const db = getDb();
  const checkins = await getDocs(
    query(collection(db, "sesiones", sesion.id, "checkins"), where("divisionId", "==", sesion.divisionId)),
  );
  await Promise.all(checkins.docs.map((d) => deleteDoc(d.ref)));
  const snap = await getDoc(doc(db, "sesiones", sesion.id));
  if (!snap.exists()) return;
  const marcas = Object.keys((snap.data().asistencia ?? {}) as Asistencia);
  if (marcas.length) await guardarCambios(sesion, new Map(marcas.map((id) => [id, null])), []);
  await deleteDoc(doc(db, "sesiones", sesion.id));
}

// ---------- Presente por QR ----------

export interface Checkin {
  jugadorId: string;
  divisionId: string;
  hora: string;
  momento?: { toDate: () => Date };
  encuesta?: Encuesta;
}

// Presentes por QR de una sesión (el filtro por división lo exigen las reglas para el staff)
export async function leerCheckins(sesionId: string, divisionId: string): Promise<Record<string, Checkin>> {
  const snap = await getDocs(
    query(collection(getDb(), "sesiones", sesionId, "checkins"), where("divisionId", "==", divisionId)),
  );
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as Checkin]));
}

// Al desmarcar a un jugador que dio el presente por QR: se borra el presente y su encuesta
export async function borrarCheckin(sesionId: string, jugadorId: string) {
  await deleteDoc(doc(getDb(), "sesiones", sesionId, "checkins", jugadorId));
}

export async function leerMiCheckin(sesionId: string, jugadorId: string): Promise<Checkin | null> {
  const snap = await getDoc(doc(getDb(), "sesiones", sesionId, "checkins", jugadorId));
  return snap.exists() ? (snap.data() as Checkin) : null;
}

// El jugador da su presente. No toca la sesión ni los totales: cuenta cuando el staff lo valida.
export async function darPresente(datos: {
  sesionId: string;
  jugadorId: string;
  divisionId: string;
  hora: string;
  uid: string;
  encuesta: Encuesta | null;
}) {
  await setDoc(doc(getDb(), "sesiones", datos.sesionId, "checkins", datos.jugadorId), {
    jugadorId: datos.jugadorId,
    uid: datos.uid,
    divisionId: datos.divisionId,
    hora: datos.hora,
    momento: serverTimestamp(),
    ...(datos.encuesta ? { encuesta: datos.encuesta } : {}),
  });
}

// ---------- Asistencia de un jugador ----------

export interface AsistenciaJugador {
  sesiones: number;
  presentes: number;
  justificados: number;
  porMes: Record<string, { sesiones?: number; presentes?: number }>;
}

export async function leerAsistenciaJugador(jugadorId: string): Promise<AsistenciaJugador | null> {
  const snap = await getDoc(doc(getDb(), "presentismoJugador", `${temporada}_${jugadorId}`));
  if (!snap.exists()) return null;
  const x = snap.data();
  return { sesiones: x.sesiones ?? 0, presentes: x.presentes ?? 0, justificados: x.justificados ?? 0, porMes: x.porMes ?? {} };
}
