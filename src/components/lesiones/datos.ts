"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from "firebase/firestore";

import { actualizarResumenJugador, avisoEnResumen } from "@/components/disponibilidad/datos";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { diasDeBaja, type Contexto, type EstadoLesion, type Lado, type Lesion, type TipoLesion } from "@/lib/lesiones";
import { porDivision, type Perfil } from "@/lib/types";

// ⚠️ Regla de oro: registrar o revisar una lesión no le envía nada a nadie.

const col = () => collection(getDb(), "lesiones");

// Filtro que exigen las reglas según el rol (el staff solo ve sus divisiones)
function alcance(perfil: Perfil): QueryConstraint[] {
  if (porDivision(perfil.rol)) return [where("divisionId", "in", perfil.divisiones?.length ? perfil.divisiones : ["-"])];
  if (perfil.rol === "jugador") return [where("jugadorId", "==", perfil.jugadorId ?? "-")];
  return [];
}

const aLesion = (id: string, x: Record<string, unknown>) => ({ id, ...x }) as Lesion;

export async function leerLesiones(perfil: Perfil): Promise<Lesion[]> {
  const snap = await getDocs(query(col(), ...alcance(perfil)));
  return snap.docs.map((d) => aLesion(d.id, d.data()));
}

// Lesiones de una división (desde la lista de presentismo; las reglas exigen el filtro por división al staff)
export async function leerLesionesDeDivision(divisionId: string): Promise<Lesion[]> {
  const snap = await getDocs(query(col(), where("divisionId", "==", divisionId)));
  return snap.docs.map((d) => aLesion(d.id, d.data()));
}

// Inicio: las de la temporada y las abiertas (aunque sean de otra temporada), sin repetir
export async function leerLesionesInicio(perfil: Perfil): Promise<Lesion[]> {
  const [temporada, abiertas] = await Promise.all([
    getDocs(query(col(), where("temporada", "==", String(TEMPORADA_ACTUAL)), ...alcance(perfil))),
    getDocs(query(col(), where("estado", "in", ["activa", "avisada"]), ...alcance(perfil))),
  ]);
  const por = new Map<string, Lesion>();
  for (const d of [...temporada.docs, ...abiertas.docs]) por.set(d.id, aLesion(d.id, d.data()));
  return [...por.values()];
}

export async function leerLesionesDeJugador(perfil: Perfil, jugadorId: string): Promise<Lesion[]> {
  const filtros = perfil.rol === "jugador" ? alcance(perfil) : [where("jugadorId", "==", jugadorId), ...alcance(perfil)];
  const snap = await getDocs(query(col(), ...filtros));
  return snap.docs.map((d) => aLesion(d.id, d.data()));
}

export interface DatosLesion {
  fecha: string;
  contexto: Contexto;
  zona: string;
  lado: Lado | null;
  tipo: TipoLesion | null;
  estado: EstadoLesion;
  fechaAlta: string | null;
  diasEstimados: number | null;
  etapa: "baja" | "recuperacion" | "apto" | null;
  condicion: string | null; // solo con etapa "apto"
  comentario: string | null;
}

// Al dar el alta se guardan los días de baja (para los totales); si no, se calculan hasta hoy
const conDias = (d: DatosLesion) => ({
  ...d,
  fechaAlta: d.estado === "alta" ? d.fechaAlta : null,
  diasBaja: d.estado === "alta" && d.fechaAlta ? diasDeBaja(d.fecha, d.fechaAlta) : null,
});

// Jugador: avisa una lesión propia
export async function avisarLesion(p: {
  jugadorId: string;
  divisionId: string;
  uid: string;
  fecha: string;
  contexto: Contexto;
  zona: string;
  lado: Lado | null;
  comentario: string | null;
}) {
  const { uid, ...resto } = p;
  await addDoc(col(), {
    ...resto,
    temporada: String(TEMPORADA_ACTUAL),
    estado: "avisada",
    origen: "jugador",
    creadaPor: uid,
    creada: serverTimestamp(),
  });
  await avisoEnResumen(p.jugadorId, p.divisionId, true);
}

// Jugador: borra su aviso sin revisar (y saca el "a revisar" del resumen si no le quedan otros)
export async function borrarAviso(l: Lesion, quedanAvisos: boolean) {
  await deleteDoc(doc(col(), l.id));
  await avisoEnResumen(l.jugadorId, l.divisionId, quedanAvisos);
}

// Staff / médico: registra una lesión ya revisada (y sus notas, aparte)
export async function registrarLesion(p: { jugadorId: string; divisionId: string; uid: string; datos: DatosLesion; notas: string }) {
  const db = getDb();
  const ref = doc(col());
  const lote = writeBatch(db);
  lote.set(ref, {
    ...conDias(p.datos),
    jugadorId: p.jugadorId,
    divisionId: p.divisionId,
    temporada: String(TEMPORADA_ACTUAL),
    origen: "staff",
    creadaPor: p.uid,
    creada: serverTimestamp(),
  });
  if (p.notas.trim()) lote.set(doc(ref, "privado", "notas"), notasDoc(p.divisionId, p.uid, p.notas));
  await lote.commit();
  // Si falla, no frena la carga: el resumen se corrige solo al abrir la disponibilidad
  await actualizarResumenJugador(p.jugadorId, p.divisionId).catch(() => undefined);
}

// Staff / médico: edita o revisa (un aviso pasa a activa o de alta)
export async function actualizarLesion(l: Lesion, uid: string, datos: DatosLesion) {
  await updateDoc(doc(col(), l.id), {
    ...conDias(datos),
    actualizada: serverTimestamp(),
    ...(l.estado === "avisada" ? { revisadaPor: uid } : {}),
  });
  // Si falla, no frena la carga: el resumen se corrige solo al abrir la disponibilidad
  await actualizarResumenJugador(l.jugadorId, l.divisionId).catch(() => undefined);
}

// Staff / médico: borra una lesión (o descarta un aviso)
export async function borrarLesion(l: Pick<Lesion, "id" | "jugadorId" | "divisionId">) {
  // Las notas se borran antes: si no, quedan huérfanas (las subcolecciones no se borran solas)
  await deleteDoc(doc(col(), l.id, "privado", "notas")).catch(() => undefined);
  await deleteDoc(doc(col(), l.id));
  // Si falla, no frena la carga: el resumen se corrige solo al abrir la disponibilidad
  await actualizarResumenJugador(l.jugadorId, l.divisionId).catch(() => undefined);
}

const notasDoc = (divisionId: string, uid: string, texto: string) => ({
  divisionId,
  texto: texto.trim(),
  actualizada: serverTimestamp(),
  actualizadaPor: uid,
});

export async function leerNotas(lesionId: string): Promise<string> {
  const s = await getDoc(doc(col(), lesionId, "privado", "notas"));
  return s.exists() ? String(s.data().texto ?? "") : "";
}

export async function guardarNotas(l: Lesion, uid: string, texto: string) {
  await setDoc(doc(col(), l.id, "privado", "notas"), notasDoc(l.divisionId, uid, texto));
}
