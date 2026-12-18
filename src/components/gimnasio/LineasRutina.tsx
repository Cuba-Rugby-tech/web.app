"use client";

import type { ReactNode } from "react";

import { NombreEjercicio } from "@/components/gimnasio/VideoEjercicio";
import { estructura, textoLinea, type Ejercicio, type LineaRutina } from "@/lib/gimnasio";

// Ejercicios de una rutina agrupados por bloque, con su etiqueta (A, B1, B2…: las superseries comparten letra).
// `extra` agrega algo debajo de la prescripción (ej.: los kg calculados para un jugador).
export function LineasRutina({
  lineas,
  ejercicios,
  extra,
}: {
  lineas: LineaRutina[];
  ejercicios: Ejercicio[];
  extra?: (l: LineaRutina, i: number) => ReactNode;
}) {
  return (
    <div className="mt-2 space-y-3">
      {estructura(lineas).map((b, k) => (
        <div key={k}>
          {b.bloque && <p className="etiqueta text-xs text-acento">{b.bloque}</p>}
          <ul className="divide-y divide-borde text-sm">
            {b.lineas.map(({ i, etiqueta }) => {
              const l = lineas[i];
              return (
                <li key={i} className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="w-6 shrink-0 text-xs font-semibold text-tenue">{etiqueta}</span>
                    <NombreEjercicio ejercicio={ejercicios.find((e) => e.id === l.ejercicioId)} />
                  </span>
                  <span className="shrink-0 text-right text-suave">
                    {textoLinea(l)}
                    {extra?.(l, i)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
