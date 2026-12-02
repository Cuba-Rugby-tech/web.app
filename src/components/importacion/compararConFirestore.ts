import { doc, getDoc } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import type { Existente, FilaNormalizada } from "@/lib/importacion/bduar";

// Solo LECTURA: busca en Firestore los jugadores del archivo que ya existen.
export async function buscarExistentes(filas: FilaNormalizada[]): Promise<Map<string, Existente>> {
  const db = getDb();
  const ids = filas.flatMap((f) => (f.jugador ? [f.jugador.id] : []));
  const existentes = new Map<string, Existente>();

  const LOTE = 50;
  for (let i = 0; i < ids.length; i += LOTE) {
    await Promise.all(
      ids.slice(i, i + LOTE).map(async (id) => {
        const jugador = await getDoc(doc(db, "jugadores", id));
        if (!jugador.exists()) return;
        const privado = await getDoc(doc(db, "jugadores", id, "privado", "datos"));
        existentes.set(id, {
          jugador: jugador.data(),
          privado: privado.exists() ? privado.data() : null,
        });
      }),
    );
  }
  return existentes;
}
