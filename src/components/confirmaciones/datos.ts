"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from "firebase/firestore";

import {
  chicosDelLink,
  cierreDe,
  citacionInicial,
  idConfirmacionesMes,
  idConvocatoria,
  limpiarMotivo,
  linkDesactualizado,
  nuevoToken,
  type Citacion,
  type EsperadoLink,
  type EstadoConfirmacion,
  type LinkConfirmacion,
  type MapaConfirmacion,
  type RespuestaConfirmacion,
  type ResumenConfirmacion,
} from "@/lib/confirmaciones";
import { TEMPORADA_ACTUAL, temporadaDe } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

// Convocatoria (división + día) con su link: confirmaciones/{token}, …/privado/mapa (alias → jugadorId, solo staff)
// y …/respuestas/{alias}. El documento (DNI) nunca va en el link público.
// ⚠️ Regla de oro: la app no envía nada; el staff pasa el link a mano.

const aLink = (d: DocumentData): LinkConfirmacion => ({
  convocatoriaId: d.convocatoriaId,
  divisionId: d.divisionId,
  temporada: d.temporada,
  division: d.division,
  citacion: d.citacion,
  partidos: d.partidos ?? [],
  cierre: (d.cierre as Timestamp).toDate(),
  cerrado: d.cerrado === true,
  chicos: d.chicos ?? {},
});

const aRespuesta = (d: DocumentData): RespuestaConfirmacion => ({
  estado: d.estado,
  motivo: d.motivo ?? null,
  por: d.por,
  en: d.en ? (d.en as Timestamp).toDate() : null,
});

// ---------- Staff ----------

export interface LinkDelStaff {
  token: string;
  link: LinkConfirmacion;
  mapa: MapaConfirmacion;
}

const refMapa = (token: string) => doc(getDb(), "confirmaciones", token, "privado", "mapa");

export async function buscarLink(divisionId: string, fecha: string): Promise<LinkDelStaff | null> {
  const s = await getDocs(
    query(
      collection(getDb(), "confirmaciones"),
      where("divisionId", "==", divisionId),
      where("convocatoriaId", "==", idConvocatoria(divisionId, fecha)),
    ),
  );
  const d = s.docs[0];
  if (!d) return null;
  const m = await getDoc(refMapa(d.id));
  return { token: d.id, link: aLink(d.data()), mapa: (m.data()?.jugadores as MapaConfirmacion | undefined) ?? {} };
}

// Primero el link y después el mapa (las reglas del mapa leen el link)
export async function crearLink(token: string, link: Omit<LinkConfirmacion, "cerrado">, mapa: MapaConfirmacion, uid: string) {
  await setDoc(doc(getDb(), "confirmaciones", token), {
    ...link,
    cierre: Timestamp.fromDate(link.cierre),
    cerrado: false,
    creadoPor: uid,
    creado: serverTimestamp(),
  });
  await guardarMapa(token, mapa);
}

export async function guardarMapa(token: string, mapa: MapaConfirmacion) {
  await setDoc(refMapa(token), { jugadores: mapa });
}

export const urlDelLink = (token: string) => `${window.location.origin}/confirmar/?t=${token}`;

// Genera el link de la convocatoria (toda la división, todos los partidos del día)
export async function generarLink(divisionId: string, citacion: Citacion, esperado: EsperadoLink, uid: string): Promise<LinkDelStaff> {
  const t = nuevoToken();
  const { nombres, ...datos } = esperado;
  const { chicos, mapa } = chicosDelLink(nombres, {});
  const link = {
    convocatoriaId: idConvocatoria(divisionId, citacion.fecha),
    divisionId,
    temporada: String(temporadaDe(citacion.fecha)),
    citacion,
    cierre: cierreDe(citacion.fecha, citacion.hora),
    ...datos,
    chicos,
  };
  await crearLink(t, link, mapa, uid);
  return { token: t, link: { ...link, cerrado: false }, mapa };
}

// Si cambiaron los partidos del día o la lista de chicos, actualiza el link (primero el mapa: el staff siempre ubica cada alias)
export async function sincronizarLink(actual: LinkDelStaff, esperado: EsperadoLink): Promise<LinkDelStaff> {
  if (!linkDesactualizado(actual.link, actual.mapa, esperado)) return actual;
  const { nombres, ...datos } = esperado;
  const { chicos, mapa } = chicosDelLink(nombres, actual.mapa);
  const cambios = { ...datos, chicos };
  await guardarMapa(actual.token, mapa);
  await actualizarLink(actual.token, cambios);
  return { token: actual.token, link: { ...actual.link, ...cambios }, mapa };
}

