"use client";

import { doc, getDoc } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";

import { leerLesionesInicio } from "@/components/lesiones/datos";
import { EstadoLesionBadge, fechaCorta } from "@/components/lesiones/ItemLesion";
import { nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  CONTEXTOS,
  diasDe,
  GRAVEDADES,
  resumenLesiones,
  superoEstimado,
  textoZona,
  vueltaEstimada,
  type Gravedad,
  type Lesion,
  type ResumenLesiones,
} from "@/lib/lesiones";
import type { Perfil } from "@/lib/types";

// Tarjetas de lesiones del Inicio (staff, coordinación, admin y médico / kine).
// Se calculan con las lesiones de la temporada y las abiertas (son pocas: no hace falta precalcular).
// Al tocar un número se abre el detalle: quiénes son.
// ⚠️ Dato de salud: solo lo ven quienes gestionan lesiones. Regla de oro: no se envía nada.

const ACTIVAS_VISIBLES = 5;
const COLOR_GRAVEDAD: Record<Gravedad, string> = { leve: "bg-green-400", moderada: "bg-amber-400", grave: "bg-red-400" };

interface Detalle {
  titulo: string;
  lesiones: Lesion[];
}

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-superficie p-5">
      <h2 className="etiqueta text-tenue">{titulo}</h2>
      {children}
    </section>
  );
}

// Botón que abre el detalle (subrayado al pasar el mouse)
function Ver({ onClick, children, className = "" }: { onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`text-left hover:underline ${className}`}>
      {children}
    </button>
  );
}

// Días de una lesión: "13 de 21 días" (si tiene estimado y sigue activa)
function textoDias(l: Lesion) {
  const dias = diasDe(l);
  if (dias === null) return "Sin revisar";
  return l.estado === "activa" && typeof l.diasEstimados === "number" ? `${dias} de ${l.diasEstimados} días` : `${dias} días`;
}

