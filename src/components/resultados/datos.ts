"use client";

import {
  collection,
  deleteDoc,
  doc,
  FieldPath,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

import { alAzar } from "@/lib/confirmaciones";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  idResultados,
  LARGO_TOKEN_RESULTADOS,
  mismoPartidoPublico,
  partidosDelDiaPublicos,
  type LinkResultados,
  type PartidoPublico,
} from "@/lib/resultados";

// Resultados en vivo para las familias: resultados/{token}, una copia reducida de los partidos del día de una
// división (sin nombres de jugadores). ⚠️ Regla de oro: la app no envía nada; el staff pasa el link a mano.

export interface ResultadosDelStaff {
  token: string;
  link: LinkResultados;
}

const aLink = (d: Record<string, unknown>): LinkResultados => ({
  resultadosId: d.resultadosId as string,
  divisionId: d.divisionId as string,
  temporada: d.temporada as string,
  fecha: d.fecha as string,
  division: d.division as string,
  partidos: (d.partidos as Record<string, PartidoPublico> | undefined) ?? {},
});

export const urlResultados = (token: string) => `${window.location.origin}/resultados/?t=${token}`;

// Cache del token por división y día (el partido en vivo publica en cada cambio). "Sin link" se vuelve a
// consultar cada minuto: otro del staff lo puede generar mientras tanto.
const tokens = new Map<string, string | null>();
const consultado = new Map<string, number>();
const REVISAR_SIN_LINK_MS = 60_000;
const publicados = new Map<string, PartidoPublico>(); // última copia publicada por token/partido

export async function buscarResultados(divisionId: string, fecha: string): Promise<ResultadosDelStaff | null> {
  const s = await getDocs(
    query(
      collection(getDb(), "resultados"),
      where("divisionId", "==", divisionId),
      where("resultadosId", "==", idResultados(divisionId, fecha)),
    ),
  );
  const d = s.docs[0];
  tokens.set(idResultados(divisionId, fecha), d?.id ?? null);
  consultado.set(idResultados(divisionId, fecha), Date.now());
  return d ? { token: d.id, link: aLink(d.data()) } : null;
}

// Botón "Link resultados": usa el link del día (con los partidos actualizados) o lo genera
export async function asegurarResultados(
  divisionId: string,
  fecha: string,
  division: string,
  partidosDelDia: Parameters<typeof partidosDelDiaPublicos>[0],
  nombreEquipo: Parameters<typeof partidosDelDiaPublicos>[1],
  uid: string,
): Promise<ResultadosDelStaff> {
  return (await sincronizar(divisionId, fecha, division, partidosDelDia, nombreEquipo, uid))!;
}

// Después de guardar un partido a mano (resultado, hora, rival…): si ese día tiene link, se actualiza
export async function actualizarResultadosSiHay(
  divisionId: string,
  fecha: string,
  division: string,
  partidosDelDia: Parameters<typeof partidosDelDiaPublicos>[0],
  nombreEquipo: Parameters<typeof partidosDelDiaPublicos>[1],
) {
  await sincronizar(divisionId, fecha, division, partidosDelDia, nombreEquipo, null);
}

// uid = null: solo actualiza un link que ya existe (no lo crea)
async function sincronizar(
  divisionId: string,
  fecha: string,
  division: string,
  partidosDelDia: Parameters<typeof partidosDelDiaPublicos>[0],
  nombreEquipo: Parameters<typeof partidosDelDiaPublicos>[1],
  uid: string | null,
): Promise<ResultadosDelStaff | null> {
  const actual = await buscarResultados(divisionId, fecha);
  if (!actual && !uid) return null;
  publicados.clear(); // el partido en vivo vuelve a publicar en su próximo cambio
  const partidos = partidosDelDiaPublicos(partidosDelDia, nombreEquipo, actual?.link.partidos);
  if (actual) {
    if (JSON.stringify(actual.link.partidos) !== JSON.stringify(partidos) || actual.link.division !== division)
      await updateDoc(doc(getDb(), "resultados", actual.token), { division, partidos, actualizado: serverTimestamp() });
    return { token: actual.token, link: { ...actual.link, division, partidos } };
  }
  const token = alAzar(LARGO_TOKEN_RESULTADOS);
  const link: LinkResultados = {
    resultadosId: idResultados(divisionId, fecha),
    divisionId,
    temporada: String(TEMPORADA_ACTUAL),
    fecha,
    division,
    partidos,
  };
  await setDoc(doc(getDb(), "resultados", token), { ...link, creadoPor: uid!, creado: serverTimestamp() });
  tokens.set(link.resultadosId, token);
  return { token, link };
}

// Cambiar el link (por ejemplo, si circuló donde no debía): borra el viejo y genera uno nuevo
export async function cambiarLinkResultados(
  actual: ResultadosDelStaff,
  ...args: Parameters<typeof asegurarResultados>
): Promise<ResultadosDelStaff> {
  await deleteDoc(doc(getDb(), "resultados", actual.token));
  tokens.delete(actual.link.resultadosId);
  return asegurarResultados(...args);
}

// El partido en vivo publica su copia (solo si la división ya generó el link de ese día; si no, no hace nada)
export async function publicarPartido(divisionId: string, fecha: string, partidoId: string, p: PartidoPublico) {
  const id = idResultados(divisionId, fecha);
  const vencido = !tokens.get(id) && Date.now() - (consultado.get(id) ?? 0) > REVISAR_SIN_LINK_MS;
  if (!tokens.has(id) || vencido) await buscarResultados(divisionId, fecha);
  const token = tokens.get(id);
  if (!token) return;
  const clave = `${token}/${partidoId}`;
  if (mismoPartidoPublico(publicados.get(clave), p)) return;
  try {
    await updateDoc(doc(getDb(), "resultados", token), new FieldPath("partidos", partidoId), p, "actualizado", serverTimestamp());
    publicados.set(clave, p);
  } catch (e) {
    tokens.delete(id); // el link se cambió o se borró: la próxima vez se busca de nuevo
    throw e;
  }
}

// ---------- Familias (sin login) ----------

export function escucharResultados(
  token: string,
  alCambiar: (l: LinkResultados | null) => void,
  alFallar: (e: Error) => void,
) {
  return onSnapshot(
    doc(getDb(), "resultados", token),
    (s) => alCambiar(s.exists() ? aLink(s.data()) : null),
    alFallar,
  );
}
