"use client";

import { doc, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";

import { getDb } from "@/lib/firebase/client";
import { DIAS, horarioValido, LUGARES, ordenarHorarios, type Horario } from "@/lib/horarios";

// Editor de entrenamientos (día, hora y lugar) de una división. Lo usan admin y coordinación desde el Calendario.
export function HorariosDeDivision({
  divisionId,
  horarios,
  onGuardado,
}: {
  divisionId: string;
  horarios: Horario[];
  onGuardado?: () => void | Promise<void>; // para refrescar el calendario
}) {
  const [lista, setLista] = useState<Horario[]>(horarios);
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => setLista(horarios), [horarios]);

  const modificado = JSON.stringify(ordenarHorarios(lista)) !== JSON.stringify(ordenarHorarios(horarios));
  const cambiar = (i: number, cambio: Partial<Horario>) => {
    setEstado(null);
    setLista((l) => l.map((h, j) => (j === i ? { ...h, ...cambio } : h)));
  };

  async function guardar() {
    const error = lista.map(horarioValido).find(Boolean);
    if (error) return setEstado({ tipo: "error", texto: error });
    setGuardando(true);
    try {
      const ordenados = ordenarHorarios(lista);
      await updateDoc(doc(getDb(), "divisiones", divisionId), { horarios: ordenados });
      setLista(ordenados);
      setEstado({ tipo: "ok", texto: "✓ Horarios guardados" });
      await onGuardado?.();
    } catch (e) {
      setEstado({ tipo: "error", texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      {lista.length === 0 && <p className="text-sm text-tenue">Sin entrenamientos cargados.</p>}
      <ul className="space-y-3">
        {lista.map((h, i) => (
          <li key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-xl border border-borde bg-superficie p-2">
            <select
              value={h.dia}
              onChange={(e) => cambiar(i, { dia: Number(e.target.value) })}
              aria-label="Día"
              className="rounded-lg border border-borde px-2 py-1 text-sm"
            >
              {DIAS.map((d, j) => (
                <option key={d} value={j + 1}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={h.hora}
              onChange={(e) => cambiar(i, { hora: e.target.value })}
              aria-label="Hora"
              className="rounded-lg border border-borde px-2 py-1 text-sm"
            />
            <select
              value={h.lugar}
              onChange={(e) => cambiar(i, { lugar: e.target.value })}
              aria-label="Lugar"
              className="col-span-3 row-start-2 min-w-0 rounded-lg border border-borde px-2 py-1 text-sm"
            >
              <option value="">Elegí el lugar…</option>
              {LUGARES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <button
              onClick={() => setLista((l) => l.filter((_, j) => j !== i))}
              aria-label="Quitar entrenamiento"
              className="rounded-lg border border-red-400/50 px-2 py-1 text-xs text-red-300 hover:bg-red-500/10"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setLista((l) => [...l, { dia: 2, hora: "19:30", lugar: l.at(-1)?.lugar ?? "" }])}
          className="rounded-lg border border-borde px-3 py-1 text-sm text-suave hover:bg-superficie-alta"
        >
          + Entrenamiento
        </button>
        {modificado && (
          <button
            onClick={guardar}
            disabled={guardando}
            className="rounded-lg bg-acento px-3 py-1 text-sm font-semibold text-fondo disabled:opacity-40"
          >
            {guardando ? "Guardando…" : "Guardar horarios"}
          </button>
        )}
        {estado && (
          <span className={`text-xs ${estado.tipo === "ok" ? "text-green-300" : "text-red-400"}`}>{estado.texto}</span>
        )}
      </div>
    </div>
  );
}
