"use client";

import { collection, doc, documentId, getDoc, getDocs, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

import type { DivisionDoc } from "@/components/divisiones/useDivisiones";
import { leerCheckins } from "@/components/presentismo/datos";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import type { Horario } from "@/lib/horarios";
import {
  asistenciaDelMes,
  asistenciaJugadoresDelMes,
  DIAS_RIESGO,
  jugadoresEnRiesgo,
  listasPendientes,
  mesAnterior,
  resumenEncuesta,
  sesionesDeLosUltimosDias,
  type AsistenciaJugadorMes,
  type Conteo,
  type EnRiesgo,
  type Pendiente,
  type ResumenEncuesta,
  type SesionResumen,
} from "@/lib/kpis";
import { fechaLocal, mesDe, usaQR, type Asistencia, type EstadoEncuesta } from "@/lib/presentismo";

export interface Resumen {
  mes: string;
  divisiones: { id: string; mes: Conteo; anterior: Conteo }[];
  riesgo: (EnRiesgo & { nombre: string })[];
  pendientes: Pendiente[];
  qr: { porQR: number; presentes: number } | null; // últimos 7 días, divisiones con QR
  encuesta: ResumenEncuesta | null;
  // Detalle (quiénes son) al tocar cada tarjeta
  jugadoresMes: AsistenciaJugadorMes[];
  qrJugadores: { jugadorId: string; divisionId: string; porQR: number; presentes: number }[];
  respuestas: { jugadorId: string; divisionId: string; estado: EstadoEncuesta; zona?: string }[]; // de la última encuesta
}

const haceDias = (n: number, d = new Date()) => fechaLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n));

// Sesiones de las últimas semanas de una división. Se buscan por rango de ID ({division}_{fecha}_…):
// trae solo las recientes sin necesitar índices compuestos.
async function sesionesRecientes(divisionId: string, desde: string, hasta: string): Promise<SesionResumen[]> {
  const col = collection(getDb(), "sesiones");
  const snap = await getDocs(
    query(
      col,
      where("divisionId", "==", divisionId),
      where(documentId(), ">=", `${divisionId}_${desde}`),
      where(documentId(), "<=", `${divisionId}_${hasta}_~`),
    ),
  );
  return snap.docs.map((d) => {
    const x = d.data();
    const t = x.totales as { presentes?: number; ausentes?: number } | undefined;
    return {
      id: d.id,
      divisionId,
      fecha: String(x.fecha),
      hora: String(x.hora),
      asistencia: (x.asistencia ?? {}) as Asistencia,
      tomada: !!t && (t.presentes ?? 0) + (t.ausentes ?? 0) > 0,
    };
  });
}

