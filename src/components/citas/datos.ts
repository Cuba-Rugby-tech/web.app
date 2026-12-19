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

// Quien la crea queda guardado (uid y nombre). Al pasarla a toda la división, se borra la devolución.
export async function guardarCita(id: string | null, c: DatosCita, uid: string, nombre: string) {
  const { creadaPorNombre: _n, devolucion: _d, ...resto } = c;
  void _n;
  void _d;
  const datos = { ...resto, lugar: c.lugar.trim(), nota: c.nota.trim() };
  if (id)
    await updateDoc(doc(getDb(), "citas", id), { ...datos, ...(c.jugadorId == null ? { devolucion: null } : {}), actualizada: serverTimestamp() });
  else await addDoc(collection(getDb(), "citas"), { ...datos, creadaPor: uid, creadaPorNombre: nombre.trim().slice(0, 80) || null, creada: serverTimestamp() });
}

// Devolución del profesional (vacía = se borra). No se avisa al jugador.
export const guardarDevolucion = (id: string, texto: string) =>
  updateDoc(doc(getDb(), "citas", id), { devolucion: texto.trim() || null, actualizada: serverTimestamp() });

export const borrarCita = (id: string) => deleteDoc(doc(getDb(), "citas", id));
