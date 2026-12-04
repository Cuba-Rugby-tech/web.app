"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  idEjercicio,
  type Ejercicio,
  type Grupo,
  type Rutina,
  type TestRM,
} from "@/lib/gimnasio";

// Gimnasio: lectura y escritura en Firestore (las reglas están en firestore.rules).

export async function leerEjercicios(): Promise<Ejercicio[]> {
  const snap = await getDocs(collection(getDb(), "gimnasioEjercicios"));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Ejercicio, "id">),
  }));
}

export async function crearEjercicio(
  nombre: string,
  grupo: Grupo,
  test: TestRM | null,
  uid: string,
) {
  await setDoc(doc(getDb(), "gimnasioEjercicios", idEjercicio(nombre)), {
    nombre: nombre.trim(),
    grupo,
    test,
    creado: serverTimestamp(),
    creadoPor: uid,
  });
}

export const borrarEjercicio = (id: string) =>
  deleteDoc(doc(getDb(), "gimnasioEjercicios", id));

export async function leerRutinas(divisionId: string): Promise<Rutina[]> {
  const snap = await getDocs(
    query(
      collection(getDb(), "gimnasioRutinas"),
      where("divisionId", "==", divisionId),
    ),
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Rutina, "id">) }))
    .filter((r) => r.temporada === String(TEMPORADA_ACTUAL))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

type DatosRutina = Pick<Rutina, "nombre" | "grupo" | "dias" | "ejercicios">;

// Firestore no acepta undefined: kg / pct van como null si no se usan
const limpiar = (d: DatosRutina) => ({
  nombre: d.nombre.trim(),
  grupo: d.grupo,
  dias: [...d.dias].sort(),
  ejercicios: d.ejercicios.map((l) => ({
    ejercicioId: l.ejercicioId,
    series: l.series,
    reps: l.reps,
    kg: l.kg ?? null,
    pct: l.pct ?? null,
  })),
});

export async function guardarRutina(
  id: string | null,
  divisionId: string,
  d: DatosRutina,
  uid: string,
) {
  const db = getDb();
  const comun = {
    ...limpiar(d),
    actualizada: serverTimestamp(),
    actualizadaPor: uid,
  };
  if (id) await updateDoc(doc(db, "gimnasioRutinas", id), comun);
  else
    await addDoc(collection(db, "gimnasioRutinas"), {
      ...comun,
      divisionId,
      temporada: String(TEMPORADA_ACTUAL),
    });
}

export const borrarRutina = (id: string) =>
  deleteDoc(doc(getDb(), "gimnasioRutinas", id));
