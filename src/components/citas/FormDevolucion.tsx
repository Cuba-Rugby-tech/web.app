"use client";

import { useState } from "react";

import { guardarDevolucion } from "@/components/citas/datos";
import { MAX_DEVOLUCION, validarDevolucion, type Cita } from "@/lib/citas";

// Devolución del profesional después de una cita individual. El jugador la ve en su Inicio; no se le avisa.
export function FormDevolucion({ cita, onGuardada }: { cita: Cita; onGuardada: () => void }) {
  const [texto, setTexto] = useState(cita.devolucion ?? "");
  const [estado, setEstado] = useState<"" | "guardando" | "ok">("");
  const [error, setError] = useState<string | null>(null);
  const cambio = texto.trim() !== (cita.devolucion ?? "");

  async function guardar() {
    const e = validarDevolucion(texto);
    if (e) return setError(e);
    setEstado("guardando");
    setError(null);
    try {
      await guardarDevolucion(cita.id, texto);
      setEstado("ok");
      onGuardada();
    } catch (x) {
      setError(`No se pudo guardar (${(x as Error).message}).`);
      setEstado("");
    }
  }

  return (
    <div className="mt-2">
      <label htmlFor={`dev-${cita.id}`} className="etiqueta text-xs text-tenue">
        Devolución para el jugador (opcional)
      </label>
      <textarea
        id={`dev-${cita.id}`}
        value={texto}
        maxLength={MAX_DEVOLUCION}
        onChange={(e) => (setTexto(e.target.value), setEstado(""))}
        rows={3}
        className="mt-1 w-full rounded-xl border border-borde bg-fondo p-2 text-sm text-texto"
      />
      <p className="text-xs text-tenue">
        {texto.trim().length} / {MAX_DEVOLUCION} · la ve el jugador al entrar, no se le avisa. Las notas médicas van aparte.
      </p>
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
      <button
        onClick={guardar}
        disabled={!cambio || estado === "guardando"}
        className="etiqueta corte-angulo mt-2 bg-acento px-4 py-2 text-xs text-fondo hover:bg-acento/90 disabled:opacity-40"
      >
        {estado === "guardando" ? "Guardando…" : estado === "ok" && !cambio ? "✓ Guardada" : "Guardar devolución"}
      </button>
    </div>
  );
}
