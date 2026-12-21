"use client";

import {
  anterior,
  cambioGrande,
  cambioPeso,
  evolucion,
  mesDe,
  nombreMes,
  nombreMesCorto,
  type MedicionMes,
} from "@/lib/mediciones";
import { fechaLocal } from "@/lib/presentismo";

// Medición guardada (jugadores/{id}/mediciones) → mes. La de BD.UAR usa la fecha en que se importó.
export interface MedicionGuardada {
  mes?: string;
  pesoKg?: number | null;
  estaturaM?: number | null;
  fuente?: string;
  fecha?: { toDate: () => Date };
}
export const aMedicionMes = (m: MedicionGuardada): MedicionMes & { fuente?: string } => ({
  mes: m.mes ?? (m.fecha ? mesDe(fechaLocal(m.fecha.toDate())) : "0000-00"),
  pesoKg: m.pesoKg ?? null,
  estaturaM: m.estaturaM ?? null,
  fuente: m.fuente,
});

// Peso y altura en la ficha: la última medición, el cambio contra la anterior y la evolución de los últimos 12 meses.

const fmt = (n: number) =>
  n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

export function PesoDelJugador({
  mediciones,
  soloUltimo = false,
}: {
  mediciones: (MedicionMes & { fuente?: string })[];
  // Mis datos: solo el último peso y estatura; la curva queda en Mi nutrición.
  soloUltimo?: boolean;
}) {
  if (mediciones.length === 0)
    return (
      <p className="mt-2 text-sm text-suave">
        Todavía no tiene peso ni altura cargados.
      </p>
    );
  const ordenadas = [...mediciones].sort((a, b) => b.mes.localeCompare(a.mes));
  const ultPeso = ordenadas.find((m) => m.pesoKg !== null) ?? null;
  const ultAltura = ordenadas.find((m) => m.estaturaM !== null) ?? null;
  const ant = ultPeso ? anterior(mediciones, ultPeso.mes) : null;
  const c = ultPeso ? cambioPeso(ultPeso.pesoKg, ant?.pesoKg) : null;
  const serie = evolucion(mediciones, mesDe(fechaLocal()));
  const pesos = serie
    .map((s) => s.pesoKg)
    .filter((x): x is number => x !== null);
  const min = Math.min(...pesos) - 1;
  const max = Math.max(...pesos) + 1;

  return (
    <div className="mt-2">
      <dl className="grid grid-cols-2 gap-x-4">
        <div className="py-1.5">
          <dt className="text-xs uppercase tracking-wide text-tenue">Peso</dt>
          <dd className="text-sm text-texto">
            {ultPeso ? `${fmt(ultPeso.pesoKg!)} kg` : "—"}
            {ultPeso && (
              <span className="text-xs text-tenue">
                {" "}
                · {nombreMes(ultPeso.mes)}
              </span>
            )}
            {c !== null && (
              <span
                className={`block text-xs ${cambioGrande(c) ? "text-amber-300" : "text-suave"}`}
              >
                {c > 0 ? "▲" : c < 0 ? "▼" : "="} {fmt(Math.abs(c))}% vs.{" "}
                {nombreMes(ant!.mes)}
              </span>
            )}
          </dd>
        </div>
        <div className="py-1.5">
          <dt className="text-xs uppercase tracking-wide text-tenue">
            Estatura
          </dt>
          <dd className="text-sm text-texto">
            {ultAltura ? `${ultAltura.estaturaM!.toFixed(2)} m` : "—"}
            {ultAltura && (
              <span className="text-xs text-tenue">
                {" "}
                · {nombreMes(ultAltura.mes)}
              </span>
            )}
          </dd>
        </div>
      </dl>
      {!soloUltimo && pesos.length > 1 && (
        <>
          <div
            className="mt-2 flex h-20 items-end gap-1"
            aria-label="Peso de los últimos 12 meses"
          >
            {serie.map((s) => (
              <div
                key={s.mes}
                className="flex h-full flex-1 flex-col items-center justify-end gap-0.5"
                title={
                  s.pesoKg !== null
                    ? `${nombreMes(s.mes)}: ${fmt(s.pesoKg)} kg`
                    : nombreMes(s.mes)
                }
              >
                {s.pesoKg !== null && (
                  <span className="text-[9px] text-suave">
                    {Math.round(s.pesoKg)}
                  </span>
                )}
                <div
                  className={`w-full rounded-sm ${s.pesoKg !== null ? "bg-acento/70" : "bg-superficie"}`}
                  style={{
                    height:
                      s.pesoKg !== null
                        ? `${((s.pesoKg - min) / (max - min)) * 70 + 10}%`
                        : "4px",
                  }}
                />
                <span className="text-[9px] text-tenue">
                  {nombreMesCorto(s.mes)}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-tenue">
            Peso de los últimos 12 meses.
          </p>
        </>
      )}
    </div>
  );
}
