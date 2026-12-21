"use client";

import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";

import { leerCitasDeTipos } from "@/components/citas/datos";
import { leerResumenMes } from "@/components/entrenamientos/datos";
import { deFecha, type DiasLibres, type TemporadasDivision } from "@/lib/calendario";
import { nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import type { Horario } from "@/lib/horarios";
import { agendaAT, mesesAgenda, sinPlan, type DivisionAgendaAT, type ItemAgendaAT } from "@/lib/inicioAT";
import type { Condicion, EstadoPartido } from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";

// Agenda del Inicio del AT: los próximos 14 días de sus divisiones. Cada entrenamiento dice si ya tiene plan y lleva
// al plan de esa sesión; también los partidos y sus citas de análisis de video.

const corto = (f: string) => {
  const d = deFecha(f);
  return `${["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

type PartidoDoc = { divisionId: string; fecha: string; hora: string; rival: string; condicion: Condicion; estado: EstadoPartido; lugar: string | null };

async function leerDivision(id: string, meses: string[]): Promise<{ div: DivisionAgendaAT; partidos: PartidoDoc[] }> {
  const [d, ps, ...resumenes] = await Promise.all([
    getDoc(doc(getDb(), "divisiones", id)),
    getDocs(query(collection(getDb(), "agendaPartidos"), where("divisionId", "==", id))),
    ...meses.map((m) => leerResumenMes(id, m).catch(() => ({}))),
  ]);
  const x = d.data();
  return {
    div: {
      id,
      horarios: (x?.horarios ?? []) as Horario[],
      libres: x?.diasLibres as DiasLibres | undefined,
      temporadas: x?.temporadas as TemporadasDivision | undefined,
      planificadas: new Set(resumenes.flatMap((r) => Object.keys(r))),
    },
    partidos: ps.docs.map((p) => p.data() as PartidoDoc),
  };
}

export function AgendaAT({ divisiones }: { divisiones: string[] }) {
  const [items, setItems] = useState<ItemAgendaAT[] | null>(null);
  const [error, setError] = useState(false);
  const clave = divisiones.join(",");

  useEffect(() => {
    const ids = clave ? clave.split(",") : [];
    const hoy = fechaLocal();
    const meses = mesesAgenda(hoy);
    let vigente = true;
    Promise.all([
      Promise.all(ids.map((id) => leerDivision(id, meses))),
      // Si fallan las citas, la agenda se muestra igual
      leerCitasDeTipos(["video"], false, ids).catch(() => []),
    ])
      .then(([ds, citas]) => {
        if (!vigente) return;
        setItems(agendaAT({ hoy, divisiones: ds.map((d) => d.div), partidos: ds.flatMap((d) => d.partidos), citas }));
      })
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [clave]);

  if (error) return <p className="mt-3 text-sm text-red-400">No se pudo cargar la agenda.</p>;
  if (!items) return <p className="mt-3 text-sm text-tenue">Cargando…</p>;

  const dias: [string, ItemAgendaAT[]][] = [];
  for (const i of items) {
    const ult = dias.at(-1);
    if (ult && ult[0] === i.fecha) ult[1].push(i);
    else dias.push([i.fecha, [i]]);
  }
  const faltan = sinPlan(items);
  const variasDivisiones = divisiones.length > 1;

  return (
    <div className="mt-3 rounded-2xl border border-borde bg-superficie p-5">
      <p className="text-sm text-suave">
        Próximos 14 días ·{" "}
        {faltan > 0 ? (
          <b className="text-amber-300">
            {faltan} entrenamiento{faltan === 1 ? "" : "s"} sin plan
          </b>
        ) : (
          <b className="text-green-300">todo planificado</b>
        )}
      </p>
      {dias.length === 0 ? (
        <p className="mt-3 text-sm text-suave">Nada en los próximos 14 días.</p>
      ) : (
        <ul className="mt-3">
          {dias.map(([fecha, lista]) => (
            <li key={fecha} className="border-t border-borde py-2.5 first:border-t-0">
              <p className="etiqueta text-xs text-tenue">{corto(fecha)}</p>
              <ul className="mt-1 space-y-1.5">
                {lista.map((i, n) => (
                  <li key={n} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-texto">
                      {i.tipo === "entrenamiento" ? "🏉" : i.tipo === "partido" ? "🆚" : "🎥"} {i.hora && `${i.hora} · `}
                      {i.texto}
                      {variasDivisiones && <span className="text-tenue"> · {nombreDivision(i.divisionId)}</span>}
                      {i.lugar && <span className="text-tenue"> · {i.lugar}</span>}
                    </span>
                    {i.tipo === "entrenamiento" && (
                      <Link
                        href={`/entrenamientos/?division=${i.divisionId}&sesion=${i.planId}`}
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${
                          i.planificado ? "border border-borde text-green-300 hover:bg-superficie-alta" : "bg-acento text-fondo hover:bg-acento/90"
                        }`}
                      >
                        {i.planificado ? "✅ Plan" : "Planificar"}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        <Link href="/citas/" className="text-acento hover:underline">
          Citar a análisis de video →
        </Link>
        <Link href="/videoteca/" className="text-acento hover:underline">
          Videos de cancha →
        </Link>
      </div>
    </div>
  );
}
