"use client";

import { useEffect, useState } from "react";

import { leerPartidos } from "@/components/partidos/datos";
import { statsJugador, type StatsJugador } from "@/lib/partidos";

// Partidos de la temporada en la ficha del jugador (de su división actual)
export function PartidosDelJugador({ jugadorId, divisionId }: { jugadorId: string; divisionId: string }) {
  const [s, setS] = useState<StatsJugador | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    leerPartidos([divisionId])
      .then((ps) => vigente && setS(statsJugador(ps, jugadorId)))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [jugadorId, divisionId]);

  if (error) return <p className="mt-2 text-sm text-red-400">No se pudieron cargar los partidos.</p>;
  if (!s) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;
  if (!s.partidos) return <p className="mt-2 text-sm text-suave">No jugó partidos esta temporada.</p>;
  return (
    <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
      {[
        ["Partidos", s.partidos, `${s.titular} tit. · ${s.suplente} sup.${s.minutos !== null ? ` · ${s.minutos}'` : ""}`],
        ["Tries", s.tries],
        ["Puntos", s.puntos],
        ["Tarjetas", s.amarillas + s.rojas, s.rojas ? `${s.amarillas} 🟨 · ${s.rojas} 🟥` : s.amarillas ? `${s.amarillas} 🟨` : undefined],
      ].map(([t, v, sub]) => (
        <div key={t} className="rounded-xl bg-superficie p-2">
          <dt className="text-xs text-tenue">{t}</dt>
          <dd className="titulo text-xl text-texto">{v}</dd>
          {sub && <dd className="text-[10px] text-suave">{sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
