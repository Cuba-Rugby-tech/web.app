"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  leerAvisosSemana,
  leerObjetivos,
  leerSemana,
} from "@/components/gimnasio/datos";
import { Detalle, type FilaDetalle } from "@/components/inicio/Detalle";
import { nombreVista, vistaDe, VISTAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  abreEnSemanaActual,
  lunesDe,
  promedios,
  resumenSemana,
  sumarDias,
  totalesConAvisos,
  variacion,
  VARIACION_PICO,
  type FilaGimnasio,
  type TotalJugador,
} from "@/lib/gimnasio";
import { fechaLocal } from "@/lib/presentismo";

// Tarjetas de gimnasio del Inicio (staff, coordinación, admin y preparador físico).
// Leen los totales precalculados por semana (gimnasioSemanas) y el objetivo de cada división.
// Regla de oro: solo muestra datos, no envía nada.

interface Datos {
  jugadores: { id: string; divisionId: string }[];
  nombres: Record<string, string>;
  semanas: Record<string, Record<string, TotalJugador>>; // { lunes: totales }
  objetivos: Record<string, number>;
}

async function leerDatos(
  divisiones: string[],
  lunes: string[],
): Promise<Datos> {
  const ids = divisiones.length ? divisiones : ["-"];
  const [js, semanas, objetivos] = await Promise.all([
    getDocs(
      query(
        collection(getDb(), "jugadores"),
        where("divisionActual", "in", ids),
      ),
    ),
    Promise.all(
      // Totales del PF + avisos de los jugadores (sin contar dos veces la misma sesión)
      lunes.map((l) =>
        Promise.all([
          leerSemana(divisiones, l),
          leerAvisosSemana(divisiones, l),
        ]).then(([t, avisos]) => [l, totalesConAvisos(t, avisos)] as const),
      ),
    ),
    leerObjetivos(divisiones),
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
    semanas: Object.fromEntries(semanas),
    objetivos,
  };
}

const pctDe = (n: number, total: number) =>
  total ? Math.round((n / total) * 100) : null;
const fechaCorta = (f: string) => f.split("-").reverse().slice(0, 2).join("/");

function Variacion({ v }: { v: number | null }) {
  if (v === null) return <span className="text-tenue">—</span>;
  const pico = v >= VARIACION_PICO;
  return (
    <span
      className={pico ? "text-amber-300" : v < 0 ? "text-suave" : "text-texto"}
      title={pico ? "Pico de carga contra la semana anterior" : undefined}
    >
      {v > 0 ? "▲" : v < 0 ? "▼" : "="} {Math.abs(v)}%
    </span>
  );
}

function Tarjeta({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-borde bg-superficie p-5">
      <h2 className="etiqueta text-tenue">{titulo}</h2>
      {children}
    </section>
  );
}

export function PanelGimnasio({ divisiones }: { divisiones: string[] }) {
  const actual = lunesDe(fechaLocal());
  const [enCurso, setEnCurso] = useState(false); // false = semana pasada (completa)
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<{
    titulo: string;
    subtitulo: string;
    filas: FilaDetalle[];
  } | null>(null);
  const cerrar = useCallback(() => setDetalle(null), []);
  const clave = divisiones.join(",");
  const conDivision = divisiones.length > 1;

  useEffect(() => {
    let vigente = true;
    leerDatos(clave.split(","), [
      actual,
      sumarDias(actual, -7),
      sumarDias(actual, -14),
    ])
      .then((d) => {
        if (!vigente) return;
        setDatos(d);
        if (abreEnSemanaActual(fechaLocal(), d.semanas[actual])) setEnCurso(true);
      })
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave, actual]);

  const lunes = enCurso ? actual : sumarDias(actual, -7);
  const anterior = sumarDias(lunes, -7);
  const res = useMemo(
    () =>
      datos
        ? resumenSemana(
            datos.jugadores,
            datos.semanas[lunes] ?? {},
            datos.objetivos,
          )
        : null,
    [datos, lunes],
  );
  const resAnt = useMemo(
    () =>
      datos
        ? resumenSemana(
            datos.jugadores,
            datos.semanas[anterior] ?? {},
            datos.objetivos,
          )
        : null,
    [datos, anterior],
  );
  // Por vista (Plantel incluye M22)
  const porVista = useMemo(
    () =>
      VISTAS.filter((v) => v.divisiones.some((d) => divisiones.includes(d)))
        .map((v) => {
          const enVista = (f: FilaGimnasio) =>
            vistaDe(f.divisionId).id === v.id;
          const filas = (res?.filas ?? []).filter(enVista);
          return {
            id: v.id,
            nombre: v.nombre,
            filas,
            ...promedios(filas),
            anterior: promedios((resAnt?.filas ?? []).filter(enVista))
              .cargaInterna,
          };
        })
        .filter((v) => v.total > 0),
    [res, resAnt, divisiones],
  );

  if (error)
    return (
      <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">
        No se pudo cargar el gimnasio: {error}
      </p>
    );
  if (!datos || !res || !resAnt)
    return <p className="mt-3 text-sm text-tenue">Cargando gimnasio…</p>;

  const textoSemana = `semana del ${fechaCorta(lunes)}${enCurso ? " (en curso)" : ""}`;
  function verNoCumplen(titulo: string, filas: FilaGimnasio[]) {
    const xs = filas
      .filter((f) => !f.cumple)
      .sort((a, b) => a.sesiones - b.sesiones);
    setDetalle({
      titulo,
      subtitulo: `${xs.length} no llegaron a su objetivo · ${textoSemana}`,
      filas: xs.map((f) => ({
        jugadorId: f.jugadorId,
        sub: conDivision ? nombreVista(f.divisionId) : undefined,
        valor: (
          <span className="text-suave">
            {f.sesiones}/{f.objetivo} sesiones
          </span>
        ),
      })),
    });
  }

  const p = pctDe(res.cumplen, res.total);
  const v = variacion(res.cargaInterna, resAnt.cargaInterna);

  return (
    <>
      <div
        className="mt-3 flex flex-wrap gap-1.5"
        role="group"
        aria-label="Semana"
      >
        {[
          [false, "Semana pasada"],
          [true, "Esta semana"],
        ].map(([valor, texto]) => (
          <button
            key={String(valor)}
            type="button"
            onClick={() => setEnCurso(valor as boolean)}
            aria-pressed={enCurso === valor}
            className={`rounded-full border px-3 py-1 text-sm ${enCurso === valor ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
          >
            {texto as string}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1fr_2fr]">
        <Tarjeta titulo="Cumplen el objetivo">
          <button
            type="button"
            onClick={() => verNoCumplen("No cumplen el objetivo", res.filas)}
            className="titulo mt-2 block text-left text-4xl text-texto hover:underline"
          >
            {p === null ? "—" : `${p}%`}
          </button>
          <p className="mt-1 text-sm text-suave">
            {res.cumplen} de {res.total} con sus sesiones de la {textoSemana}
          </p>
          <button
            type="button"
            onClick={() => verNoCumplen("No cumplen el objetivo", res.filas)}
            className="mt-1 text-xs text-acento hover:underline"
          >
            Ver quiénes no →
          </button>
        </Tarjeta>

        <Tarjeta titulo="Carga interna">
          <p className="titulo mt-2 text-4xl text-texto">
            {res.cargaInterna ?? "—"}
          </p>
          <p className="mt-1 text-sm text-suave">
            Promedio por jugador (RPE × min) · <Variacion v={v} /> vs. semana
            anterior
          </p>
        </Tarjeta>

        <Tarjeta titulo="Gimnasio por división">
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-tenue">
                <th className="py-1.5 font-medium">División</th>
                <th className="py-1.5 text-right font-medium">Cumplen</th>
                <th className="py-1.5 text-right font-medium">Carga int.</th>
                <th className="py-1.5 text-right font-medium">Variación</th>
              </tr>
            </thead>
            <tbody>
              {porVista.map((x) => {
                const pv = pctDe(x.cumplen, x.total);
                return (
                  <tr key={x.id} className="border-t border-borde">
                    <td className="py-2 text-texto">{x.nombre}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          verNoCumplen(`${x.nombre} · no cumplen`, x.filas)
                        }
                        className="text-suave hover:underline"
                        title="Ver quiénes no"
                      >
                        {pv === null ? "—" : `${pv}%`}{" "}
                        <span className="text-xs text-tenue">
                          ({x.cumplen}/{x.total})
                        </span>
                      </button>
                    </td>
                    <td className="py-2 text-right text-suave">
                      {x.cargaInterna ?? "—"}
                    </td>
                    <td className="py-2 text-right">
                      <Variacion v={variacion(x.cargaInterna, x.anterior)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Tarjeta>
      </div>

      {detalle && (
        <Detalle {...detalle} nombres={datos.nombres} onCerrar={cerrar} />
      )}
    </>
  );
}
