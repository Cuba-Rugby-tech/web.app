"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Detalle, type FilaDetalle } from "@/components/inicio/Detalle";
import { leerMes, type MedidosMes } from "@/components/mediciones/datos";
import { nombreVista, vistaDe, VISTAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { mesDe, nombreMes, resumenMes, sumarMeses } from "@/lib/mediciones";
import { fechaLocal } from "@/lib/presentismo";

// Tarjeta del perfil mensual en el Inicio: % de jugadores con el peso del mes, por división, y quiénes faltan.
// Lee los resúmenes medicionesMes (un documento por división y mes). Regla de oro: no envía nada.

interface Datos {
  jugadores: { id: string; divisionId: string }[];
  nombres: Record<string, string>;
  actual: MedidosMes;
  anterior: MedidosMes;
}

async function leerDatos(divisiones: string[], mes: string): Promise<Datos> {
  const ids = divisiones.length ? divisiones : ["-"];
  const [js, actual, anterior] = await Promise.all([
    getDocs(
      query(
        collection(getDb(), "jugadores"),
        where("divisionActual", "in", ids),
      ),
    ),
    Promise.all(divisiones.map((d) => leerMes(d, mes))),
    Promise.all(divisiones.map((d) => leerMes(d, sumarMeses(mes, -1)))),
  ]);
  const activos = js.docs.filter((d) => d.data().activo !== false);
  return {
    jugadores: activos.map((d) => ({
      id: d.id,
      divisionId: String(d.data().divisionActual),
    })),
    nombres: Object.fromEntries(
      activos.map((d) => [d.id, `${d.data().apellido}, ${d.data().nombre}`]),
    ),
    actual: Object.assign({}, ...actual),
    anterior: Object.assign({}, ...anterior),
  };
}

const pctDe = (n: number, total: number) =>
  total ? Math.round((n / total) * 100) : null;

export function PanelMediciones({ divisiones }: { divisiones: string[] }) {
  const mes = mesDe(fechaLocal());
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<{
    titulo: string;
    subtitulo: string;
    filas: FilaDetalle[];
  } | null>(null);
  const cerrar = useCallback(() => setDetalle(null), []);
  const clave = divisiones.join(",");

  useEffect(() => {
    let vigente = true;
    leerDatos(clave.split(","), mes)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave, mes]);

  const res = useMemo(
    () => (datos ? resumenMes(datos.jugadores, datos.actual) : null),
    [datos],
  );
  const resAnt = useMemo(
    () => (datos ? resumenMes(datos.jugadores, datos.anterior) : null),
    [datos],
  );
  const porVista = useMemo(
    () =>
      VISTAS.filter((v) => v.divisiones.some((d) => divisiones.includes(d)))
        .map((v) => {
          const en = (f: { divisionId: string }) =>
            vistaDe(f.divisionId).id === v.id;
          const filas = (res?.filas ?? []).filter(en);
          const ant = (resAnt?.filas ?? []).filter(en);
          return {
            id: v.id,
            nombre: v.nombre,
            filas,
            total: filas.length,
            medidos: filas.filter((f) => f.medido).length,
            anterior: pctDe(ant.filter((f) => f.medido).length, ant.length),
          };
        })
        .filter((v) => v.total > 0),
    [res, resAnt, divisiones],
  );

  if (error)
    return (
      <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">
        No se pudo cargar el peso del mes: {error}
      </p>
    );
  if (!datos || !res)
    return <p className="mt-3 text-sm text-tenue">Cargando peso y altura…</p>;

  function verFaltan(
    titulo: string,
    filas: ReturnType<typeof resumenMes>["filas"],
  ) {
    const xs = filas.filter((f) => !f.medido);
    setDetalle({
      titulo,
      subtitulo: `${xs.length} sin el peso de ${nombreMes(mes)}`,
      filas: xs.map((f) => ({
        jugadorId: f.jugadorId,
        sub: divisiones.length > 1 ? nombreVista(f.divisionId) : undefined,
        valor: (
          <span className="text-suave">
            {typeof datos!.anterior[f.jugadorId]?.pesoKg === "number"
              ? `${datos!.anterior[f.jugadorId].pesoKg} kg el mes pasado`
              : "—"}
          </span>
        ),
      })),
    });
  }

  const p = pctDe(res.medidos, res.total);
  return (
    <>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_2fr]">
        <section className="rounded-2xl border border-borde bg-superficie p-5">
          <h2 className="etiqueta text-tenue">Medidos en {nombreMes(mes)}</h2>
          <button
            type="button"
            onClick={() => verFaltan("Sin el peso del mes", res.filas)}
            className="titulo mt-2 block text-left text-4xl text-texto hover:underline"
          >
            {p === null ? "—" : `${p}%`}
          </button>
          <p className="mt-1 text-sm text-suave">
            {res.medidos} de {res.total} con el peso del mes
          </p>
          <div className="mt-1 flex flex-wrap gap-3 text-xs">
            <button
              type="button"
              onClick={() => verFaltan("Sin el peso del mes", res.filas)}
              className="text-acento hover:underline"
            >
              Ver quiénes faltan →
            </button>
            <Link href="/mediciones/" className="text-acento hover:underline">
              Cargar →
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-borde bg-superficie p-5">
          <h2 className="etiqueta text-tenue">Peso del mes por división</h2>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-tenue">
                <th className="py-1.5 font-medium">División</th>
                <th className="py-1.5 text-right font-medium">Este mes</th>
                <th className="py-1.5 text-right font-medium">Mes pasado</th>
              </tr>
            </thead>
            <tbody>
              {porVista.map((v) => {
                const pv = pctDe(v.medidos, v.total);
                return (
                  <tr key={v.id} className="border-t border-borde">
                    <td className="py-2 text-texto">{v.nombre}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          verFaltan(
                            `${v.nombre} · sin el peso del mes`,
                            v.filas,
                          )
                        }
                        className="text-suave hover:underline"
                        title="Ver quiénes faltan"
                      >
                        {pv === null ? "—" : `${pv}%`}{" "}
                        <span className="text-xs text-tenue">
                          ({v.medidos}/{v.total})
                        </span>
                      </button>
                    </td>
                    <td className="py-2 text-right text-suave">
                      {v.anterior === null ? "—" : `${v.anterior}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {detalle && (
        <Detalle {...detalle} nombres={datos.nombres} onCerrar={cerrar} />
      )}
    </>
  );
}
