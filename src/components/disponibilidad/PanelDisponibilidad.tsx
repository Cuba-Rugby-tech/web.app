"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

import { leerDisponibilidad } from "@/components/disponibilidad/datos";
import { Semaforo } from "@/components/disponibilidad/Semaforo";
import { Detalle, type FilaDetalle } from "@/components/inicio/Detalle";
import {
  DIAS_AVISO_APTO,
  disponibilidadDe,
  ESTADOS_DISPONIBILIDAD,
  ORDEN_DISPONIBILIDAD,
  resumenDisponibilidad,
  type EstadoDisponibilidad,
  type FilaDisponibilidad,
} from "@/lib/disponibilidad";
import { nombreVista, VISTAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { textoZona } from "@/lib/lesiones";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador, Perfil } from "@/lib/types";

// Disponibilidad en el Inicio: % disponible, cuántos en cada estado y aptos por vencer. Al tocar, quiénes son.
// ⚠️ Dato de salud: staff, coordinación, admin y médico. Regla de oro: no se envía nada.

const COLOR: Record<EstadoDisponibilidad, string> = {
  disponible: "bg-green-400",
  recuperacion: "bg-amber-400",
  lesionado: "bg-red-400",
  revisar: "bg-green-400",
  noApto: "bg-red-700",
  tocado: "bg-orange-400",
};

const fechaCorta = (f: string) => f.split("-").reverse().join("/");

export function PanelDisponibilidad({ perfil, divisiones }: { perfil: Perfil; divisiones: string[] }) {
  const [filas, setFilas] = useState<FilaDisponibilidad[] | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<{ titulo: string; filas: FilaDetalle[] } | null>(null);
  const clave = divisiones.join(",");

  useEffect(() => {
    let vigente = true;
    const ids = clave.split(",");
    Promise.all([
      getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "in", ids))),
      leerDisponibilidad(perfil, ids),
    ])
      .then(([snap, lesiones]) => {
        if (!vigente) return;
        const js = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) })).filter((j) => j.activo !== false);
        setNombres(Object.fromEntries(js.map((j) => [j.id, `${j.apellido}, ${j.nombre}`])));
        setFilas(disponibilidadDe(js, lesiones, fechaLocal()));
      })
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave, perfil]);

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudo cargar la disponibilidad: {error}</p>;
  if (!filas) return <p className="mt-3 text-sm text-tenue">Cargando disponibilidad…</p>;

  const r = resumenDisponibilidad(filas);
  const conVista = divisiones.length > 1;
  const sub = (f: FilaDisponibilidad) =>
    [
      conVista ? nombreVista(f.divisionId) : null,
      f.lesion ? textoZona(f.lesion) : null,
      f.estado === "tocado" ? f.lesion?.condicion : null,
      f.aptoHasta && f.apto !== "vigente" ? `apto ${f.apto === "vencido" ? "venció" : "vence"} ${fechaCorta(f.aptoHasta)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  const abrir = (titulo: string, fs: FilaDisponibilidad[]) =>
    setDetalle({ titulo, filas: fs.map((f) => ({ jugadorId: f.jugadorId, sub: sub(f) || undefined, valor: <Semaforo estado={f.estado} /> })) });
  const vistas = VISTAS.filter((v) => v.divisiones.some((d) => divisiones.includes(d)))
    .map((v) => {
      const fs = filas.filter((f) => v.divisiones.includes(f.divisionId));
      return { ...v, fs, disp: fs.filter((f) => f.estado === "disponible").length };
    })
    .filter((v) => v.fs.length);

  return (
    <>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_2fr]">
        <section className="rounded-2xl border border-borde bg-superficie p-5">
          <h3 className="etiqueta text-tenue">Disponibles hoy</h3>
          <button onClick={() => abrir("Disponibles", filas.filter((f) => f.estado === "disponible"))} className="titulo mt-2 text-4xl text-texto hover:underline">
            {r.pctDisponible === null ? "—" : `${r.pctDisponible}%`}
          </button>
          <p className="mt-1 text-sm text-suave">
            {r.porEstado.disponible} de {r.total} jugadores
          </p>
          {(r.aptoPorVencer > 0 || r.aptoSinCargar > 0) && (
            <p className="mt-2 flex flex-wrap gap-x-3 text-sm">
              {r.aptoPorVencer > 0 && (
                <button onClick={() => abrir(`Aptos que vencen en ${DIAS_AVISO_APTO} días`, filas.filter((f) => f.apto === "porVencer"))} className="text-amber-300 hover:underline">
                  {r.aptoPorVencer} {r.aptoPorVencer === 1 ? "apto vence" : "aptos vencen"} pronto →
                </button>
              )}
              {r.aptoSinCargar > 0 && (
                <button onClick={() => abrir("Apto médico sin cargar", filas.filter((f) => f.apto === "sinCargar"))} className="text-tenue hover:underline">
                  {r.aptoSinCargar} sin apto cargado
                </button>
              )}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-borde bg-superficie p-5">
          <h3 className="etiqueta text-tenue">Por estado</h3>
          {r.total > 0 && (
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-superficie-alta" aria-hidden="true">
              {ORDEN_DISPONIBILIDAD.map((e) =>
                r.porEstado[e] ? <div key={e} className={COLOR[e]} style={{ width: `${(r.porEstado[e] / r.total) * 100}%` }} /> : null,
              )}
            </div>
          )}
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-suave">
            {ORDEN_DISPONIBILIDAD.map((e) => (
              <li key={e}>
                <button onClick={() => abrir(ESTADOS_DISPONIBILIDAD[e].texto, filas.filter((f) => f.estado === e))} className="hover:underline">
                  {ESTADOS_DISPONIBILIDAD[e].emoji} {ESTADOS_DISPONIBILIDAD[e].texto}: <b className="text-texto">{r.porEstado[e]}</b>
                </button>
              </li>
            ))}
          </ul>
          {vistas.length > 1 && (
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
              {vistas.map((v) => (
                <li key={v.id}>
                  <button onClick={() => abrir(v.nombre, v.fs)} className="flex w-full justify-between gap-2 hover:underline">
                    <span className="text-suave">{v.nombre}</span>
                    <span className="text-texto">
                      {v.disp}/{v.fs.length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {detalle && <Detalle titulo={detalle.titulo} filas={detalle.filas} nombres={nombres} onCerrar={() => setDetalle(null)} />}
    </>
  );
}
