"use client";

import { collection, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";

import { detalleLesion, lesionDelEstado, lesionesDeResumen, mismoResumen, resumenCompleto } from "@/lib/disponibilidad";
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
// El estado de cada jugador con lesión abierta (jugadores) y lo básico de esa lesión (detalle: tipo + zona + lado, sin
// comentario, condición, fechas ni notas; decisión 12/2026). Lo lee el preparador físico, que no ve las lesiones.
// Los resúmenes viejos no tienen detalle: se completa solo al sincronizar.

const resumenRef = (divisionId: string) => doc(getDb(), "disponibilidad", divisionId);

interface Resumen {
  jugadores: Record<string, string>;
  detalle: Record<string, string>;
}

async function leerResumen(divisionId: string): Promise<Resumen> {
  const s = await getDoc(resumenRef(divisionId));
  const d = s.exists() ? s.data() : {};
  return { jugadores: (d.jugadores ?? {}) as Record<string, string>, detalle: (d.detalle ?? {}) as Record<string, string> };
}

// Si el resumen no coincide con las lesiones, lo corrige (también lo llena la primera vez)
async function sincronizarResumen(divisiones: string[], lesiones: Lesion[]) {
  for (const div of divisiones) {
    const calculado = resumenCompleto(lesiones.filter((l) => l.divisionId === div));
    const actual = await leerResumen(div);
    if (mismoResumen(calculado.jugadores, actual.jugadores) && mismoResumen(calculado.detalle, actual.detalle)) continue;
    await setDoc(resumenRef(div), { ...calculado, actualizada: serverTimestamp() });
  }
}

// Disponibilidad de las divisiones: el PF la lee del resumen; los demás, de las lesiones (y quien las gestiona
// corrige el resumen si quedó desactualizado).
export async function leerDisponibilidad(perfil: Perfil, divisiones: string[]): Promise<Lesion[]> {
  if (perfil.rol === "preparador") {
    const rs = await Promise.all(
      divisiones.map(async (d) => {
        const r = await leerResumen(d);
        return lesionesDeResumen(d, r.jugadores, r.detalle);
      }),
    );
    return rs.flat();
  }
  const lesiones = await leerLesionesAbiertas(divisiones);
  if (gestionaLesiones(perfil)) sincronizarResumen(divisiones, lesiones).catch(() => undefined);
  return lesiones;
}

// Disponibilidad de un jugador (ficha): el PF desde el resumen
export async function leerDisponibilidadDeJugador(jugadorId: string, divisionId: string): Promise<Lesion[]> {
  const r = await leerResumen(divisionId);
  return lesionesDeResumen(divisionId, r.jugadores[jugadorId] ? { [jugadorId]: r.jugadores[jugadorId] } : {}, r.detalle);
}

// Staff / médico / Capitanía / admin: recalcula el estado del jugador después de cargar, editar o borrar una lesión
export async function actualizarResumenJugador(jugadorId: string, divisionId: string) {
  const s = await getDocs(
    query(collection(getDb(), "lesiones"), where("jugadorId", "==", jugadorId), where("divisionId", "==", divisionId)),
  );
  const r = lesionDelEstado(s.docs.map((d) => d.data() as Lesion).filter((l) => l.estado !== "alta"));
  const detalle = r ? detalleLesion(r.lesion) : "";
  await setDoc(
    resumenRef(divisionId),
    {
      jugadores: { [jugadorId]: r?.estado ?? deleteField() },
      detalle: { [jugadorId]: detalle || deleteField() },
      actualizada: serverTimestamp(),
    },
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
