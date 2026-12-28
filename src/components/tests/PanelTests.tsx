"use client";

import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Detalle, type FilaDetalle } from "@/components/inicio/Detalle";
import { fechaCorta } from "@/components/lesiones/ItemLesion";
import type { Estandares, ResultadosJugador } from "@/components/tests/datos";
import { nombreVista, vistaDe, VISTAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { fechaLocal } from "@/lib/presentismo";
import { conUnidad, MESES_AL_DIA, resumenTestInicio, TESTS, TESTS_VISIBLES, type EstandaresPuesto, type FilaTestInicio, type TestId } from "@/lib/tests";

// Tarjetas de tests físicos del Inicio (staff, coordinación, admin y preparador físico).
// Se calculan en el navegador con los jugadores activos, sus resultados y los estándares de cada división.
// Regla de oro: solo muestra datos, no envía nada.

interface Datos {
  jugadores: { id: string; divisionId: string; puestoNumero: number | null }[];
  nombres: Record<string, string>;
  resultados: Record<string, ResultadosJugador>;
  estandares: Record<string, Estandares>;
  porPuesto: Record<string, EstandaresPuesto>;
}

async function leerDatos(divisiones: string[]): Promise<Datos> {
  const db = getDb();
  const ids = divisiones.length ? divisiones : ["-"];
  // Las reglas exigen el filtro por división al staff (jugadores y testsJugador)
  const [js, ts, es] = await Promise.all([
    getDocs(query(collection(db, "jugadores"), where("divisionActual", "in", ids))),
    getDocs(query(collection(db, "testsJugador"), where("divisionId", "in", ids))),
    Promise.all(divisiones.map((d) => getDoc(doc(db, "testsEstandares", d)).then((s) => [d, s.data()] as const))),
  ]);
  const activos = js.docs.filter((d) => d.data().activo !== false);
  return {
    jugadores: activos.map((d) => ({
      id: d.id,
      divisionId: String(d.data().divisionActual),
      puestoNumero: typeof d.data().puestoNumero === "number" ? d.data().puestoNumero : null,
    })),
    nombres: Object.fromEntries(activos.map((d) => [d.id, `${d.data().apellido}, ${d.data().nombre}`])),
    resultados: Object.fromEntries(ts.docs.map((d) => [d.id, (d.data().resultados ?? {}) as ResultadosJugador])),
    estandares: Object.fromEntries(es.map(([d, x]) => [d, (x?.valores ?? {}) as Estandares])),
    porPuesto: Object.fromEntries(es.map(([d, x]) => [d, (x?.porPuesto ?? {}) as EstandaresPuesto])),
  };
}

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-superficie p-5">
      <h2 className="etiqueta text-tenue">{titulo}</h2>
      {children}
    </section>
  );
}

const pctDe = (n: number, total: number) => (total ? Math.round((n / total) * 100) : null);

