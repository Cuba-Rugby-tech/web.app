"use client";

import { doc, getDoc, writeBatch } from "firebase/firestore";
import { useState } from "react";

import { useConfirmar } from "@/components/ui/Confirmacion";
import { DIVISIONES, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { asistenciaPorJugador } from "@/lib/presentismo";

const POR_LOTE = 100;

// Solo admin, una vez: arma presentismoJugador/{temporada}_{jugador} desde los totales de cada división
// (para las listas tomadas antes de que existiera). Se puede repetir: recalcula y pisa.
export function GenerarAsistenciaJugadores() {
  const confirmar = useConfirmar();
  const [estado, setEstado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generar() {
    const ok = await confirmar({
      titulo: "Generar asistencia por jugador",
      mensaje: (
        <>
          <p>Se recalcula el % de asistencia de cada jugador a partir de las listas ya tomadas.</p>
          <p className="text-acento">No se envía ninguna comunicación.</p>
        </>
      ),
      confirmar: "Generar",
    });
    if (!ok) return;
    setError(null);
    try {
      const db = getDb();
      setEstado("Leyendo totales…");
      const divisiones = await Promise.all(
        DIVISIONES.map(async (d) => {
          const snap = await getDoc(doc(db, "presentismoTotales", `${TEMPORADA_ACTUAL}_${d.id}`));
          return { divisionId: d.id, jugadores: snap.data()?.jugadores };
        }),
      );
      const filas = asistenciaPorJugador(divisiones);
      for (let i = 0; i < filas.length; i += POR_LOTE) {
        const lote = writeBatch(db);
        for (const f of filas.slice(i, i + POR_LOTE)) {
          lote.set(doc(db, "presentismoJugador", `${TEMPORADA_ACTUAL}_${f.jugadorId}`), { ...f, temporada: String(TEMPORADA_ACTUAL) });
        }
        await lote.commit();
        setEstado(`Guardando… ${Math.min(i + POR_LOTE, filas.length)} de ${filas.length}`);
      }
      setEstado(`✓ Listo: ${filas.length} jugadores.`);
    } catch (e) {
      setError((e as Error).message);
      setEstado(null);
    }
  }

  return (
    <section className="mt-10 rounded-2xl border border-borde bg-superficie p-5">
      <h2 className="titulo text-xl text-texto">Asistencia por jugador</h2>
      <p className="mt-1 text-sm text-suave">
        Arma el % de asistencia que ve cada jugador con las listas tomadas antes de esta función. Hacelo una vez; las listas
        nuevas lo actualizan solas.
      </p>
      <button onClick={generar} disabled={!!estado && !estado.startsWith("✓")} className="mt-3 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-fondo disabled:opacity-50">
        Generar asistencia por jugador
      </button>
      {estado && <p className="mt-2 text-sm text-suave">{estado}</p>}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  );
}
