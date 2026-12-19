"use client";

import { useEffect, useState } from "react";

import { RankingJugador } from "@/components/ranking/RankingJugador";
import { leerEstandares, type EstandaresDivision } from "@/components/tests/datos";
import type { Ejercicio } from "@/lib/gimnasio";
import { ejerciciosConMarcas, type FilaRanking } from "@/lib/ranking";
import type { FilaComparable } from "@/lib/rankingTests";
import { GRUPOS_PUESTO, grupoLinea } from "@/lib/tests";

// Ranking de gimnasio del jugador (Mi gimnasio): la misma pantalla que el de tests, con el mejor 1RM estimado.
// Objetivo: solo los ejercicios atados a un test de 1RM (Sentadilla, Banca) usan el estándar de ese test.
export function RankingGimnasioJugador({
  filas,
  ejercicios,
  divisionId,
  division,
  yo,
  puesto,
}: {
  filas: FilaRanking[];
  ejercicios: Ejercicio[];
  divisionId: string;
  division: string;
  yo: string;
  puesto: number | null;
}) {
  const [e, setE] = useState<EstandaresDivision>({ valores: {}, porPuesto: {} });
  useEffect(() => {
    leerEstandares(divisionId).then(setE).catch(() => {});
  }, [divisionId]);

  const nombre = (id: string) => ejercicios.find((x) => x.id === id)?.nombre ?? "Ejercicio borrado";
  const items = ejerciciosConMarcas(filas)
    .map((id) => ({ id, nombre: nombre(id), mejor: "mas" as const }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const comparables: FilaComparable[] = filas.map((f) => ({
    jugadorId: f.jugadorId,
    nombre: f.nombre,
    puesto: f.puesto,
    marcas: Object.fromEntries(
      Object.entries(f.ejercicios ?? {}).map(([id, m]) => [id, { valor: m.rm, fecha: m.fecha, detalle: `${m.kg.toLocaleString("es-AR")} kg × ${m.reps}` }]),
    ),
  }));
  const grupo = grupoLinea(puesto);
  const nombreGrupo = GRUPOS_PUESTO.find((g) => g.id === grupo)?.nombre;

  return (
    <RankingJugador
      items={items}
      filas={comparables}
      division={division}
      yo={yo}
      puesto={puesto}
      formato={(_, v) => `${v.toLocaleString("es-AR")} kg`}
      objetivo={(id, dePuesto) => {
        const test = ejercicios.find((x) => x.id === id)?.test;
        if (!test) return null;
        const p = dePuesto && grupo ? e.porPuesto?.[test]?.[grupo] : undefined;
        if (typeof p === "number") return { valor: p, titulo: `Objetivo ${nombreGrupo}` };
        const d = e.valores?.[test];
        return typeof d === "number" ? { valor: d, titulo: `Objetivo ${division}` } : null;
      }}
      vacio="Todavía no hay marcas cargadas esta temporada."
      sinMarca="Sin marca"
      nota="1RM estimado (Epley) con la mejor serie de la temporada, de 1 a 10 repeticiones: sesiones del PF y sesiones registradas serie por serie. Objetivo: el estándar del test de 1RM (Sentadilla y Banca)."
    />
  );
}