// Todo lo que muestra el Inicio, solo de las divisiones que el usuario puede ver
export function useResumen(divisionIds: string[]) {
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clave = divisionIds.join(",");

  useEffect(() => {
    if (!clave) return;
    let vigente = true;
    const ids = clave.split(",");
    (async () => {
      const db = getDb();
      const ahora = new Date();
      const hoy = fechaLocal(ahora);
      const mes = mesDe(hoy);
      const desdeRiesgo = haceDias(DIAS_RIESGO - 1, ahora);

      const porDivision = await Promise.all(
        ids.map(async (id) => {
          const [div, tot, sesiones] = await Promise.all([
            getDoc(doc(db, "divisiones", id)),
            getDoc(doc(db, "presentismoTotales", `${TEMPORADA_ACTUAL}_${id}`)),
            sesionesRecientes(id, desdeRiesgo, hoy),
          ]);
          const d = (div.data() ?? {}) as Partial<DivisionDoc>;
          const jugadores = tot.data()?.jugadores;
          return {
            id,
            horarios: (d.horarios ?? []) as Horario[],
            libres: d.diasLibres ?? {},
            temporadas: d.temporadas ?? {},
            qr: usaQR(id, d.qr),
            mes: asistenciaDelMes(jugadores, mes),
            anterior: asistenciaDelMes(jugadores, mesAnterior(mes)),
            jugadoresMes: asistenciaJugadoresDelMes(jugadores, mes, id),
            sesiones,
          };
        }),
      );

      const sesiones = porDivision.flatMap((d) => d.sesiones);
      const tomadas = sesiones.filter((s) => s.tomada);

      // Presentes por QR y encuesta, en divisiones con QR. La encuesta se muestra apenas el jugador
      // responde (aunque el staff todavía no haya tomado lista); los % solo cuentan listas validadas.
      const conQR = porDivision.filter((d) => d.qr);
      const candidatas = sesionesDeLosUltimosDias(
        Object.fromEntries(conQR.map((d) => [d.id, d.horarios])),
        sesiones.filter((s) => conQR.some((d) => d.id === s.divisionId)),
        ahora,
        undefined,
        Object.fromEntries(conQR.map((d) => [d.id, d.libres])),
        Object.fromEntries(conQR.map((d) => [d.id, d.temporadas])),
      );
      const porId = new Map(tomadas.map((s) => [s.id, s]));
      let porQR = 0;
      let presentes = 0;
      const respuestas: { fecha: string; jugadorId: string; divisionId: string; estado: EstadoEncuesta; zona?: string }[] = [];
      const qrPor = new Map<string, { jugadorId: string; divisionId: string; porQR: number; presentes: number }>();
      await Promise.all(
        candidatas.map(async (c) => {
          const checkins = await leerCheckins(c.id, c.divisionId).catch(() => ({}));
          for (const [jid, x] of Object.entries(checkins)) {
            if (x.encuesta) respuestas.push({ fecha: c.fecha, jugadorId: jid, divisionId: c.divisionId, estado: x.encuesta.estado, zona: x.encuesta.zona });
          }
          const validada = porId.get(c.id);
          if (!validada) return;
          for (const [jid, m] of Object.entries(validada.asistencia)) {
            if (m.estado !== "presente") continue;
            presentes++;
            const q = qrPor.get(jid) ?? { jugadorId: jid, divisionId: c.divisionId, porQR: 0, presentes: 0 };
            q.presentes++;
            if (jid in checkins) {
              porQR++;
              q.porQR++;
            }
            qrPor.set(jid, q);
          }
        }),
      );

      // Nombres de los jugadores en riesgo
      const riesgo = jugadoresEnRiesgo(tomadas);
      const nombres = await Promise.all(
        riesgo.map((r) =>
          getDoc(doc(db, "jugadores", r.jugadorId))
            .then((j) => (j.exists() ? `${j.data().apellido}, ${j.data().nombre}` : "Jugador dado de baja"))
            .catch(() => "Cambió de división"),
        ),
      );

      const encuesta = resumenEncuesta(respuestas);
      if (!vigente) return;
      setResumen({
        mes,
        divisiones: porDivision.map((d) => ({ id: d.id, mes: d.mes, anterior: d.anterior })),
        riesgo: riesgo.map((r, i) => ({ ...r, nombre: nombres[i] })),
        pendientes: listasPendientes(
          Object.fromEntries(porDivision.map((d) => [d.id, d.horarios])),
          new Set(tomadas.map((s) => s.id)),
          ahora,
          undefined,
          Object.fromEntries(porDivision.map((d) => [d.id, d.libres])),
          Object.fromEntries(porDivision.map((d) => [d.id, d.temporadas])),
        ),
        qr: porDivision.some((d) => d.qr) ? { porQR, presentes } : null,
        encuesta,
        jugadoresMes: porDivision.flatMap((d) => d.jugadoresMes),
        qrJugadores: [...qrPor.values()].sort((a, b) => a.porQR / a.presentes - b.porQR / b.presentes),
        respuestas: encuesta ? respuestas.filter((r) => r.fecha === encuesta.fecha) : [],
      });
    })().catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave]);

  return { resumen, error };
}
