"use client";

import { doc, getDoc } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";

import { leerLesionesInicio } from "@/components/lesiones/datos";
import { nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { CONTEXTOS, GRAVEDADES, resumenLesiones, textoZona, type Gravedad, type ResumenLesiones } from "@/lib/lesiones";
import type { Perfil } from "@/lib/types";

// Tarjetas de lesiones del Inicio (staff, coordinación, admin y médico / kine).
// Se calculan con las lesiones de la temporada y las abiertas (son pocas: no hace falta precalcular).
// ⚠️ Dato de salud: solo lo ven quienes gestionan lesiones. Regla de oro: no se envía nada.

const ACTIVAS_VISIBLES = 5;
const COLOR_GRAVEDAD: Record<Gravedad, string> = { leve: "bg-green-400", moderada: "bg-amber-400", grave: "bg-red-400" };

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-superficie p-5">
      <h2 className="etiqueta text-tenue">{titulo}</h2>
      {children}
    </section>
  );
}

export function PanelLesiones({ perfil, divisiones }: { perfil: Perfil; divisiones: string[] }) {
  const [resumen, setResumen] = useState<ResumenLesiones | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const clave = divisiones.join(",");

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const ids = new Set(clave.split(","));
        const ls = (await leerLesionesInicio(perfil)).filter((l) => ids.has(l.divisionId));
        const r = resumenLesiones(ls, String(TEMPORADA_ACTUAL));
        if (!vigente) return;
        setResumen(r);
        const ns = await Promise.all(
          r.activas.map((l) =>
            getDoc(doc(getDb(), "jugadores", l.jugadorId))
              .then((j) => (j.exists() ? `${j.data().apellido}, ${j.data().nombre}` : "Jugador dado de baja"))
              .catch(() => "Cambió de división"),
          ),
        );
        if (vigente) setNombres(Object.fromEntries(r.activas.map((l, i) => [l.jugadorId, ns[i]])));
      } catch (e) {
        if (vigente) setError((e as Error).message);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [perfil, clave]);

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudieron cargar las lesiones: {error}</p>;
  if (!resumen) return <p className="mt-3 text-sm text-tenue">Cargando lesiones…</p>;

  const { activas, avisadas, total, porGravedad, promedioDias, porContexto, zonas } = resumen;
  const visibles = verTodas ? activas : activas.slice(0, ACTIVAS_VISIBLES);

  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.4fr_1.4fr]">
      {/* KPI */}
      <Tarjeta titulo="Lesionados activos">
        <p className={`titulo mt-2 text-4xl ${activas.length ? "text-red-300" : "text-texto"}`}>{activas.length}</p>
        <p className="mt-1 text-sm text-suave">
          {avisadas ? (
            <Link href="/lesiones/" className="text-amber-200 hover:underline">
              {avisadas} {avisadas === 1 ? "aviso" : "avisos"} sin revisar →
            </Link>
          ) : (
            "Sin avisos pendientes"
          )}
        </p>
      </Tarjeta>

      {/* Temporada */}
      <Tarjeta titulo={`Lesiones de la temporada ${TEMPORADA_ACTUAL}`}>
        {total === 0 ? (
          <p className="mt-3 text-sm text-suave">Sin lesiones registradas esta temporada.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave">
              <b className="titulo text-2xl text-texto">{total}</b> lesiones
              {promedioDias !== null && (
                <>
                  {" · "}
                  <b className="text-texto">{promedioDias}</b> días de baja en promedio (de alta)
                </>
              )}
            </p>
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-superficie-alta" aria-hidden="true">
              {(Object.keys(GRAVEDADES) as Gravedad[]).map((g) =>
                porGravedad[g] ? <div key={g} className={COLOR_GRAVEDAD[g]} style={{ width: `${(porGravedad[g] / total) * 100}%` }} /> : null,
              )}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
              {(Object.keys(GRAVEDADES) as Gravedad[]).map((g) => (
                <li key={g} className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${COLOR_GRAVEDAD[g]}`} />
                  {GRAVEDADES[g]}: <b className="text-texto">{porGravedad[g]}</b>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-suave">
              {CONTEXTOS.map((c) => `${c.texto}: ${porContexto[c.valor]}`).join(" · ")}
            </p>
            <p className="mt-1 text-sm text-suave">
              Zonas más frecuentes: <span className="text-texto">{zonas.map((z) => `${z.zona} (${z.cantidad})`).join(", ")}</span>
            </p>
          </>
        )}
      </Tarjeta>

      {/* Lista de activos */}
      <Tarjeta titulo="Quiénes están lesionados">
        {activas.length === 0 ? (
          <p className="mt-3 text-sm text-suave">Nadie lesionado. 💪</p>
        ) : (
          <>
            <ul className="mt-2">
              {visibles.map((l) => (
                <li key={l.id} className="border-t border-borde first:border-t-0">
                  <Link href={`/lesiones/?lesion=${l.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-superficie-alta">
                    <span className="min-w-0">
                      <span className="block truncate text-texto">{nombres[l.jugadorId] ?? "…"}</span>
                      <span className="block truncate text-xs text-tenue">
                        {textoZona(l)}
                        {divisiones.length > 1 ? ` · ${nombreDivision(l.divisionId)}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">{l.dias} días</span>
                  </Link>
                </li>
              ))}
            </ul>
            {activas.length > ACTIVAS_VISIBLES && (
              <button onClick={() => setVerTodas(!verTodas)} className="mt-2 text-sm text-acento hover:underline">
                {verTodas ? "Ver menos" : `Ver los ${activas.length} →`}
              </button>
            )}
          </>
        )}
      </Tarjeta>
    </div>
  );
}
