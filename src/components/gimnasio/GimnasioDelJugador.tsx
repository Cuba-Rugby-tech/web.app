"use client";

import { useEffect, useState } from "react";

import {
  leerAvisosDivision,
  leerEjercicios,
  leerObjetivos,
  leerSesiones,
} from "@/components/gimnasio/datos";
import {
  leerTestsJugador,
  type ResultadosJugador,
} from "@/components/tests/datos";
import {
  catalogo,
  ejerciciosDelJugador,
  MESES_EJERCICIOS,
  promedioWellness,
  semanasDelJugador,
  sumarDias,
  WELLNESS,
  WELLNESS_BAJO,
  sesionesConAvisos,
  type Ejercicio,
  type SesionGimnasio,
  adherencia,
  SEMANAS_ADHERENCIA,
} from "@/lib/gimnasio";
import { fechaLocal } from "@/lib/presentismo";
import { resumenTest, testPorId } from "@/lib/tests";

// Gimnasio en la ficha (staff de la división, preparador físico, coordinación y admin):
// sesiones y carga interna de las últimas semanas, mejor peso por ejercicio y 1RM estimado contra el último test.

interface Datos {
  sesiones: SesionGimnasio[];
  ejercicios: Ejercicio[];
  tests: ResultadosJugador;
  objetivo: number;
  wellness: ReturnType<typeof promedioWellness>; // últimos 14 días
}

const fechaCorta = (f: string) => f.split("-").reverse().slice(0, 2).join("/");
const kg = (n: number) => `${n.toLocaleString("es-AR")} kg`;

function hace(meses: number) {
  const d = new Date();
  d.setMonth(d.getMonth() - meses);
  return fechaLocal(d);
}

export function GimnasioDelJugador({
  jugadorId,
  divisionId,
}: {
  jugadorId: string;
  divisionId: string;
}) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setDatos(null);
    Promise.all([
      leerSesiones(divisionId),
      leerEjercicios(),
      leerTestsJugador(jugadorId).catch(() => ({})),
      leerObjetivos([divisionId]),
      leerAvisosDivision(divisionId).catch(() => []),
    ])
      .then(
        ([sesiones, propios, tests, obj, avisos]) =>
          vigente &&
          setDatos({
            // Incluye lo que avisó el jugador (sin ejercicios) si el PF no lo registró
            sesiones: sesionesConAvisos(
              sesiones,
              avisos.filter((a) => a.jugadorId === jugadorId),
            ).filter((s) => s.registros?.[jugadorId]),
            ejercicios: catalogo(propios),
            tests,
            objetivo: obj[divisionId],
            wellness: promedioWellness(
              avisos.filter(
                (a) => a.jugadorId === jugadorId && a.fecha >= sumarDias(fechaLocal(), -14),
              ),
            ),
          }),
      )
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [jugadorId, divisionId]);

  if (error)
    return (
      <p className="mt-2 text-sm text-red-400">
        No se pudo cargar el gimnasio.
      </p>
    );
  if (!datos) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;
  if (datos.sesiones.length === 0)
    return (
      <p className="mt-2 text-sm text-suave">
        Todavía no tiene sesiones de gimnasio registradas.
      </p>
    );

  const semanas = semanasDelJugador(datos.sesiones, jugadorId, fechaLocal());
  const adh = adherencia(
    datos.sesiones.map((s) => s.fecha),
    datos.objetivo,
    fechaLocal(),
  );
  const max = Math.max(1, ...semanas.map((s) => s.cargaInterna));
  const ejercicios = ejerciciosDelJugador(
    datos.sesiones,
    jugadorId,
    hace(MESES_EJERCICIOS),
  )
    .map((x) => ({
      ...x,
      e: datos.ejercicios.find((e) => e.id === x.ejercicioId),
    }))
    .sort(
      (a, b) =>
        Number(!!b.e?.test) - Number(!!a.e?.test) ||
        (a.e?.nombre ?? "").localeCompare(b.e?.nombre ?? "", "es"),
    );

  const w = datos.wellness;
  return (
    <div className="mt-2">
      {w.n > 0 && (
        <p className="mb-2 text-sm text-suave">
          Wellness{" "}
          <span className="text-xs text-tenue">(14 días · {w.n} avisos · 1 mal, 5 bien)</span>:{" "}
          {WELLNESS.map((x, i) => (
            <span key={x.id}>
              {i > 0 && " · "}
              {x.corto}{" "}
              <span
                className={`font-semibold ${w[x.id] != null && w[x.id]! <= WELLNESS_BAJO ? "text-amber-300" : "text-texto"}`}
              >
                {w[x.id]?.toLocaleString("es-AR") ?? "—"}
              </span>
            </span>
          ))}
        </p>
      )}
      {adh.pct !== null && (
        <p className="text-sm text-suave">
          Adherencia:{" "}
          <span className={`font-semibold ${adh.pct >= 80 ? "text-texto" : "text-amber-300"}`}>
            {adh.pct}%
          </span>{" "}
          <span className="text-xs text-tenue">
            ({adh.hechas} de {adh.esperadas} sesiones · {SEMANAS_ADHERENCIA} semanas completas)
          </span>
        </p>
      )}
      <p className="mt-2 text-xs text-tenue">
        Últimas {semanas.length} semanas · objetivo {datos.objetivo} sesiones
      </p>
      <div
        className="mt-2 grid grid-cols-4 gap-2"
        aria-label="Sesiones y carga interna por semana"
      >
        {semanas.map((s) => (
          <div
            key={s.lunes}
            className="flex flex-col items-center gap-1 text-xs"
          >
            <span className="text-suave">{s.cargaInterna || "—"}</span>
            <div className="flex h-16 w-full items-end rounded-lg bg-superficie">
              <div
                className="w-full rounded-lg bg-acento/70"
                style={{ height: `${(s.cargaInterna / max) * 100}%` }}
              />
            </div>
            <span
              className={
                s.sesiones >= datos.objetivo
                  ? "text-green-300"
                  : "text-amber-300"
              }
            >
              {s.sesiones}/{datos.objetivo}
            </span>
            <span className="text-tenue">{fechaCorta(s.lunes)}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs text-tenue">
        Arriba: carga interna (RPE × min). Abajo: sesiones de la semana.
      </p>

      {ejercicios.length > 0 && (
        <ul className="mt-3 divide-y divide-borde">
          {ejercicios.map((x) => {
            const t = x.e?.test ? testPorId(x.e.test) : undefined;
            const ultimo = t
              ? resumenTest(t, datos.tests[t.id])?.ultimo
              : undefined;
            return (
              <li
                key={x.ejercicioId}
                className="flex items-baseline justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate text-texto">
                  {x.e?.nombre ?? "Ejercicio borrado"}
                </span>
                <span className="shrink-0 text-right text-suave">
                  {kg(x.mejorKg)} × {x.reps}{" "}
                  <span className="text-xs text-tenue">
                    ({fechaCorta(x.fecha)})
                  </span>
                  {t && x.rmEstimado !== null && (
                    <span className="block text-xs">
                      <span className="text-acento">
                        1RM estimado {kg(x.rmEstimado)}
                      </span>
                      {ultimo ? (
                        <span className="text-tenue">
                          {" "}
                          · test {kg(ultimo.valor)} ({fechaCorta(ultimo.fecha)})
                        </span>
                      ) : (
                        <span className="text-tenue"> · sin test</span>
                      )}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-1 text-xs text-tenue">
        Mejor peso de los últimos {MESES_EJERCICIOS} meses. 1RM estimado con
        Epley (hasta 10 repeticiones).
      </p>
    </div>
  );
}
