"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import {
  idPlan,
  normalizarCategoria,
  resumenPlan,
  type BloquePlan,
  type DatosEjercicioCampo,
  type EjercicioCampo,
  type PlanSesion,
  type PlantillaPlan,
  type SesionDivision,
  type ResumenPlan,
} from "@/lib/entrenamientos";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

const col = () => collection(getDb(), "entrenamientoEjercicios");

export async function leerEjerciciosCampo(): Promise<EjercicioCampo[]> {
  const s = await getDocs(col());
  return s.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      nombre: String(x.nombre ?? ""),
      categoria: normalizarCategoria(String(x.categoria ?? "")),
      objetivo: String(x.objetivo ?? ""),
      descripcion: String(x.descripcion ?? ""),
      minutos: typeof x.minutos === "number" ? x.minutos : null,
      jugadores: String(x.jugadores ?? ""),
      video: typeof x.video === "string" ? x.video : null,
      creadoPor: typeof x.creadoPor === "string" ? x.creadoPor : null,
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
  else await addDoc(col(), { ...datos, creadoPor: uid });
}

export const borrarEjercicioCampo = (id: string) => deleteDoc(doc(col(), id));

// ---------- Planes por sesión ----------

const refPlan = (id: string) => doc(getDb(), "entrenamientoPlanes", id);
const refMes = (divisionId: string, mes: string) => doc(getDb(), "entrenamientoMes", `${divisionId}_${mes}`);

// Resumen del mes (KPIs y qué sesiones tienen plan): { idPlan: { minutos, ejercicios } }
export async function leerResumenMes(divisionId: string, mes: string): Promise<Record<string, ResumenPlan>> {
  const s = await getDoc(refMes(divisionId, mes));
  return s.exists() ? ((s.data().planes ?? {}) as Record<string, ResumenPlan>) : {};
}

export async function leerPlan(id: string): Promise<PlanSesion | null> {
  const s = await getDoc(refPlan(id));
  if (!s.exists()) return null;
  const d = s.data();
  const bloques = ((d.bloques ?? []) as BloquePlan[]).map((b) => ({ ...b, categoria: normalizarCategoria(String(b.categoria)) }));
  return { id: s.id, divisionId: d.divisionId, fecha: d.fecha, hora: d.hora, bloques };
}

// Guarda el plan y su resumen del mes en una transacción (el KPI queda precalculado)
export async function guardarPlan(divisionId: string, fecha: string, hora: string, bloques: BloquePlan[], uid: string) {
  const id = idPlan(divisionId, fecha, hora);
  const mes = fecha.slice(0, 7);
  const limpios = bloques.map((b) => ({
    ejercicioId: b.ejercicioId,
    nombre: b.nombre.trim(),
    categoria: b.categoria,
    minutos: b.minutos,
    nota: b.nota.trim(),
  }));
  await runTransaction(getDb(), async (tx) => {
    const m = await tx.get(refMes(divisionId, mes));
    const planes = m.exists() ? { ...(m.data().planes ?? {}) } : {};
    planes[id] = resumenPlan(limpios);
    tx.set(refPlan(id), {
      divisionId,
      fecha,
      hora,
      mes,
      temporada: String(TEMPORADA_ACTUAL),
      bloques: limpios,
      actualizado: serverTimestamp(),
      actualizadoPor: uid,
    });
    tx.set(refMes(divisionId, mes), { divisionId, mes, planes });
  });
}

export async function borrarPlan(divisionId: string, fecha: string, hora: string) {
  const id = idPlan(divisionId, fecha, hora);
  const mes = fecha.slice(0, 7);
  await runTransaction(getDb(), async (tx) => {
    const m = await tx.get(refMes(divisionId, mes));
    const planes = m.exists() ? { ...(m.data().planes ?? {}) } : {};
    delete planes[id];
    tx.delete(refPlan(id));
    tx.set(refMes(divisionId, mes), { divisionId, mes, planes });
  });
}

// ---------- Plantillas de plan ----------

const colPlantillas = () => collection(getDb(), "entrenamientoPlantillas");

const limpiar = (bloques: BloquePlan[]) =>
  bloques.map((b) => ({ ejercicioId: b.ejercicioId, nombre: b.nombre.trim(), categoria: b.categoria, minutos: b.minutos, nota: b.nota.trim() }));

export async function leerPlantillas(): Promise<PlantillaPlan[]> {
  const s = await getDocs(colPlantillas());
  return s.docs
    .map((d) => {
      const x = d.data();
      const bloques = ((x.bloques ?? []) as BloquePlan[]).map((b) => ({ ...b, categoria: normalizarCategoria(String(b.categoria)) }));
      return { id: d.id, nombre: String(x.nombre ?? ""), bloques, creadoPor: String(x.creadoPor ?? "") };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export async function guardarPlantilla(id: string | null, nombre: string, bloques: BloquePlan[], uid: string) {
  const datos = { nombre: nombre.trim(), bloques: limpiar(bloques), actualizado: serverTimestamp(), actualizadoPor: uid };
  if (id) await updateDoc(doc(colPlantillas(), id), datos);
  else await addDoc(colPlantillas(), { ...datos, creadoPor: uid });
}

export const borrarPlantilla = (id: string) => deleteDoc(doc(colPlantillas(), id));

// Copia los bloques a cada sesión (plan + resumen del mes, como al guardar a mano). Devuelve cuántas se guardaron.
export async function asignarPlantilla(bloques: BloquePlan[], sesiones: SesionDivision[], uid: string): Promise<number> {
  let n = 0;
  for (const s of sesiones) {
    await guardarPlan(s.divisionId, s.fecha, s.hora, bloques, uid);
    n++;
  }
  return n;
}
