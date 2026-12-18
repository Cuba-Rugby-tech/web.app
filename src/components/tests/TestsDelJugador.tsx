"use client";

import { useEffect, useState } from "react";

import { leerEstandares, leerTestsJugador, type EstandaresDivision, type ResultadosJugador } from "@/components/tests/datos";
import { conUnidad, cumpleEstandar, estandarDe, formatoValor, mejora, resumenTest, TESTS } from "@/lib/tests";

const fechaCorta = (f: string) => f.split("-").reverse().join("/");

// Último y mejor resultado de cada test, con la evolución y el estándar de su puesto (o, si no hay, el de la división).
// La usan la ficha (staff, preparador físico, coordinación, admin) y "Mis tests" del jugador.
export function TestsDelJugador({ jugadorId, divisionId, puestoNumero }: { jugadorId: string; divisionId: string; puestoNumero: number | null }) {
  const [datos, setDatos] = useState<{ r: ResultadosJugador; e: EstandaresDivision } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setDatos(null);
    Promise.all([leerTestsJugador(jugadorId), leerEstandares(divisionId).catch((): EstandaresDivision => ({ valores: {}, porPuesto: {} }))])
      .then(([r, e]) => vigente && setDatos({ r, e }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [jugadorId, divisionId]);

  if (error) return <p className="mt-2 text-sm text-red-400">No se pudieron cargar los tests.</p>;
  if (!datos) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;

  const filas = TESTS.map((t) => ({ t, r: resumenTest(t, datos.r[t.id]) })).filter((x) => x.r);
  if (filas.length === 0) return <p className="mt-2 text-sm text-suave">Todavía no hay tests cargados.</p>;

  return (
    <ul className="mt-2 divide-y divide-borde">
      {filas.map(({ t, r }) => {
        if (!r) return null;
        const m = mejora(t, r);
        const estandar = estandarDe(t.id, datos.e.valores, datos.e.porPuesto, puestoNumero);
        const cumple = cumpleEstandar(t, r.ultimo.valor, estandar);
        return (
          <li key={t.id} className="py-2 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-texto">{t.nombre}</span>
              <span className="titulo text-xl text-texto">{conUnidad(t, r.ultimo.valor)}</span>
            </div>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-suave">
              <span>{fechaCorta(r.ultimo.fecha)}</span>
              {m !== null && m !== 0 && (
                <span className={m > 0 ? "text-green-300" : "text-red-300"}>
                  {m > 0 ? "▲ mejoró" : "▼ empeoró"} {formatoValor(t, Math.abs(m))}
                  {t.tiempo ? "" : ` ${t.unidad}`}
                </span>
              )}
              {r.cantidad > 1 && <span>Mejor: {conUnidad(t, r.mejor.valor)}</span>}
              {cumple !== null && (
                <span className={cumple ? "text-green-300" : "text-amber-300"}>
                  {cumple ? "✓ Estándar" : "⚠ Debajo del estándar"} ({conUnidad(t, estandar!)})
                </span>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