function FilaLesion({ l, nombre, conDivision }: { l: Lesion; nombre?: string; conDivision: boolean }) {
  const vuelta = l.estado === "activa" ? vueltaEstimada(l) : null;
  const supero = superoEstimado(l);
  return (
    <Link href={`/lesiones/?lesion=${l.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-superficie-alta">
      <span className="min-w-0">
        <span className="block truncate text-texto">{nombre ?? "…"}</span>
        <span className="block truncate text-xs text-tenue">
          {textoZona(l)}
          {conDivision ? ` · ${nombreDivision(l.divisionId)}` : ""}
          {vuelta && <span className={supero ? "text-amber-300" : ""}> · {supero ? "superó lo estimado" : `vuelve aprox. ${fechaCorta(vuelta)}`}</span>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="text-xs text-suave">{textoDias(l)}</span>
        {l.estado !== "activa" && <EstadoLesionBadge estado={l.estado} />}
      </span>
    </Link>
  );
}

export function PanelLesiones({ perfil, divisiones }: { perfil: Perfil; divisiones: string[] }) {
  const [resumen, setResumen] = useState<ResumenLesiones | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const clave = divisiones.join(",");
  const conDivision = divisiones.length > 1;

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const ids = new Set(clave.split(","));
        const ls = (await leerLesionesInicio(perfil)).filter((l) => ids.has(l.divisionId));
        const r = resumenLesiones(ls, String(TEMPORADA_ACTUAL));
        if (!vigente) return;
        setResumen(r);
        // Nombres de todos los que aparecen (para el detalle)
        const jids = [...new Set(ls.map((l) => l.jugadorId))];
        const ns = await Promise.all(
          jids.map((jid) =>
            getDoc(doc(getDb(), "jugadores", jid))
              .then((j) => (j.exists() ? `${j.data().apellido}, ${j.data().nombre}` : "Jugador dado de baja"))
              .catch(() => "Cambió de división"),
          ),
        );
        if (vigente) setNombres(Object.fromEntries(jids.map((jid, i) => [jid, ns[i]])));
      } catch (e) {
        if (vigente) setError((e as Error).message);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [perfil, clave]);

  useEffect(() => {
    if (!detalle) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && setDetalle(null);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [detalle]);

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudieron cargar las lesiones: {error}</p>;
  if (!resumen) return <p className="mt-3 text-sm text-tenue">Cargando lesiones…</p>;

  const { activas, avisadas, temporada, total, porGravedad, promedioDias, porContexto, zonas } = resumen;
  const visibles = verTodas ? activas : activas.slice(0, ACTIVAS_VISIBLES);
  const abrir = (titulo: string, lesiones: Lesion[]) => {
    if (lesiones.length) setDetalle({ titulo, lesiones });
  };

  return (
    <>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.4fr_1.4fr]">
        {/* KPI */}
        <Tarjeta titulo="Lesionados activos">
          <Ver onClick={() => abrir("Lesionados activos", activas)} className={`titulo mt-2 text-4xl ${activas.length ? "text-red-300" : "text-texto"}`}>
            {activas.length}
          </Ver>
          <p className="mt-1 text-sm text-suave">
            {avisadas.length ? (
              <Ver onClick={() => abrir("Avisos sin revisar", avisadas)} className="text-amber-200">
                {avisadas.length} {avisadas.length === 1 ? "aviso" : "avisos"} sin revisar →
              </Ver>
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
                <Ver onClick={() => abrir(`Lesiones de la temporada ${TEMPORADA_ACTUAL}`, temporada)}>
                  <b className="titulo text-2xl text-texto">{total}</b> lesiones
                </Ver>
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
                  <li key={g}>
                    <Ver onClick={() => abrir(GRAVEDADES[g], temporada.filter((l) => l.gravedad === g))} className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${COLOR_GRAVEDAD[g]}`} />
                      {GRAVEDADES[g]}: <b className="text-texto">{porGravedad[g]}</b>
                    </Ver>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex flex-wrap gap-x-2 text-sm text-suave">
                {CONTEXTOS.map((c, i) => (
                  <span key={c.valor}>
                    {i > 0 && "· "}
                    <Ver onClick={() => abrir(`En ${c.texto.toLowerCase()}`, temporada.filter((l) => l.contexto === c.valor))}>
                      {c.texto}: <b className="text-texto">{porContexto[c.valor]}</b>
                    </Ver>
                  </span>
                ))}
              </p>
              <p className="mt-1 text-sm text-suave">
                Zonas más frecuentes:{" "}
                {zonas.map((z, i) => (
                  <span key={z.zona}>
                    {i > 0 && ", "}
                    <Ver onClick={() => abrir(z.zona, temporada.filter((l) => l.zona === z.zona))} className="text-texto">
                      {z.zona} ({z.cantidad})
                    </Ver>
                  </span>
                ))}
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
                    <FilaLesion l={l} nombre={nombres[l.jugadorId]} conDivision={conDivision} />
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

      {/* Detalle: quiénes son */}
      {detalle && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={detalle.titulo}>
          <button aria-label="Cerrar" onClick={() => setDetalle(null)} className="absolute inset-0 bg-black/60" />
          <aside className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-borde bg-panel p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="titulo text-2xl text-texto">{detalle.titulo}</h2>
                <p className="text-sm text-tenue">
                  {detalle.lesiones.length} {detalle.lesiones.length === 1 ? "lesión" : "lesiones"}
                </p>
              </div>
              <button onClick={() => setDetalle(null)} aria-label="Cerrar" className="rounded-lg px-2 text-2xl text-suave hover:bg-superficie-alta">
                ×
              </button>
            </div>
            <ul className="mt-4">
              {detalle.lesiones.map((l) => (
                <li key={l.id} className="border-t border-borde first:border-t-0">
                  <FilaLesion l={l} nombre={nombres[l.jugadorId]} conDivision={conDivision} />
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </>
  );
}
