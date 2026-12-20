import { collection, doc, getDocs, writeBatch } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";

const equiposDe = (anio: number) => collection(getDb(), "temporadas", String(anio), "equipos");

// Copia los equipos de una temporada a otra (mismos ids: el equipo de cada jugador sigue valiendo).
// Con reemplazar, borra antes los equipos que ya tenga el año destino (botón "Rehacer").
export async function copiarEquipos(desde: number, hacia: number, reemplazar = false) {
  const [origen, destino] = await Promise.all([getDocs(equiposDe(desde)), getDocs(equiposDe(hacia))]);
  if (origen.empty) return 0;
  const batch = writeBatch(getDb());
  if (reemplazar) for (const d of destino.docs) batch.delete(d.ref);
  for (const d of origen.docs) batch.set(doc(equiposDe(hacia), d.id), d.data());
  await batch.commit();
  return origen.size;
}

// Al empezar el año los equipos pasan solos: si la temporada no tiene equipos, copia los del año anterior.
// Lo llama quien puede escribir equipos (admin y coordinación) al entrar.
export async function asegurarEquipos(anio: number) {
  if (!(await getDocs(equiposDe(anio))).empty) return 0;
  return copiarEquipos(anio - 1, anio);
}
