"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useEquipos } from "@/components/equipos/useEquipos";
import { leerPartidos } from "@/components/partidos/datos";
import { fechaPartido, PastillaResultado } from "@/components/partidos/ItemPartido";
import { nombreDivision } from "@/lib/estructura";
import { resumenPorEquipo, type Partido } from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";

// Partidos en el Inicio: G-E-P, puntos, racha y próximo partido de cada equipo.
// Cada fila lleva a Partidos (el detalle de resultados y planillas).

export function PanelPartidos({ divisiones }: { divisiones: string[] }) {
  const { equipos, deDivision, nombreEquipo } = useEquipos();
  const [partidos, setPartidos] = useState<Partido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clave = divisiones.join(",");

  useEffect(() => {
    let vigente = true;
    leerPartidos(clave.split(","))
      .then((ps) => vigente && setPartidos(ps))
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave]);

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudieron cargar los partidos: {error}</p>;
  if (!partidos || !equipos) return <p className="mt-3 text-sm text-tenue">Cargando partidos…</p>;

  const hoy = fechaLocal();
  const claves = divisiones.flatMap((d) => (deDivision(d).length ? deDivision(d).map((e) => e.id) : [d]));
  const resumenes = resumenPorEquipo(claves, partidos, hoy);

  if (!resumenes.length)
    return (
      <p className="mt-3 rounded-2xl border border-borde bg-superficie p-4 text-sm text-suave">
        Todavía no hay partidos cargados.{" "}
        <Link href="/partidos/" className="text-acento hover:underline">
          Cargar el fixture →
        </Link>
      </p>
    );

  return (
    <section className="mt-3 overflow-x-auto rounded-2xl border border-borde bg-superficie p-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-tenue">
            <th className="py-2 font-medium">Equipo</th>
            <th className="py-2 text-center font-medium">G-E-P</th>
            <th className="py-2 text-center font-medium">Puntos</th>
            <th className="hidden py-2 font-medium sm:table-cell">Últimos</th>
            <th className="py-2 font-medium">Próximo</th>
          </tr>
        </thead>
        <tbody>
          {resumenes.map((r) => {
            const link = `/partidos/?division=${r.divisionId}`;
            return (
              <tr key={r.clave} className="border-t border-borde">
                <td className="py-2">
                  <Link href={link} className="text-texto hover:underline">
                    {nombreEquipo(r.clave) ?? nombreDivision(r.clave)}
                  </Link>
                  {r.racha && <span className="block text-xs text-tenue">Racha {r.racha}</span>}
                </td>
                <td className="py-2 text-center text-texto">
                  {r.g}-{r.e}-{r.p}
                </td>
                <td className="py-2 text-center text-suave">
                  {r.pf}–{r.pc}
                </td>
                <td className="hidden py-2 sm:table-cell">
                  <span className="flex gap-1">
                    {r.ultimos.map((x, i) => (
                      <PastillaResultado key={i} r={x} />
                    ))}
                  </span>
                </td>
                <td className="py-2 text-suave">
                  {r.proximo ? (
                    <Link href={`${link}&partido=${r.proximo.id}`} className="hover:underline">
                      {fechaPartido(r.proximo.fecha)} · {r.proximo.condicion === "local" ? "vs." : "en"} {r.proximo.rival}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
