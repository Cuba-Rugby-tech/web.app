"use client";

import { useState } from "react";

import { sincronizarAgenda } from "@/components/partidos/datos";
import { fechaLocal } from "@/lib/presentismo";

// Admin: copia a la agenda del jugador los partidos de hoy en adelante que se cargaron antes de que existiera
// agendaPartidos (se usa una vez; los que se guardan desde ahora ya se copian solos). No envía nada a nadie.
export function SincronizarAgenda() {
  const [estado, setEstado] = useState<string | null>(null);
  const [corriendo, setCorriendo] = useState(false);

  async function sincronizar() {
    setCorriendo(true);
    setEstado(null);
    try {
      const r = await sincronizarAgenda(fechaLocal());
      setEstado(`✓ ${r.ok} ${r.ok === 1 ? "partido sincronizado" : "partidos sincronizados"}${r.error ? ` · ${r.error} con error (revisalos y guardalos de nuevo)` : ""}`);
    } catch (e) {
      setEstado((e as Error).message);
    } finally {
      setCorriendo(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <button
        onClick={sincronizar}
        disabled={corriendo}
        className="rounded-lg border border-borde px-3 py-1 text-suave hover:bg-superficie-alta disabled:opacity-40"
        title="Copia los próximos partidos a la agenda de los jugadores (para los cargados antes de que existiera)"
      >
        {corriendo ? "Sincronizando…" : "↻ Sincronizar agenda de jugadores"}
      </button>
      {estado && <span className="text-xs text-suave">{estado}</span>}
    </div>
  );
}
