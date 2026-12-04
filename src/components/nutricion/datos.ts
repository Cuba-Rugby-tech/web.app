"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import type { Horario } from "@/lib/horarios";
import {
  idControl,
  idHidratacion,
  OBJETIVOS_POR_DEFECTO,
  totalAgua,
  type ControlAntropometrico,
  type ObjetivosNutricion,
  type OrigenControl,
  type RegistroAgua,
} from "@/lib/nutricion";
import type { Jugador } from "@/lib/types";

// Nutrición en Firestore (ver firestore.rules):
//  - nutricion/{jugadorId}: objetivos (los carga la nutricionista)
//  - jugadores/{id}/antropometria/{AAAA-MM-DD | casa-AAAA-MM-DD}: controles de consultorio y peso en casa
//  - hidratacion/{jugadorId}_{AAAA-MM-DD}: agua del día y color de orina (los registra el jugador)

export async function leerJugador(jugadorId: string): Promise<Jugador | null> {
  const s = await getDoc(doc(getDb(), "jugadores", jugadorId));
  return s.exists() ? { id: s.id, ...(s.data() as Omit<Jugador, "id">) } : null;
}

export async function leerJugadoresDivision(divisionId: string): Promise<Jugador[]> {
  const s = await getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "==", divisionId)));
  return s.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
    .filter((j) => j.activo !== false)
    .sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"));
}

export async function leerHorarios(divisionId: string): Promise<Horario[]> {
  const s = await getDoc(doc(getDb(), "divisiones", divisionId));
  return (s.data()?.horarios ?? []) as Horario[];
}

// ---------- Objetivos ----------

export async function leerObjetivos(jugadorId: string): Promise<{ objetivos: ObjetivosNutricion; cargados: boolean }> {
  const s = await getDoc(doc(getDb(), "nutricion", jugadorId));
  if (!s.exists()) return { objetivos: OBJETIVOS_POR_DEFECTO, cargados: false };
  const x = s.data() as Partial<ObjetivosNutricion>;
  return { objetivos: { ...OBJETIVOS_POR_DEFECTO, ...x, minerales: x.minerales ?? {} }, cargados: true };
}

export async function guardarObjetivos(jugadorId: string, o: ObjetivosNutricion, uid: string) {
  await setDoc(doc(getDb(), "nutricion", jugadorId), {
    jugadorId,
    mtb: o.mtb,
    gaf: o.gaf,
    kcal: o.kcal,
    hcGkg: o.hcGkg,
    protGkg: o.protGkg,
    minerales: o.minerales,
    aguaMlKg: o.aguaMlKg,
    aguaExtraMl: o.aguaExtraMl,
    aguaIndicaciones: o.aguaIndicaciones,
    adiposaMinG: o.adiposaMinG,
    adiposaMaxG: o.adiposaMaxG,
    proximoControl: o.proximoControl,
    proximoControlNota: o.proximoControlNota,
    objetivos: o.objetivos,
    actualizada: serverTimestamp(),
    actualizadaPor: uid,
  });
}

// ---------- Antropometría ----------

export async function leerControles(jugadorId: string): Promise<ControlAntropometrico[]> {
  const s = await getDocs(collection(getDb(), "jugadores", jugadorId, "antropometria"));
  return s.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      fecha: x.fecha,
      origen: x.origen,
      pesoKg: x.pesoKg,
      adiposaG: x.adiposaG ?? null,
      muscularG: x.muscularG ?? null,
      divisionId: x.divisionId,
      temporada: x.temporada,
    } as ControlAntropometrico;
  });
}

export async function guardarControl(p: {
  jugadorId: string;
  fecha: string;
  origen: OrigenControl;
  pesoKg: number;
  adiposaG: number | null;
  muscularG: number | null;
  divisionId: string;
  uid: string;
}) {
  await setDoc(doc(getDb(), "jugadores", p.jugadorId, "antropometria", idControl(p.origen, p.fecha)), {
    fecha: p.fecha,
    origen: p.origen,
    pesoKg: p.pesoKg,
    adiposaG: p.adiposaG,
    muscularG: p.muscularG,
    divisionId: p.divisionId,
    temporada: Number(p.fecha.slice(0, 4)),
    cargadoPor: p.uid,
    creado: serverTimestamp(),
  });
}

export async function borrarControl(jugadorId: string, controlId: string) {
  await deleteDoc(doc(getDb(), "jugadores", jugadorId, "antropometria", controlId));
}

// ---------- Hidratación ----------

export interface DiaAgua {
  fecha: string;
  registros: RegistroAgua[];
  totalMl: number;
  orina: number | null;
}

export async function leerHidratacion(jugadorId: string, fechas: string[]): Promise<DiaAgua[]> {
  const ss = await Promise.all(fechas.map((f) => getDoc(doc(getDb(), "hidratacion", idHidratacion(jugadorId, f)))));
  return ss.map((s, i) => {
    const x = s.data();
    return {
      fecha: fechas[i],
      registros: (x?.registros ?? []) as RegistroAgua[],
      totalMl: typeof x?.totalMl === "number" ? x.totalMl : 0,
      orina: typeof x?.orina === "number" ? x.orina : null,
    };
  });
}

export async function guardarHidratacion(p: {
  jugadorId: string;
  divisionId: string;
  fecha: string;
  registros: RegistroAgua[];
  orina: number | null;
}) {
  await setDoc(doc(getDb(), "hidratacion", idHidratacion(p.jugadorId, p.fecha)), {
    jugadorId: p.jugadorId,
    divisionId: p.divisionId,
    fecha: p.fecha,
    registros: p.registros,
    totalMl: totalAgua(p.registros),
    orina: p.orina,
    actualizado: serverTimestamp(),
  });
}
