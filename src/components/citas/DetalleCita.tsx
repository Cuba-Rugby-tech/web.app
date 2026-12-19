"use client";

import { useEffect } from "react";

import type { CitaAgenda } from "@/lib/agenda";
import { deFecha } from "@/lib/calendario";
import { iconoTipo, rolTipo, textoTipo } from "@/lib/citas";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const textoFecha = (f: string) => {
  const d = deFecha(f);
  return `${DIAS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

const Dato = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div className="mt-3">
    <p className="etiqueta text-xs text-tenue">{titulo}</p>
    <div className="text-sm text-texto">{children}</div>
  </div>
);

// Detalle de una cita para el jugador (Inicio): nota completa, quién lo citó y la devolución del profesional.
// La devolución no se avisa: la ve al entrar (regla de oro).
export function DetalleCita({ cita, onCerrar }: { cita: CitaAgenda; onCerrar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-fondo/70 sm:items-center" onClick={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={textoTipo(cita.tipo)}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-borde bg-panel p-5 sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="titulo text-lg text-texto">
            {iconoTipo(cita.tipo)} {textoTipo(cita.tipo)}
          </h2>
          <button onClick={onCerrar} aria-label="Cerrar" className="text-suave hover:text-texto">
            ✕
          </button>
        </div>
        <p className="mt-1 text-sm text-suave">
          {textoFecha(cita.fecha)} · {cita.hora}
          {cita.lugar ? ` · ${cita.lugar}` : ""}
        </p>
        <Dato titulo="Te citó">{cita.creadaPorNombre ? `${cita.creadaPorNombre} · ${rolTipo(cita.tipo)}` : rolTipo(cita.tipo)}</Dato>
        {cita.nota && <Dato titulo="Nota">{cita.nota}</Dato>}
        {cita.devolucion ? (
          <div className="mt-4 rounded-xl border border-acento/40 bg-acento/10 p-3">
            <p className="etiqueta text-xs text-acento">Devolución</p>
            <p className="mt-1 whitespace-pre-line text-sm text-texto">{cita.devolucion}</p>
          </div>
        ) : (
          cita.jugadorId && (
            <Dato titulo="Devolución">
              <span className="text-suave">Todavía no hay devolución.</span>
            </Dato>
          )
        )}
      </div>
    </div>
  );
}
