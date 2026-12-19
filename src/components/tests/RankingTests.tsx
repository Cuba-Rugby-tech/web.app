"use client";

import { useEffect, useState } from "react";

import { RankingJugador } from "@/components/ranking/RankingJugador";
import { leerEstandares, leerRankingTests, type EstandaresDivision } from "@/components/tests/datos";
import { comparablesDeTests, testsConMarcas, type FilaRankingTests } from "@/lib/rankingTests";
import { conUnidad, GRUPOS_PUESTO, grupoLinea, testPorId, type TestId } from "@/lib/tests";

// Ranking de tests del jugador (Mis tests): la misma pantalla que el de gimnasio, con el mejor resultado de la temporada.
export function RankingTests({ divisionId, division, yo, puesto }: { divisionId: string; division: string; yo: string; puesto: number | null }) {
  const [datos, setDatos] = useState<{ filas: FilaRankingTests[]; e: EstandaresDivision } | null>(null);

  useEffect(() => {
    Promise.all([leerRankingTests(divisionId).catch(() => []), leerEstandares(divisionId).catch((): EstandaresDivision => ({ valores: {}, porPuesto: {} }))]).then(
      ([filas, e]) => setDatos({ filas, e }),
    );
  }, [divisionId]);

  if (!datos) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;
  const grupo = grupoLinea(puesto);
  const nombreGrupo = GRUPOS_PUESTO.find((g) => g.id === grupo)?.nombre;
  return (
    <RankingJugador
      items={testsConMarcas(datos.filas).map((t) => ({ id: t.id, nombre: t.nombre, mejor: t.mejor }))}
      filas={comparablesDeTests(datos.filas)}
      division={division}
      yo={yo}
      puesto={puesto}
      formato={(id, v) => {
        const t = testPorId(id);
        return t ? conUnidad(t, v) : String(v);
      }}
      objetivo={(id, dePuesto) => {
        const p = dePuesto && grupo ? datos.e.porPuesto?.[id as TestId]?.[grupo] : undefined;
        if (typeof p === "number") return { valor: p, titulo: `Objetivo ${nombreGrupo}` };
        const d = datos.e.valores?.[id as TestId];
        return typeof d === "number" ? { valor: d, titulo: `Objetivo ${division}` } : null;
      }}
      vacio="Todavía no hay resultados cargados esta temporada."
      sinMarca="Sin resultado"
      nota="Mejor resultado de la temporada de cada uno."
    />
  );
}
