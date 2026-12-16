"use client";

import { collection, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";

import { lesionesDeResumen, estadoPorLesiones, mismoResumen, resumenDeLesiones } from "@/lib/disponibilidad";
import { getDb } from "@/lib/firebase/client";
import { gestionaLesiones, type Lesion } from "@/lib/lesiones";
import type { Perfil } from "@/lib/types";

// Lesiones abiertas (activas o avisadas) de las divisiones dadas. El staff debe filtrar por sus divisiones.
export async function leerLesionesAbiertas(divisiones: string[]): Promise<Lesion[]> {
  if (!divisiones.length) return [];
  const lotes: string[][] = [];
  for (let i = 0; i < divisiones.length; i += 10) lotes.push(divisiones.slice(i, i + 10));
  const snaps = await Promise.all(
    lotes.map((ds) =>
      getDocs(query(collection(getDb(), "lesiones"), where("estado", "in", ["activa", "avisada"]), where("divisionId", "in", ds))),
    ),
  );
  return snaps.flatMap((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }) as Lesion));
}

// ---------- Resumen de disponibilidad (disponibilidad/{división}) ----------
// Solo el estado de cada jugador con lesión abierta. Lo lee el preparador físico, que no ve las lesiones.

const resumenRef = (divisionId: string) => doc(getDb(), "disponibilidad", divisionId);

async function leerResumen(divisionId: string): Promise<Record<string, string>> {
  const s = await getDoc(resumenRef(divisionId));
  return s.exists() ? ((s.data().jugadores ?? {}) as Record<string, string>) : {};
}

// Si el resumen no coincide con las lesiones, lo corrige (también lo llena la primera vez)
async function sincronizarResumen(divisiones: string[], lesiones: Lesion[]) {
  for (const div of divisiones) {
    const calculado = resumenDeLesiones(lesiones.filter((l) => l.divisionId === div));
    if (mismoResumen(calculado, await leerResumen(div))) continue;
    await setDoc(resumenRef(div), { jugadores: calculado, actualizada: serverTimestamp() });
  }
}

// Disponibilidad de las divisiones: el PF la lee del resumen; los demás, de las lesiones (y quien las gestiona
// corrige el resumen si quedó desactualizado).
export async function leerDisponibilidad(perfil: Perfil, divisiones: string[]): Promise<Lesion[]> {
  if (perfil.rol === "preparador") {
    const rs = await Promise.all(divisiones.map(async (d) => lesionesDeResumen(d, await leerResumen(d))));
    return rs.flat();
  }
  const lesiones = await leerLesionesAbiertas(divisiones);
  if (gestionaLesiones(perfil)) sincronizarResumen(divisiones, lesiones).catch(() => undefined);
  return lesiones;
}

// Disponibilidad de un jugador (ficha): el PF desde el resumen
export async function leerDisponibilidadDeJugador(jugadorId: string, divisionId: string): Promise<Lesion[]> {
  const r = await leerResumen(divisionId);
  return lesionesDeResumen(divisionId, r[jugadorId] ? { [jugadorId]: r[jugadorId] } : {});
}

// Staff / médico / Capitanía / admin: recalcula el estado del jugador después de cargar, editar o borrar una lesión
export async function actualizarResumenJugador(jugadorId: string, divisionId: string) {
  const s = await getDocs(
    query(collection(getDb(), "lesiones"), where("jugadorId", "==", jugadorId), where("divisionId", "==", divisionId)),
  );
  const estado = estadoPorLesiones(s.docs.map((d) => d.data() as Lesion));
  await setDoc(
    resumenRef(divisionId),
    { jugadores: { [jugadorId]: estado ?? deleteField() }, actualizada: serverTimestamp() },
    { merge: true },
  );
}

// Jugador: marca "a revisar" al avisar una lesión, o lo saca si ya no le quedan avisos. Las reglas solo le dejan
// tocar su propio estado y solo si es "a revisar" (si está lesionado o en recuperación, no cambia nada).
export async function avisoEnResumen(jugadorId: string, divisionId: string, quedanAvisos: boolean) {
  await setDoc(
    resumenRef(divisionId),
    { jugadores: { [jugadorId]: quedanAvisos ? "revisar" : deleteField() }, actualizada: serverTimestamp() },
    { merge: true },
  ).catch(() => undefined);
}

// Apto médico anual: fecha de vencimiento (null = borrar)
export async function guardarApto(jugadorId: string, aptoHasta: string | null, uid: string) {
  await updateDoc(doc(getDb(), "jugadores", jugadorId), { aptoHasta, aptoPor: uid, aptoActualizado: serverTimestamp() });
}
