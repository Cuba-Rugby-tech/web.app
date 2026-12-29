"use client";

import { doc, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";

import { validarRango, type RangoTemporada, type TemporadasDivision } from "@/lib/calendario";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

// Inicio y fin de temporada (actual y siguiente) de una división. Fuera del rango es receso: no hay entrenamientos
// esperados (calendario, presentismo y KPIs). Los partidos no se limitan. Lo usan admin y coordinación desde el
// Calendario.
const ANIOS = [String(TEMPORADA_ACTUAL), String(TEMPORADA_ACTUAL + 1)];
const VACIO: RangoTemporada = { inicio: "", fin: "" };

export function TemporadaDeDivision({
  divisionId,
  temporadas,
  onGuardado,
}: {
  divisionId: string;
  temporadas: TemporadasDivision;
  onGuardado?: () => void | Promise<void>; // para refrescar el calendario
}) {
  const [valores, setValores] = useState<TemporadasDivision>(temporadas);
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => setValores(temporadas), [temporadas]);

  const modificado = JSON.stringify(valores) !== JSON.stringify(temporadas);
  const cambiar = (anio: string, cambio: Partial<RangoTemporada>) => {
    setEstado(null);
    setValores((v) => ({ ...v, [anio]: { ...(v[anio] ?? VACIO), ...cambio } }));
  };

  async function guardar() {
    // Un año con las dos fechas vacías se borra (vuelve a "todo el año activo")
    const limpio = Object.fromEntries(Object.entries(valores).filter(([, r]) => r.inicio || r.fin));
    for (const [anio, r] of Object.entries(limpio)) {
      const error = validarRango(anio, r);
      if (error) return setEstado({ tipo: "error", texto: `${anio}: ${error}` });
    }
    setGuardando(true);
    try {
      await updateDoc(doc(getDb(), "divisiones", divisionId), { temporadas: limpio });
      setValores(limpio);
      setEstado({ tipo: "ok", texto: "✓ Temporada guardada" });
      await onGuardado?.();
    } catch (e) {
      setEstado({ tipo: "error", texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <ul className="space-y-2">
        {ANIOS.map((anio) => (
          <li key={anio} className="grid grid-cols-[auto_1fr_1fr] items-center gap-2">
            <span className="etiqueta text-sm text-suave">{anio}</span>
            <input
              type="date"
              value={valores[anio]?.inicio ?? ""}
              min={`${anio}-01-01`}
              max={`${anio}-12-31`}
              onChange={(e) => cambiar(anio, { inicio: e.target.value })}
              aria-label={`Inicio ${anio}`}
              className="rounded-lg border border-borde bg-panel px-2 py-1 text-sm text-texto"
            />
            <input
              type="date"
              value={valores[anio]?.fin ?? ""}
              min={`${anio}-01-01`}
              max={`${anio}-12-31`}
              onChange={(e) => cambiar(anio, { fin: e.target.value })}
              aria-label={`Fin ${anio}`}
              className="rounded-lg border border-borde bg-panel px-2 py-1 text-sm text-texto"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-tenue">Fuera de estas fechas es receso: no se esperan entrenamientos. Sin fechas, todo el año.</p>
      <div className="mt-2 flex items-center gap-3">
        {modificado && (
          <button onClick={guardar} disabled={guardando} className="etiqueta corte-angulo bg-acento px-4 py-1.5 text-sm text-fondo hover:bg-acento/90 disabled:opacity-50">
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        )}
        {estado && <p className={`text-sm ${estado.tipo === "ok" ? "text-acento" : "text-red-300"}`}>{estado.texto}</p>}
      </div>
    </div>
  );
}
