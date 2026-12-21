"use client";

import { addDoc, collection, deleteDoc, deleteField, doc, FieldPath, getDocs, onSnapshot, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";

import { DIVISIONES, TEMPORADA_ACTUAL, temporadaDe } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { bonus, marcador, planillaFinal, type Evento, type Reloj } from "@/lib/partidoVivo";
import type { DatosPartido, Partido, Planilla } from "@/lib/partidos";

// Partidos de una temporada (por defecto, la actual) de una o varias divisiones (el staff solo puede leer las suyas)
export async function leerPartidos(divisiones: string[], temporada: number = TEMPORADA_ACTUAL): Promise<Partido[]> {
  if (!divisiones.length) return [];
  const lotes: string[][] = [];
  for (let i = 0; i < divisiones.length; i += 10) lotes.push(divisiones.slice(i, i + 10));
  const snaps = await Promise.all(
    lotes.map((ds) =>
      getDocs(
        query(collection(getDb(), "partidos"), where("divisionId", "in", ds), where("temporada", "==", String(temporada))),
      ),
    ),
  );
  return snaps.flatMap((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Partido, "id">) })));
}

// Partidos de la temporada actual y de la siguiente: para mostrar los próximos sin importar el año
// (ej.: en diciembre ya se ve el fixture del año que viene). Los jugados se siguen viendo por temporada.
export async function leerPartidosVigentes(divisiones: string[]): Promise<Partido[]> {
  const [actual, siguiente] = await Promise.all([leerPartidos(divisiones), leerPartidos(divisiones, TEMPORADA_ACTUAL + 1)]);
  return [...actual, ...siguiente];
}

// Saca los ceros de cada línea (la planilla queda más chica)
function limpiarPlanilla(p: Planilla): Planilla {
  return Object.fromEntries(
    Object.entries(p).map(([jid, l]) => [jid, Object.fromEntries(Object.entries(l).filter(([k, v]) => k === "camiseta" || (v !== undefined && v !== 0 && v !== false)))]),
  ) as Planilla;
}

// Copia del partido para la agenda del jugador (agendaPartidos/{id}): sin planilla, formación ni resultado
const copiaAgenda = (x: Pick<Partido, "divisionId" | "equipoId" | "fecha" | "hora" | "rival" | "condicion" | "lugar" | "estado">) => ({
  divisionId: x.divisionId,
  equipoId: x.equipoId ?? null,
  fecha: x.fecha,
  hora: x.hora,
  rival: x.rival,
  condicion: x.condicion,
  lugar: x.lugar ?? null,
  estado: x.estado,
});

// Admin: crea o actualiza la copia de agenda de los partidos de hoy en adelante (los cargados antes de que existiera
// agendaPartidos no la tienen). Devuelve cuántos se copiaron y cuántos fallaron (datos viejos que no pasan las reglas).
export async function sincronizarAgenda(hoy: string): Promise<{ ok: number; error: number }> {
  const db = getDb();
  const ps = (await leerPartidosVigentes(DIVISIONES.map((d) => d.id))).filter((x) => x.fecha >= hoy);
  const r = await Promise.allSettled(ps.map((x) => setDoc(doc(db, "agendaPartidos", x.id), copiaAgenda(x))));
  const error = r.filter((x) => x.status === "rejected").length;
  return { ok: r.length - error, error };
}

export async function guardarPartido(p: {
  id: string | null;
  divisionId: string;
  equipoId: string | null;
  datos: DatosPartido;
  planilla: Planilla;
  uid: string;
  formacionDe?: string | null; // undefined = no se tocó la formación precargada
}) {
  const jugado = p.datos.estado === "jugado";
  const campos = {
    equipoId: p.equipoId,
    fecha: p.datos.fecha,
    hora: p.datos.hora,
    rival: p.datos.rival.trim(),
    rivalId: p.datos.rivalId ?? null,
    condicion: p.datos.condicion,
    lugar: p.datos.lugar?.trim() || null,
    mapa: p.datos.mapa?.trim() || null,
    torneo: p.datos.torneo?.trim() || null,
    estado: p.datos.estado,
    puntosFavor: jugado ? (p.datos.puntosFavor ?? null) : null,
    puntosContra: jugado ? (p.datos.puntosContra ?? null) : null,
    planilla: limpiarPlanilla(p.planilla), // se puede armar antes del partido
    ...(p.formacionDe !== undefined ? { formacionDe: p.formacionDe } : {}),
  };
  const db = getDb();
  // Copia para la agenda del jugador (sin planilla ni formación): se escribe junto con el partido
  const agenda = copiaAgenda({ ...campos, divisionId: p.divisionId });
  const lote = writeBatch(db);
  const ref = p.id ? doc(db, "partidos", p.id) : doc(collection(db, "partidos"));
  if (p.id) {
    lote.update(ref, { ...campos, actualizado: serverTimestamp() });
  } else {
    lote.set(ref, {
      ...campos,
      divisionId: p.divisionId,
      temporada: String(temporadaDe(p.datos.fecha)),
      creadoPor: p.uid,
      creado: serverTimestamp(),
    });
  }
  lote.set(doc(db, "agendaPartidos", ref.id), agenda);
  await lote.commit();
  return ref.id;
}

