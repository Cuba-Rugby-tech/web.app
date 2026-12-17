"use client";

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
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
  inicioPorDefecto,
  OBJETIVOS_POR_DEFECTO,
  totalAgua,
  type ControlAntropometrico,
  type KpiNutricion,
  type ObjetivosNutricion,
  type OrigenControl,
  type RegistroAgua,
} from "@/lib/nutricion";
import type { Jugador } from "@/lib/types";

// Nutrición en Firestore (ver firestore.rules):
//  - nutricion/{jugadorId}: objetivos (los carga la nutricionista)
//  - jugadores/{id}/antropometria/{AAAA-MM-DD | casa-AAAA-MM-DD}: controles de consultorio y peso en casa
//  - hidratacion/{jugadorId}_{AAAA-MM-DD}: agua del día y color de orina (los registra el jugador)
//  - nutricionKpi/{AAAA}: totales para el Inicio de la nutricionista (se actualizan al guardar controles y objetivos)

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
    pesoObjetivoKg: o.pesoObjetivoKg,
    actualizada: serverTimestamp(),
    actualizadaPor: uid,
  });
  // KPI "en peso objetivo" del año en curso
  await setDoc(
    doc(getDb(), "nutricionKpi", String(new Date().getFullYear())),
    { objetivos: { [jugadorId]: o.pesoObjetivoKg ?? deleteField() } },
    { merge: true },
  );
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
      estaturaM: x.estaturaM ?? null,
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
  estaturaM: number | null;
  divisionId: string;
  uid: string;
}) {
  await setDoc(doc(getDb(), "jugadores", p.jugadorId, "antropometria", idControl(p.origen, p.fecha)), {
    fecha: p.fecha,
    origen: p.origen,
    pesoKg: p.pesoKg,
    adiposaG: p.adiposaG,
    muscularG: p.muscularG,
    estaturaM: p.estaturaM,
    divisionId: p.divisionId,
    temporada: Number(p.fecha.slice(0, 4)),
    cargadoPor: p.uid,
    creado: serverTimestamp(),
  });
  await actualizarKpi(p.jugadorId, p.origen, Number(p.fecha.slice(0, 4)));
}

export async function borrarControl(jugadorId: string, controlId: string) {
  await deleteDoc(doc(getDb(), "jugadores", jugadorId, "antropometria", controlId));
  const casa = controlId.startsWith("casa-");
  await actualizarKpi(jugadorId, casa ? "casa" : "consultorio", Number(controlId.replace("casa-", "").slice(0, 4)));
}

// Reescribe los pesos del jugador de ese año y origen en nutricionKpi/{año} (la nutricionista los de consultorio,
// el jugador los de casa; las reglas solo le dejan tocar su propia entrada de "casa").
async function actualizarKpi(jugadorId: string, origen: OrigenControl, anio: number) {
  const ps = (await leerControles(jugadorId))
    .filter((c) => c.origen === origen && c.temporada === anio)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((c) => ({ f: c.fecha, kg: c.pesoKg }));
  const campo = origen === "casa" ? "casa" : "controles";
  await setDoc(doc(getDb(), "nutricionKpi", String(anio)), { [campo]: { [jugadorId]: ps.length ? ps : deleteField() } }, { merge: true });
}

// ---------- KPIs del Inicio de la nutricionista ----------

export async function leerKpi(anio: number): Promise<KpiNutricion> {
  const x = (await getDoc(doc(getDb(), "nutricionKpi", String(anio)))).data() ?? {};
  return {
    inicio: typeof x.inicio === "string" ? x.inicio : inicioPorDefecto(anio),
    limite: typeof x.limite === "string" ? x.limite : null,
    meta: typeof x.meta === "number" ? x.meta : null,
    controles: x.controles ?? {},
    casa: x.casa ?? {},
    objetivos: x.objetivos ?? {},
  };
}

export async function guardarObjetivoMediciones(anio: number, o: { inicio: string; limite: string | null; meta: number | null }) {
  await setDoc(doc(getDb(), "nutricionKpi", String(anio)), { inicio: o.inicio, limite: o.limite, meta: o.meta }, { merge: true });
}

// Meta por defecto: todos los jugadores activos
export async function contarJugadoresActivos(): Promise<number> {
  const col = collection(getDb(), "jugadores");
  const [todos, inactivos] = await Promise.all([getCountFromServer(col), getCountFromServer(query(col, where("activo", "==", false)))]);
  return todos.data().count - inactivos.data().count;
}

export interface ProximoControl {
  jugadorId: string;
  fecha: string;
  nota: string;
}

export async function leerProximosControles(desde: string, n = 8): Promise<ProximoControl[]> {
  const s = await getDocs(query(collection(getDb(), "nutricion"), where("proximoControl", ">=", desde), orderBy("proximoControl"), limit(n)));
  return s.docs.map((d) => ({ jugadorId: d.id, fecha: d.data().proximoControl as string, nota: (d.data().proximoControlNota as string) ?? "" }));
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