export function PanelTests({ divisiones }: { divisiones: string[] }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testId, setTestId] = useState<TestId>("bronco");
  const [detalle, setDetalle] = useState<{ titulo: string; subtitulo: string; filas: FilaDetalle[] } | null>(null);
  const cerrar = useCallback(() => setDetalle(null), []);
  const clave = divisiones.join(",");
  const conDivision = divisiones.length > 1;

  useEffect(() => {
    let vigente = true;
    leerDatos(clave.split(","))
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave]);

  const test = TESTS.find((t) => t.id === testId)!;
  const resumen = useMemo(
    () => (datos ? resumenTestInicio(test, datos.jugadores, datos.resultados, datos.estandares, fechaLocal(), datos.porPuesto) : null),
    [datos, test],
  );
  // Por vista (Plantel incluye M22)
  const porVista = useMemo(
    () =>
      VISTAS.filter((v) => v.divisiones.some((d) => divisiones.includes(d)))
        .map((v) => {
          const filas = (resumen?.filas ?? []).filter((f) => vistaDe(f.divisionId).id === v.id);
          const alDia = filas.filter((f) => f.alDia);
          return {
            id: v.id,
            nombre: v.nombre,
            filas,
            total: filas.length,
            alDia: alDia.length,
            debajo: filas.filter((f) => f.debajo).length,
            promedio: alDia.length ? alDia.reduce((s, f) => s + f.ultimo!.valor, 0) / alDia.length : null,
          };
        })
        .filter((v) => v.total > 0),
    [resumen, divisiones],
  );

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudieron cargar los tests: {error}</p>;
  if (!datos || !resumen) return <p className="mt-3 text-sm text-tenue">Cargando tests físicos…</p>;

  const sub = (f: FilaTestInicio) => (conDivision ? nombreVista(f.divisionId) : undefined);

  function verSinTest(titulo: string, filas: FilaTestInicio[]) {
    const xs = filas.filter((f) => !f.alDia).sort((a, b) => (a.ultimo?.fecha ?? "").localeCompare(b.ultimo?.fecha ?? ""));
    setDetalle({
      titulo,
      subtitulo: `${test.nombre} · ${xs.length} sin test en los últimos ${MESES_AL_DIA} meses`,
      filas: xs.map((f) => ({
        jugadorId: f.jugadorId,
        sub: sub(f),
        valor: <span className="text-suave">{f.ultimo ? `Último: ${fechaCorta(f.ultimo.fecha)}` : "Nunca"}</span>,
      })),
    });
  }

  function verDebajo(titulo: string, filas: FilaTestInicio[]) {
    const xs = filas.filter((f) => f.debajo);
    setDetalle({
      titulo,
      subtitulo: `${test.nombre} · ${xs.length} debajo del estándar (de su puesto o su división)`,
      filas: xs.map((f) => ({
        jugadorId: f.jugadorId,
        sub: sub(f),
        valor: (
          <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-red-300">
            {conUnidad(test, f.ultimo!.valor)} · est. {conUnidad(test, f.estandar!)}
          </span>
        ),
      })),
    });
  }

  const pAlDia = pctDe(resumen.alDia, resumen.total);
  const verBtn = "text-left hover:underline";

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Test">
        {TESTS_VISIBLES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTestId(t.id)}
            aria-pressed={t.id === testId}
            className={`rounded-full border px-3 py-1 text-sm ${t.id === testId ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
          >
            {t.nombre}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1fr_2fr]">
        <Tarjeta titulo="Test al día">
          <button type="button" onClick={() => verSinTest("Sin el test al día", resumen.filas)} className={`titulo mt-2 block text-4xl text-texto ${verBtn}`}>
            {pAlDia === null ? "—" : `${pAlDia}%`}
          </button>
          <p className="mt-1 text-sm text-suave">
            {resumen.alDia} de {resumen.total} con {test.nombre} en los últimos {MESES_AL_DIA} meses
          </p>
          <button type="button" onClick={() => verSinTest("Sin el test al día", resumen.filas)} className="mt-1 text-xs text-acento hover:underline">
            Ver quiénes faltan →
          </button>
        </Tarjeta>

        <Tarjeta titulo="Debajo del estándar">
          <button
            type="button"
            onClick={() => verDebajo("Debajo del estándar", resumen.filas)}
            disabled={!resumen.debajo}
            className={`titulo mt-2 block text-4xl ${resumen.debajo ? "text-amber-300" : "text-green-300"} enabled:hover:underline`}
          >
            {resumen.debajo}
          </button>
          <p className="mt-1 text-sm text-suave">
            {resumen.filas.some((f) => f.estandar !== null) ? "Con el test al día, según su último resultado" : "Ninguna división tiene estándar para este test"}
          </p>
        </Tarjeta>

        <Tarjeta titulo={`${test.nombre} por división`}>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-tenue">
                <th className="py-1.5 font-medium">División</th>
                <th className="py-1.5 text-right font-medium">Al día</th>
                <th className="py-1.5 text-right font-medium">Promedio</th>
                <th className="py-1.5 text-right font-medium">Debajo</th>
              </tr>
            </thead>
            <tbody>
              {porVista.map((v) => {
                const p = pctDe(v.alDia, v.total);
                return (
                  <tr key={v.id} className="border-t border-borde">
                    <td className="py-2 text-texto">{v.nombre}</td>
                    <td className="py-2 text-right">
                      <button type="button" onClick={() => verSinTest(`${v.nombre} · sin el test al día`, v.filas)} className="text-suave hover:underline" title="Ver quiénes faltan">
                        {p === null ? "—" : `${p}%`} <span className="text-xs text-tenue">({v.alDia}/{v.total})</span>
                      </button>
                    </td>
                    <td className="py-2 text-right text-suave">{v.promedio === null ? "—" : conUnidad(test, v.promedio)}</td>
                    <td className="py-2 text-right">
                      {v.debajo ? (
                        <button type="button" onClick={() => verDebajo(`${v.nombre} · debajo del estándar`, v.filas)} className="text-amber-300 hover:underline">
                          {v.debajo}
                        </button>
                      ) : (
                        <span className="text-tenue">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Tarjeta>
      </div>

      {detalle && <Detalle {...detalle} nombres={datos.nombres} onCerrar={cerrar} />}
    </>
  );
}
