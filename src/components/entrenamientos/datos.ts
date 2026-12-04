"use client";

import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";

import type { DatosEjercicioCampo, EjercicioCampo } from "@/lib/entrenamientos";
import { getDb } from "@/lib/firebase/client";

const col = () => collection(getDb(), "entrenamientoEjercicios");

export async function leerEjerciciosCampo(): Promise<EjercicioCampo[]> {
  const s = await getDocs(col());
  return s.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      nombre: String(x.nombre ?? ""),
      categoria: x.categoria,
      objetivo: String(x.objetivo ?? ""),
      descripcion: String(x.descripcion ?? ""),
      minutos: typeof x.minutos === "number" ? x.minutos : null,
      jugadores: String(x.jugadores ?? ""),
      video: typeof x.video === "string" ? x.video : null,
    };
  });
}

export async function guardarEjercicioCampo(id: string | null, d: DatosEjercicioCampo, uid: string) {
  const datos = {
    nombre: d.nombre.trim(),
    categoria: d.categoria,
    objetivo: d.objetivo.trim(),
    descripcion: d.descripcion.trim(),
    minutos: d.minutos,
    jugadores: d.jugadores.trim(),
    video: d.video?.trim() || null,
    actualizado: serverTimestamp(),
    actualizadoPor: uid,
  };
  if (id) await updateDoc(doc(col(), id), datos);
  else await addDoc(col(), datos);
}

export const borrarEjercicioCampo = (id: string) => deleteDoc(doc(col(), id));
