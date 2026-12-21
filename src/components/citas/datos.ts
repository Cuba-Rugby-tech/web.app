"use client";

import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, type QueryConstraint } from "firebase/firestore";

import { type Cita, type DatosCita, type TipoCita } from "@/lib/citas";
import { getDb } from "@/lib/firebase/client";

const aCita = (d: { id: string; data: () => unknown }) => ({ id: d.id, ...(d.data() as Omit<Cita, "id">) }) as Cita;

const leer = async (...filtros: QueryConstraint[]) =>
  (await getDocs(query(collection(getDb(), "citas"), ...filtros))).docs.map(aCita);

// Las que gestiona un perfil: una consulta por tipo (las reglas exigen el filtro); el admin, todas.
// Con `divisiones` (el AT), además una por división.
export async function leerCitasDeTipos(tipos: TipoCita[], todas: boolean, divisiones?: string[]): Promise<Cita[]> {
  if (todas) return leer();
  const filtros = tipos.flatMap((t) =>
    divisiones ? divisiones.map((d) => [where("tipo", "==", t), where("divisionId", "==", d)]) : [[where("tipo", "==", t)]],
  );
  return (await Promise.all(filtros.map((f) => leer(...f)))).flat();
}

// Del jugador: las suyas + las de toda su división. Sin `tipos` (el propio jugador), todas las que puede ver.
// `porDivision` (el AT): las individuales también se filtran por la división (lo exigen las reglas).
export async function leerCitasDelJugador(
  jugadorId: string,
  divisionId: string,
  tipos?: TipoCita[],
  todas = false,
  porDivision = false,
): Promise<Cita[]> {
  const porTipo = todas || !tipos ? [[]] : tipos.map((t) => [where("tipo", "==", t)]);
  const lotes = await Promise.all(
    porTipo.flatMap((f) => [
      leer(where("jugadorId", "==", jugadorId), ...(porDivision ? [where("divisionId", "==", divisionId)] : []), ...f),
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

// Borra primero el comentario privado (las reglas lo miran por el tipo de la cita) y después la cita
export async function borrarCita(id: string) {
  await deleteDoc(notaRef(id)).catch(() => {});
  await deleteDoc(doc(getDb(), "citas", id));
}

// Comentario privado del profesional: solo el rol de ese tipo y el admin (el jugador no lo lee)
const notaRef = (id: string) => doc(getDb(), "citas", id, "privado", "nota");

export async function leerNotaPrivada(id: string): Promise<string> {
  const s = await getDoc(notaRef(id));
  return s.exists() ? String(s.data().texto ?? "") : "";
}

// Vacío = se borra
export async function guardarNotaPrivada(id: string, texto: string) {
  const t = texto.trim();
  if (t) await setDoc(notaRef(id), { texto: t, actualizado: serverTimestamp() });
  else await deleteDoc(notaRef(id));
}
