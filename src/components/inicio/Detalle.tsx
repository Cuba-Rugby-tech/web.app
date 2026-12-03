"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useEffect } from "react";

import { getDb } from "@/lib/firebase/client";

// Panel lateral del Inicio: "quiénes son" detrás de un número. Cada fila abre la ficha del jugador.
// Regla de oro: solo muestra datos, no envía nada.

export interface FilaDetalle {
  jugadorId: string;
  sub?: React.ReactNode; // debajo del nombre (división, zona…)
  valor?: React.ReactNode; // a la derecha
}

export function Detalle({
  titulo,
  subtitulo,
  filas,
  nombres,
  onCerrar,
}: {
  titulo: string;
  subtitulo?: string;
  filas: FilaDetalle[];
  nombres: Record<string, string> | null;
  onCerrar: () => void;
}) {
  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={titulo}>
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <aside className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-borde bg-panel p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="titulo text-2xl text-texto">{titulo}</h2>
            <p className="text-sm text-tenue">{subtitulo ?? `${filas.length} ${filas.length === 1 ? "jugador" : "jugadores"}`}</p>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="rounded-lg px-2 text-2xl text-suave hover:bg-superficie-alta">
            ×
          </button>
        </div>
        {filas.length === 0 ? (
          <p className="mt-4 text-sm text-suave">No hay jugadores para mostrar.</p>
        ) : (
          <ul className="mt-4">
            {filas.map((f) => (
              <li key={f.jugadorId} className="border-t border-borde first:border-t-0">
                <Link href={`/plantel/?jugador=${f.jugadorId}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-superficie-alta">
                  <span className="min-w-0">
                    <span className="block truncate text-texto">{nombres ? (nombres[f.jugadorId] ?? "Jugador de otra división") : "…"}</span>
                    {f.sub && <span className="block truncate text-xs text-tenue">{f.sub}</span>}
                  </span>
                  {f.valor && <span className="shrink-0 text-xs">{f.valor}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

// Nombres de los jugadores de las divisiones que ve el usuario (una consulta; las reglas exigen el filtro al staff)
export async function leerNombres(divisiones: string[]): Promise<Record<string, string>> {
  const snap = await getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "in", divisiones.length ? divisiones : ["-"])));
  return Object.fromEntries(snap.docs.map((d) => [d.id, `${d.data().apellido}, ${d.data().nombre}`]));
}
