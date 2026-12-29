import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import { paseDe, type JugadorPase } from "@/lib/pase";

const POR_LOTE = 200; // 2 escrituras por jugador (límite de Firestore: 500 por lote)

// Pasa a los jugadores a la temporada `anio`, una sola vez por año (marca temporadas/{anio}.paseJugadores).
// Solo el admin (escribe jugadores). Devuelve cuántos jugadores cambió.
export async function pasarJugadores(anio: number): Promise<number> {
  const db = getDb();
  const marca = doc(db, "temporadas", String(anio));
  if ((await getDoc(marca)).data()?.paseJugadores) return 0;
  // Antes de tocar jugadores: las reglas rechazan la marca de un año futuro (dispositivo con la fecha adelantada)
  await setDoc(marca, { paseJugadores: null }, { merge: true });
  const snap = await getDocs(collection(db, "jugadores"));
  const cambios = snap.docs.flatMap((d) => {
    const c = paseDe(d.data() as JugadorPase, anio);
    return c ? [{ id: d.id, c }] : [];
  });
  for (let i = 0; i < cambios.length; i += POR_LOTE) {
    const lote = writeBatch(db);
    for (const { id, c } of cambios.slice(i, i + POR_LOTE)) {
      lote.update(doc(db, "jugadores", id), { ...c });
      lote.set(doc(db, "jugadores", id, "temporadas", String(anio)), { divisionId: c.divisionActual, equipoId: c.equipoActual }, { merge: true });
    }
    await lote.commit();
  }
  await setDoc(marca, { paseJugadores: serverTimestamp(), jugadoresPasados: cambios.length }, { merge: true });
  return cambios.length;
}