// Botón "Link familias": usa el link de la convocatoria de ese día (actualizado) o lo genera con la citación inicial
export async function asegurarLink(
  divisionId: string,
  fecha: string,
  partidosDelDia: Parameters<typeof citacionInicial>[0],
  esperado: EsperadoLink,
  uid: string,
): Promise<LinkDelStaff> {
  const actual = await buscarLink(divisionId, fecha);
  if (!actual) return generarLink(divisionId, citacionInicial(partidosDelDia, fecha), esperado, uid);
  return sincronizarLink(actual, esperado);
}

// La citación la edita el staff; el cierre (24 h antes) se recalcula con ella
export async function guardarCitacion(token: string, citacion: Citacion) {
  await actualizarLink(token, { citacion, cierre: cierreDe(citacion.fecha, citacion.hora) });
}

export async function actualizarLink(
  token: string,
  campos: Partial<Pick<LinkConfirmacion, "division" | "citacion" | "partidos" | "cierre" | "cerrado" | "chicos">>,
) {
  const { cierre, ...resto } = campos;
  await updateDoc(doc(getDb(), "confirmaciones", token), {
    ...resto,
    ...(cierre ? { cierre: Timestamp.fromDate(cierre) } : {}),
    actualizado: serverTimestamp(),
  });
}

export function escucharRespuestas(
  token: string,
  alCambiar: (r: Record<string, RespuestaConfirmacion>) => void,
  alFallar: (e: Error) => void,
) {
  return onSnapshot(
    collection(getDb(), "confirmaciones", token, "respuestas"),
    (s) => alCambiar(Object.fromEntries(s.docs.map((d) => [d.id, aRespuesta(d.data())]))),
    alFallar,
  );
}

export async function borrarRespuesta(token: string, alias: string) {
  await deleteDoc(doc(getDb(), "confirmaciones", token, "respuestas", alias));
}

// ---------- Familias (sin login) y staff ----------

export async function leerLink(token: string): Promise<LinkConfirmacion | null> {
  const s = await getDoc(doc(getDb(), "confirmaciones", token));
  return s.exists() ? aLink(s.data()) : null;
}

export async function leerRespuesta(token: string, alias: string): Promise<RespuestaConfirmacion | null> {
  const s = await getDoc(doc(getDb(), "confirmaciones", token, "respuestas", alias));
  return s.exists() ? aRespuesta(s.data()) : null;
}

export async function responder(
  token: string,
  alias: string,
  estado: EstadoConfirmacion,
  motivo: string | null,
  por: "familia" | "staff",
) {
  await setDoc(doc(getDb(), "confirmaciones", token, "respuestas", alias), {
    estado,
    motivo: estado === "si" ? null : limpiarMotivo(motivo),
    por,
    en: serverTimestamp(),
  });
}

// ---------- Quién vino y KPIs (infantiles) ----------

export interface Asistencia {
  vinieron: Record<string, boolean>; // jugadorId → se presentó
  cerrada: boolean;
}

const refAsistencia = (token: string) => doc(getDb(), "confirmaciones", token, "privado", "asistencia");

export async function leerAsistencia(token: string): Promise<Asistencia | null> {
  const s = await getDoc(refAsistencia(token));
  return s.exists() ? { vinieron: s.data().vinieron ?? {}, cerrada: s.data().cerrada === true } : null;
}

export async function guardarAsistencia(token: string, a: Asistencia) {
  await setDoc(refAsistencia(token), { ...a, actualizado: serverTimestamp() });
}

// Totales precalculados de la convocatoria en confirmacionesMes/{division}_{AAAA-MM} (se pisan al volver a cerrar)
export async function guardarKpisConvocatoria(divisionId: string, fecha: string, resumen: ResumenConfirmacion) {
  await setDoc(
    doc(getDb(), "confirmacionesMes", idConfirmacionesMes(divisionId, fecha)),
    {
      divisionId,
      temporada: String(temporadaDe(fecha)),
      mes: fecha.slice(0, 7),
      convocatorias: { [idConvocatoria(divisionId, fecha)]: resumen },
      actualizado: serverTimestamp(),
    },
    { merge: true },
  );
}

// KPIs de la temporada de una división: { mes: [resúmenes de cada convocatoria] }
export async function leerKpisConfirmacion(divisionId: string): Promise<Record<string, ResumenConfirmacion[]>> {
  const s = await getDocs(
    query(collection(getDb(), "confirmacionesMes"), where("divisionId", "==", divisionId), where("temporada", "==", String(TEMPORADA_ACTUAL))),
  );
  return Object.fromEntries(
    s.docs.map((d) => [d.data().mes as string, Object.values((d.data().convocatorias ?? {}) as Record<string, ResumenConfirmacion>)]),
  );
}
