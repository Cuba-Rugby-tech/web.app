"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";

import { leerAvisosSemana, leerObjetivos, leerSemana } from "@/components/gimnasio/datos";
import { Detalle, type FilaDetalle } from "@/components/inicio/Detalle";
import { DIVISIONES, nombreVista, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { lunesDe, sumarDias, totalesConAvisos, type RutinaIndividual, type TotalJugador } from "@/lib/gimnasio";
import { noCumplenSeguidas, sinTestsTemporada, vencenEstaSemana } from "@/lib/inicioPF";
import { fechaLocal } from "@/lib/presentismo";

// Inicio del PF: alertas de todas las divisiones. Cada tarjeta abre la lista de jugadores.
// Regla de oro: solo muestra datos, no envía nada.

interface Datos {
  nombres: Record<string, string>;
  divisionDe: Record<string, string>;
  sinTests: string[];
  noCumplen: ReturnType<typeof noCumplenSeguidas>;
  vencen: RutinaIndividual[];
}

const ddmm = (f: string) => f.split("-").reverse().slice(0, 2).join("/");

async function leerDatos(hoy: string): Promise<Datos> {
  const db = getDb();
  const divisiones = DIVISIONES.map((d) => d.id);
  const lunes = lunesDe(hoy);
  // Las dos últimas semanas completas (la en curso todavía no cuenta)
  const semanas = [sumarDias(lunes, -7), sumarDias(lunes, -14)];
  const [js, ts, totales, objetivos, ind] = await Promise.all([
    getDocs(query(collection(db, "jugadores"), where("divisionActual", "in", divisiones))),
    getDocs(query(collection(db, "testsJugador"), where("divisionId", "in", divisiones))),
    Promise.all(
      semanas.map((l) =>
        Promise.all([leerSemana(divisiones, l), leerAvisosSemana(divisiones, l)]).then(([t, a]) => totalesConAvisos(t, a)),
      ),
    ),
    leerObjetivos(divisiones),
    getDocs(query(collection(db, "gimnasioIndividuales"), where("temporada", "==", String(TEMPORADA_ACTUAL)))),
  ]);
  const activos = js.docs.filter((d) => d.data().activo !== false);
  const jugadores = activos.map((d) => ({ id: d.id, divisionId: String(d.data().divisionActual) }));
  const activo = new Set(jugadores.map((j) => j.id));
  const resultados = Object.fromEntries(ts.docs.map((d) => [d.id, d.data().resultados ?? {}]));
  const individuales = ind.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<RutinaIndividual, "id">), hasta: d.data().hasta ?? null }))
    .filter((r) => activo.has(r.jugadorId));
  return {
    nombres: Object.fromEntries(activos.map((d) => [d.id, `${d.data().apellido}, ${d.data().nombre}`])),
    divisionDe: Object.fromEntries(jugadores.map((j) => [j.id, j.divisionId])),
    sinTests: sinTestsTemporada(jugadores, resultados, TEMPORADA_ACTUAL),
    noCumplen: noCumplenSeguidas(jugadores, totales as Record<string, TotalJugador>[], objetivos),
    vencen: vencenEstaSemana(individuales, hoy, lunes),
  };
}

function Tarjeta({ titulo, valor, texto, onVer }: { titulo: string; valor: number; texto: string; onVer: () => void }) {
  return (
    <button onClick={onVer} className="flex flex-col items-start rounded-2xl border border-borde bg-superficie p-5 text-left hover:bg-superficie-alta">
      <h3 className="etiqueta text-tenue">{titulo}</h3>
      <p className={`titulo mt-2 text-4xl ${valor ? "text-amber-300" : "text-texto"}`}>{valor}</p>
      <p className="mt-1 text-xs text-suave">{texto}</p>
    </button>
  );
}

export function AlertasPF() {
  const hoy = fechaLocal();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<{ titulo: string; subtitulo: string; filas: FilaDetalle[] } | null>(null);
  const cerrar = useCallback(() => setDetalle(null), []);

  useEffect(() => {
    let vigente = true;
    leerDatos(hoy)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [hoy]);

  // Rutinas que vencen, agrupadas por jugador (una fila por jugador)
  const vencenPorJugador = useMemo(() => {
    const m = new Map<string, RutinaIndividual[]>();
    for (const r of datos?.vencen ?? []) m.set(r.jugadorId, [...(m.get(r.jugadorId) ?? []), r]);
    return [...m.entries()];
  }, [datos]);

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudieron cargar las alertas: {error}</p>;
  if (!datos) return <p className="mt-3 text-sm text-tenue">Cargando alertas…</p>;

  const sub = (id: string) => nombreVista(datos.divisionDe[id] ?? "");
  const porNombre = (a: string, b: string) => (datos.nombres[a] ?? "").localeCompare(datos.nombres[b] ?? "", "es");

  return (
    <>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        <Tarjeta
          titulo="Sin tests en la temporada"
          valor={datos.sinTests.length}
          texto={`Jugadores activos sin ninguna jornada en ${TEMPORADA_ACTUAL}`}
          onVer={() =>
            setDetalle({
              titulo: "Sin tests en la temporada",
              subtitulo: `${datos.sinTests.length} jugadores sin ninguna jornada en ${TEMPORADA_ACTUAL}`,
              filas: [...datos.sinTests].sort(porNombre).map((id) => ({ jugadorId: id, sub: sub(id) })),
            })
          }
        />
        <Tarjeta
          titulo="Gimnasio: 2 semanas sin cumplir"
          valor={datos.noCumplen.length}
          texto="No llegaron al objetivo en las dos últimas semanas completas"
          onVer={() =>
            setDetalle({
              titulo: "Gimnasio: 2 semanas sin cumplir",
              subtitulo: `${datos.noCumplen.length} jugadores · sesiones de la semana pasada y la anterior`,
              filas: [...datos.noCumplen]
                .sort((a, b) => porNombre(a.jugadorId, b.jugadorId))
                .map((f) => ({
                  jugadorId: f.jugadorId,
                  sub: sub(f.jugadorId),
                  valor: (
                    <span className="text-amber-300">
                      {f.sesiones.join(" y ")} de {f.objetivo}
                    </span>
                  ),
                })),
            })
          }
        />
        <Tarjeta
          titulo="Rutinas individuales que vencen"
          valor={vencenPorJugador.length}
          texto="Vencen entre hoy y el domingo"
          onVer={() =>
            setDetalle({
              titulo: "Rutinas individuales que vencen",
              subtitulo: `${vencenPorJugador.length} jugadores · vencen esta semana`,
              filas: vencenPorJugador.map(([id, rs]) => ({
                jugadorId: id,
                sub: `${sub(id)} · ${rs.map((r) => r.nombre).join(", ")}`,
                valor: <span className="text-suave">{ddmm(rs[0].hasta!)}</span>,
              })),
            })
          }
        />
      </div>
      {detalle && <Detalle {...detalle} nombres={datos.nombres} onCerrar={cerrar} />}
    </>
  );
}