// Precarga la formación solo si el partido sigue sin planilla y nunca se precargó (si otro la armó recién, no la pisa)
export async function precargarFormacion(partidoId: string, planilla: Planilla, desdeId: string) {
  const db = getDb();
  const ref = doc(db, "partidos", partidoId);
  return runTransaction(db, async (t) => {
    const d = (await t.get(ref)).data();
    if (!d || Object.keys(d.planilla ?? {}).length > 0 || "formacionDe" in d) return false;
    t.update(ref, { planilla, formacionDe: desdeId, actualizado: serverTimestamp() });
    return true;
  });
}

// Vacía la planilla y no la vuelve a precargar
// Botón "Repetir formación anterior": reemplaza la planilla por la del último partido del mismo equipo
export const repetirFormacion = (partidoId: string, planilla: Planilla, desdeId: string) =>
  updateDoc(doc(getDb(), "partidos", partidoId), { planilla, formacionDe: desdeId, actualizado: serverTimestamp() });

export const vaciarFormacion = (partidoId: string) =>
  updateDoc(doc(getDb(), "partidos", partidoId), { planilla: {}, formacionDe: null, actualizado: serverTimestamp() });

export async function borrarPartido(id: string) {
  const db = getDb();
  const lote = writeBatch(db);
  lote.delete(doc(db, "partidos", id));
  lote.delete(doc(db, "agendaPartidos", id));
  await lote.commit();
}

// Guarda solo los jugadores que cambiaron (campo por campo): varias personas pueden armar la planilla a la vez
export async function guardarCambiosPlanilla(partidoId: string, antes: Planilla, despues: Planilla) {
  const cambios: unknown[] = [];
  for (const jid of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
    const a = antes[jid];
    const d = despues[jid];
    if (JSON.stringify(a) === JSON.stringify(d)) continue;
    cambios.push(new FieldPath("planilla", jid), d ?? deleteField());
  }
  if (!cambios.length) return;
  const [primero, valor, ...resto] = cambios;
  await updateDoc(doc(getDb(), "partidos", partidoId), primero as FieldPath, valor, ...resto, "actualizado", serverTimestamp());
}

// ---------- Partido en vivo ----------

// Eventos en tiempo real (el filtro por división lo exigen las reglas al staff)
export function escucharEventos(partidoId: string, divisionId: string, alCambiar: (es: Evento[]) => void, alFallar: (e: Error) => void) {
  return onSnapshot(
    query(collection(getDb(), "partidos", partidoId, "eventos"), where("divisionId", "==", divisionId)),
    (s) => alCambiar(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Evento, "id">) }))),
    alFallar,
  );
}

export async function agregarEvento(p: Pick<Partido, "id" | "divisionId">, e: Omit<Evento, "id" | "momento">, uid: string) {
  await addDoc(collection(getDb(), "partidos", p.id, "eventos"), {
    ...e,
    jugadorId: e.jugadorId ?? null,
    entraId: e.entraId ?? null,
    divisionId: p.divisionId,
    momento: Date.now(),
    creadoPor: uid,
  });
}

export const borrarEvento = (partidoId: string, eventoId: string) => deleteDoc(doc(getDb(), "partidos", partidoId, "eventos", eventoId));

export const guardarReloj = (partidoId: string, reloj: Reloj) =>
  updateDoc(doc(getDb(), "partidos", partidoId), { reloj, actualizado: serverTimestamp() });

// Cierra el partido: resultado, planilla (estadísticas, quién entró, minutos) y bonus URBA
export async function cerrarPartido(p: Partido, eventos: Evento[]) {
  const m = marcador(eventos);
  const b = bonus(m);
  await updateDoc(doc(getDb(), "partidos", p.id), {
    estado: "jugado",
    puntosFavor: m.propio,
    puntosContra: m.rival,
    planilla: planillaFinal(p.planilla ?? {}, eventos, p.reloj?.duracion ?? 40),
    bonusOfensivo: b.ofensivo,
    bonusDefensivo: b.defensivo,
    actualizado: serverTimestamp(),
  });
}
