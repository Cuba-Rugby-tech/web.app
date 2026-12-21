"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  deleteField,
  type DocumentData,
  FieldPath,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { combinarMarcas, marcasDeTemporada, type FilaRanking, type Marcas } from "@/lib/ranking";
import type { Jugador } from "@/lib/types";
import {
  idEjercicio,
  type DetalleEjercicio,
  type Ejercicio,
  type Grupo,
  type Rutina,
  type TestRM,
  idSesion,
  type Registro,
  type SesionGimnasio,
  idSemana,
  lunesDe,
  OBJETIVO_SEMANAL,
  totalesSemana,
  type TotalJugador,
  idAviso,
  type AvisoGimnasio,
  type RutinaIndividual,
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

// Borra el ejercicio propio y su video / nota
export const borrarEjercicio = (id: string) =>
  Promise.all([
    deleteDoc(doc(getDb(), "gimnasioEjercicios", id)),
    deleteDoc(doc(getDb(), "gimnasioDetalles", id)),
  ]);

// Video y nota de cada ejercicio (gimnasioDetalles/{ejercicioId})
export async function leerDetalles(): Promise<Record<string, DetalleEjercicio>> {
  const snap = await getDocs(collection(getDb(), "gimnasioDetalles"));
  return Object.fromEntries(
    snap.docs.map((d) => [
      d.id,
      { video: d.data().video ?? null, nota: d.data().nota ?? null },
    ]),
  );
}

// Sin video ni nota se borra el documento
export async function guardarDetalle(
  ejercicioId: string,
  d: DetalleEjercicio,
  uid: string,
) {
  const ref = doc(getDb(), "gimnasioDetalles", ejercicioId);
  const video = d.video?.trim() || null;
  const nota = d.nota?.trim() || null;
  if (!video && !nota) return deleteDoc(ref);
  await setDoc(ref, {
    video,
    nota,
    actualizado: serverTimestamp(),
    actualizadoPor: uid,
  });
}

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

type DatosRutina = Pick<Rutina, "nombre" | "grupo" | "dias" | "ejercicios"> & Partial<Pick<Rutina, "semanas" | "inicio">>;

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
    bloque: l.bloque?.trim() || null,
    junto: !!l.junto,
    repsMax: l.repsMax ?? null,
    seg: !!l.seg,
    lado: !!l.lado,
    // Pasadas / acondicionamiento y pausa (12/2026)
    m: !!l.m,
    int: l.int ?? null,
    pausa: l.pausa ?? null,
    pausaDoble: !!l.pausaDoble,
    prog: l.prog?.length ? l.prog.map((w) => ({ series: w.series, reps: w.reps, carga: w.carga ?? null })) : null,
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
    // Plan en varias semanas (solo rutinas de división)
    semanas: d.semanas ?? null,
    inicio: d.semanas ? (d.inicio ?? null) : null,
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

export async function leerRutina(id: string): Promise<Rutina | null> {
  const s = await getDoc(doc(getDb(), "gimnasioRutinas", id));
  return s.exists() ? { id: s.id, ...(s.data() as Omit<Rutina, "id">) } : null;
}

// ---------- Sesiones ----------

export async function leerSesiones(
  divisionId: string,
): Promise<SesionGimnasio[]> {
  const snap = await getDocs(
    query(
      collection(getDb(), "gimnasioSesiones"),
      where("divisionId", "==", divisionId),
    ),
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<SesionGimnasio, "id">) }))
    .filter((s) => s.temporada === String(TEMPORADA_ACTUAL))
    .sort(
      (a, b) =>
        b.fecha.localeCompare(a.fecha) ||
        a.rutinaNombre.localeCompare(b.rutinaNombre, "es"),
    );
}

// La sesión en tiempo real (varias personas pueden registrar a la vez). null = todavía no existe.
export function escucharSesion(
  id: string,
  alCambiar: (s: SesionGimnasio | null) => void,
  alFallar: (e: Error) => void,
) {
  return onSnapshot(
    doc(getDb(), "gimnasioSesiones", id),
    (s) =>
      alCambiar(
        s.exists()
          ? { id: s.id, ...(s.data() as Omit<SesionGimnasio, "id">) }
          : null,
      ),
    alFallar,
  );
}

// Crea la sesión si no existe (si otro la creó recién, no la pisa)
async function asegurarSesion(p: {
  divisionId: string;
  fecha: string;
  rutinaId: string;
  rutinaNombre: string;
  uid: string;
}) {
  const db = getDb();
  const ref = doc(
    db,
    "gimnasioSesiones",
    idSesion(p.divisionId, p.fecha, p.rutinaId),
  );
  await runTransaction(db, async (t) => {
    if ((await t.get(ref)).exists()) return;
    t.set(ref, {
      divisionId: p.divisionId,
      fecha: p.fecha,
      semana: lunesDe(p.fecha),
      rutinaId: p.rutinaId,
      rutinaNombre: p.rutinaNombre,
      temporada: String(TEMPORADA_ACTUAL),
      duracion: null,
      registros: {},
      creada: serverTimestamp(),
      creadaPor: p.uid,
      actualizada: serverTimestamp(),
    });
  });
  return ref;
}

