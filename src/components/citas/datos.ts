"use client";

import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where, type QueryConstraint } from "firebase/firestore";

import { type Cita, type DatosCita, type TipoCita } from "@/lib/citas";
import { getDb } from "@/lib/firebase/client";

const aCita = (d: { id: string; data: () => unknown }) => ({ id: d.id, ...(d.data() as Omit<Cita, "id">) }) as Cita;

const leer = async (...filtros: QueryConstraint[]) =>
  (await getDocs(query(collection(getDb(), "citas"), ...filtros))).docs.map(aCita);

// Las que gestiona un perfil: una consulta por tipo (las reglas exigen el filtro); el admin, todas
export async function leerCitasDeTipos(tipos: TipoCita[], todas: boolean): Promise<Cita[]> {
  if (todas) return leer();
  return (await Promise.all(tipos.map((t) => leer(where("tipo", "==", t))))).flat();
}

// Del jugador: las suyas + las de toda su división. Sin `tipos` (el propio jugador), todas las que puede ver.
export async function leerCitasDelJugador(jugadorId: string, divisionId: string, tipos?: TipoCita[], todas = false): Promise<Cita[]> {
  const porTipo = todas || !tipos ? [[]] : tipos.map((t) => [where("tipo", "==", t)]);
  const lotes = await Promise.all(
    porTipo.flatMap((f) => [
      leer(where("jugadorId", "==", jugadorId), ...f),
      divisionId ? leer(where("divisionId", "==", divisionId), where("jugadorId", "==", null), ...f) : Promise.resolve([]),
    ]),
  );
  return lotes.flat();
}

export async function guardarCita(id: string | null, c: DatosCita, uid: string) {
  const datos = { ...c, lugar: c.lugar.trim(), nota: c.nota.trim() };
  if (id) await updateDoc(doc(getDb(), "citas", id), { ...datos, actualizada: serverTimestamp() });
  else await addDoc(collection(getDb(), "citas"), { ...datos, creadaPor: uid, creada: serverTimestamp() });
}

export const borrarCita = (id: string) => deleteDoc(doc(getDb(), "citas", id));