type DatosSesion = Parameters<typeof asegurarSesion>[0];

// Guarda (o borra, con null) el registro de un jugador, sin tocar los de los demás
export async function guardarRegistro(
  p: DatosSesion,
  jugadorId: string,
  r: Registro | null,
) {
  const ref = await asegurarSesion(p);
  await updateDoc(
    ref,
    new FieldPath("registros", jugadorId),
    r ?? deleteField(),
    "semana",
    lunesDe(p.fecha),
    "actualizada",
    serverTimestamp(),
  );
  await recalcularSemana(p.divisionId, p.fecha);
}

export async function guardarDuracion(p: DatosSesion, duracion: number | null) {
  const ref = await asegurarSesion(p);
  await updateDoc(ref, {
    duracion,
    semana: lunesDe(p.fecha),
    actualizada: serverTimestamp(),
  });
  await recalcularSemana(p.divisionId, p.fecha);
}

// ---------- KPIs ----------

// Recalcula los totales de la semana de esa fecha a partir de sus sesiones (gimnasioSemanas).
// Se llama después de cada cambio; así el Inicio lee un solo documento por división y semana.
export async function recalcularSemana(divisionId: string, fecha: string) {
  const db = getDb();
  const lunes = lunesDe(fecha);
  const snap = await getDocs(
    query(
      collection(db, "gimnasioSesiones"),
      where("divisionId", "==", divisionId),
      where("semana", "==", lunes),
    ),
  );
  const sesiones = snap.docs.map((d) => d.data() as SesionGimnasio);
  await setDoc(doc(db, "gimnasioSemanas", idSemana(divisionId, lunes)), {
    divisionId,
    lunes,
    jugadores: totalesSemana(sesiones),
    actualizada: serverTimestamp(),
  });
}

// Totales de varias divisiones para una semana: { jugadorId: totales }
export async function leerSemana(
  divisiones: string[],
  lunes: string,
): Promise<Record<string, TotalJugador>> {
  const docs = await Promise.all(
    divisiones.map((d) =>
      getDoc(doc(getDb(), "gimnasioSemanas", idSemana(d, lunes))),
    ),
  );
  return Object.assign(
    {},
    ...docs.map(
      (s) => (s.data()?.jugadores ?? {}) as Record<string, TotalJugador>,
    ),
  );
}

// Objetivo de sesiones por semana de cada división (por defecto OBJETIVO_SEMANAL)
export async function leerObjetivos(
  divisiones: string[],
): Promise<Record<string, number>> {
  const docs = await Promise.all(
    divisiones.map((d) => getDoc(doc(getDb(), "gimnasioConfig", d))),
  );
  return Object.fromEntries(
    divisiones.map((d, i) => [
      d,
      Number(docs[i].data()?.objetivoSemanal ?? OBJETIVO_SEMANAL),
    ]),
  );
}

export async function guardarObjetivo(
  divisionId: string,
  objetivoSemanal: number,
  uid: string,
) {
  await setDoc(doc(getDb(), "gimnasioConfig", divisionId), {
    objetivoSemanal,
    actualizada: serverTimestamp(),
    actualizadaPor: uid,
  });
}

// ---------- Avisos del jugador (ampliación autorizada 12/2026) ----------

const aAviso = (d: { id: string; data: () => unknown }) =>
  ({ id: d.id, ...(d.data() as Omit<AvisoGimnasio, "id">) }) as AvisoGimnasio;

// Avisos de una semana (Inicio): una consulta por división
export async function leerAvisosSemana(
  divisiones: string[],
  lunes: string,
): Promise<AvisoGimnasio[]> {
  const snaps = await Promise.all(
    divisiones.map((d) =>
      getDocs(
        query(
          collection(getDb(), "gimnasioAvisos"),
          where("divisionId", "==", d),
          where("semana", "==", lunes),
        ),
      ),
    ),
  );
  return snaps.flatMap((s) => s.docs.map(aAviso));
}

// Avisos de una división (ficha y sesión)
export async function leerAvisosDivision(
  divisionId: string,
): Promise<AvisoGimnasio[]> {
  const s = await getDocs(
    query(
      collection(getDb(), "gimnasioAvisos"),
      where("divisionId", "==", divisionId),
    ),
  );
  return s.docs.map(aAviso);
}

// Los avisos propios (jugador)
export async function leerMisAvisos(
  jugadorId: string,
): Promise<AvisoGimnasio[]> {
  const s = await getDocs(
    query(
      collection(getDb(), "gimnasioAvisos"),
      where("jugadorId", "==", jugadorId),
    ),
  );
  return s.docs
    .map(aAviso)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function guardarAviso(a: Omit<AvisoGimnasio, "id" | "semana">) {
  await setDoc(
    doc(getDb(), "gimnasioAvisos", idAviso(a.jugadorId, a.fecha, a.rutinaId)),
    { ...a, semana: lunesDe(a.fecha), creado: serverTimestamp() },
  );
}

export const borrarAviso = (id: string) =>
  deleteDoc(doc(getDb(), "gimnasioAvisos", id));

// ---------- Rutinas individuales ----------

const aIndividual = (id: string, d: DocumentData): RutinaIndividual =>
  ({ id, ...(d as Omit<RutinaIndividual, "id">), hasta: d.hasta ?? null });

// divisionId: el staff y el AT necesitan filtrar por su división (las reglas lo exigen en la consulta)
export async function leerIndividuales(jugadorId: string, divisionId?: string): Promise<RutinaIndividual[]> {
  const filtros = [where("jugadorId", "==", jugadorId), ...(divisionId ? [where("divisionId", "==", divisionId)] : [])];
  const s = await getDocs(query(collection(getDb(), "gimnasioIndividuales"), ...filtros));
  return s.docs
    .map((d) => aIndividual(d.id, d.data()))
    .filter((r) => r.temporada === String(TEMPORADA_ACTUAL))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export async function guardarIndividual(
  id: string | null,
  jugador: { id: string; divisionActual: string },
  d: DatosRutina,
  hasta: string | null,
  uid: string,
) {
  const db = getDb();
  const comun = { ...limpiar(d), hasta, actualizada: serverTimestamp(), actualizadaPor: uid };
  if (id) await updateDoc(doc(db, "gimnasioIndividuales", id), comun);
  else
    await addDoc(collection(db, "gimnasioIndividuales"), {
      ...comun,
      jugadorId: jugador.id,
      divisionId: jugador.divisionActual,
      temporada: String(TEMPORADA_ACTUAL),
    });
}

export const borrarIndividual = (id: string) => deleteDoc(doc(getDb(), "gimnasioIndividuales", id));

// ---------- Ranking (autorizado 12/2026) ----------
// Una ficha por jugador con su nombre, su puesto y su mejor marca de la temporada por ejercicio.

const temporadaRanking = () => String(TEMPORADA_ACTUAL);

const fichaRanking = (j: Pick<Jugador, "id" | "nombre" | "apellido" | "puestoNumero" | "divisionActual">, ejercicios: Marcas) => ({
  divisionId: j.divisionActual,
  temporada: temporadaRanking(),
  nombre: `${j.nombre} ${j.apellido}`,
  puesto: j.puestoNumero ?? null,
  ejercicios,
  actualizado: serverTimestamp(),
});

export async function leerRanking(divisionId: string): Promise<FilaRanking[]> {
  const s = await getDocs(query(collection(getDb(), "gimnasioRanking"), where("divisionId", "==", divisionId)));
  return s.docs
    .map((d) => ({ jugadorId: d.id, ...(d.data() as Omit<FilaRanking, "jugadorId">) }))
    .filter((f) => f.temporada === temporadaRanking());
}

// Suma marcas nuevas a la ficha del jugador (queda la mejor de cada ejercicio). Si falla, no corta el guardado.
export async function sumarAlRanking(
  j: Pick<Jugador, "id" | "nombre" | "apellido" | "puestoNumero" | "divisionActual">,
  nuevas: Marcas,
) {
  if (!Object.keys(nuevas).length) return;
  try {
    const ref = doc(getDb(), "gimnasioRanking", j.id);
    // Si todavía no existe, el jugador no la puede leer: arranca vacía
    const previa = await getDoc(ref).catch(() => null);
    const d = previa?.exists() ? (previa.data() as Omit<FilaRanking, "jugadorId">) : null;
    const base = d && d.temporada === temporadaRanking() && d.divisionId === j.divisionActual ? d.ejercicios : {};
    await setDoc(ref, fichaRanking(j, combinarMarcas(base, nuevas)));
  } catch (e) {
    console.error("No se pudo actualizar el ranking", e);
  }
}

// Rearma el ranking de la división desde las sesiones y los avisos de la temporada (PF, Capitanía, admin)
export async function recalcularRanking(divisionId: string, jugadores: Jugador[]) {
  const [sesiones, avisos, actuales] = await Promise.all([
    leerSesiones(divisionId),
    leerAvisosDivision(divisionId),
    leerRanking(divisionId),
  ]);
  const marcas = marcasDeTemporada(sesiones, avisos, temporadaRanking());
  const db = getDb();
  // Una ficha por jugador de la división, aunque no tenga marcas: así el ranking muestra quién falta registrar
  await Promise.all([
    ...jugadores.map((j) => setDoc(doc(db, "gimnasioRanking", j.id), fichaRanking(j, marcas[j.id] ?? {}))),
    ...actuales
      .filter((f) => !jugadores.some((j) => j.id === f.jugadorId))
      .map((f) => deleteDoc(doc(db, "gimnasioRanking", f.jugadorId))),
  ]);
}
