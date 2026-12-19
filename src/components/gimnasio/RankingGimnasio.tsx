"use client";

import { useState } from "react";

import { Opcion } from "@/components/lesiones/FormLesion";
import type { Ejercicio } from "@/lib/gimnasio";
import { ejerciciosConMarcas, LINEAS, lineaDe, ranking, type FilaRanking, type IdLinea, type PuestoRanking } from "@/lib/ranking";

// Ranking de gimnasio (autorizado por los admins 12/2026): por ejercicio, el mejor 1RM estimado de la temporada.
// Staff: la camada (división) y los pares por línea. Jugador: burbujas para compararse con la camada, su línea o su
// puesto (mismo número), una lista por vez con su posición arriba. Solo nombre, puesto y valores.
export function RankingGimnasio({
  filas,
  ejercicios,
  division,
  yo,
}: {
  filas: FilaRanking[];
  ejercicios: Ejercicio[];
  division: string; // nombre para mostrar
  yo?: string; // jugadorId (vista del jugador)
}) {
  const nombre = (id: string) => ejercicios.find((e) => e.id === id)?.nombre ?? "Ejercicio borrado";
  const ids = ejerciciosConMarcas(filas).sort((a, b) => nombre(a).localeCompare(nombre(b), "es"));
  const mia = filas.find((f) => f.jugadorId === yo);
  const [ejercicio, setEjercicio] = useState(() => ids.find((id) => mia?.ejercicios[id]) ?? ids[0] ?? "");
  const miLinea = lineaDe(mia?.puesto)?.id ?? null;
  const [linea, setLinea] = useState<IdLinea>(miLinea ?? LINEAS[0].id);
  const [grupo, setGrupo] = useState<"camada" | "linea" | "puesto">("camada");

  if (!ids.length)
    return <p className="mt-2 text-sm text-suave">Todavía no hay marcas cargadas esta temporada.</p>;

  const actual = ids.includes(ejercicio) ? ejercicio : ids[0];
  const camada = ranking(filas, actual);
  const verLinea = yo ? miLinea : linea;
  const pares = verLinea ? ranking(filas, actual, verLinea) : [];
  const textoLinea = LINEAS.find((l) => l.id === verLinea)?.texto ?? "";
  const pos = (xs: PuestoRanking[]) => xs.find((x) => x.jugadorId === yo)?.pos ?? null;

  if (yo) {
    // Vista del jugador: una lista según la burbuja elegida (línea y puesto solo si su ficha tiene puesto)
    const miPuesto = mia?.puesto ?? null;
    const opciones = [
      { id: "camada" as const, texto: `👥 Camada · ${division}`, titulo: `Camada · ${division}`, lista: camada, todos: filas },
      ...(miLinea
        ? [{ id: "linea" as const, texto: `Mi línea · ${textoLinea}`, titulo: `${textoLinea} · ${division}`, lista: pares, todos: filas.filter((f) => lineaDe(f.puesto)?.id === miLinea) }]
        : []),
      ...(miPuesto != null
        ? [
            {
              id: "puesto" as const,
              texto: `#${miPuesto} Mi puesto`,
              titulo: `Puesto #${miPuesto} · ${division}`,
              lista: ranking(filas.filter((f) => f.puesto === miPuesto), actual),
              todos: filas.filter((f) => f.puesto === miPuesto),
            },
          ]
        : []),
    ];
    const elegida = opciones.find((o) => o.id === grupo) ?? opciones[0];
    return (
      <div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ids.map((id) => (
            <Opcion key={id} activo={actual === id} onClick={() => setEjercicio(id)}>
              {nombre(id)}
            </Opcion>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {opciones.map((o) => (
            <Opcion key={o.id} activo={elegida.id === o.id} onClick={() => setGrupo(o.id)}>
              {o.texto}
            </Opcion>
          ))}
        </div>
        {miPuesto == null && <p className="mt-2 text-xs text-tenue">Tu ficha no tiene puesto: no podés compararte por línea ni por puesto.</p>}
        <div className="mt-3">
          <Kpi titulo={elegida.titulo} pos={pos(elegida.lista)} total={elegida.lista.length} />
        </div>
        <div className="mt-3">
          <Lista filas={elegida.lista} yo={yo} />
        </div>
        <SinMarca filas={elegida.todos} ejercicio={actual} yo={yo} />
        <Nota />
      </div>
    );
  }

  return (
    <div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ids.map((id) => (
          <Opcion key={id} activo={actual === id} onClick={() => setEjercicio(id)}>
            {nombre(id)}
          </Opcion>
        ))}
      </div>

      {yo && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Kpi titulo={`Camada · ${division}`} pos={pos(camada)} total={camada.length} />
          {miLinea ? (
            <Kpi titulo={textoLinea} pos={pos(pares)} total={pares.length} />
          ) : (
            <div className="rounded-2xl border border-borde bg-superficie p-3 text-xs text-tenue">
              Tu ficha no tiene puesto: no entrás en el ranking por línea.
            </div>
          )}
        </div>
      )}

      <h3 className="etiqueta mt-4 text-xs text-tenue">Camada · {division}</h3>
      <Lista filas={camada} yo={yo} />
      <SinMarca filas={filas} ejercicio={actual} />

      <h3 className="etiqueta mt-4 text-xs text-tenue">{yo ? `Tu línea · ${textoLinea || "sin puesto"}` : "Por línea"}</h3>
      {!yo && (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {LINEAS.map((l) => (
            <Opcion key={l.id} activo={linea === l.id} onClick={() => setLinea(l.id)}>
              {l.texto}
            </Opcion>
          ))}
        </div>
      )}
      {verLinea && <Lista filas={pares} yo={yo} />}
      <Nota />
    </div>
  );
}

// Los de la lista que todavía no tienen marca en ese ejercicio (para ver quién falta registrar)
function SinMarca({ filas, ejercicio, yo }: { filas: FilaRanking[]; ejercicio: string; yo?: string }) {
  const xs = filas.filter((f) => !f.ejercicios?.[ejercicio]).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  if (!xs.length) return null;
  return (
    <p className="mt-2 text-xs text-tenue">
      <span className="etiqueta">Sin marca ({xs.length}):</span>{" "}
      {xs.map((f, i) => (
        <span key={f.jugadorId} className={f.jugadorId === yo ? "font-semibold text-acento" : ""}>
          {f.nombre}
          {i < xs.length - 1 ? ", " : ""}
        </span>
      ))}
    </p>
  );
}

const Nota = () => (
  <p className="mt-3 text-xs text-tenue">
    1RM estimado (Epley) con la mejor serie de la temporada, de 1 a 10 repeticiones: sesiones del PF y sesiones
    registradas serie por serie.
  </p>
);

function Kpi({ titulo, pos, total }: { titulo: string; pos: number | null; total: number }) {
  return (
    <div className="rounded-2xl border border-borde bg-superficie p-3">
      <p className="etiqueta truncate text-xs text-tenue">{titulo}</p>
      {pos ? (
        <p className="titulo mt-1 text-3xl text-texto">
          {pos}°<span className="text-lg text-tenue"> de {total}</span>
        </p>
      ) : (
        <p className="mt-1 text-sm text-suave">Sin marca en este ejercicio</p>
      )}
    </div>
  );
}

function Lista({ filas, yo }: { filas: PuestoRanking[]; yo?: string }) {
  if (!filas.length) return <p className="mt-1 text-sm text-suave">Nadie tiene marca en este ejercicio.</p>;
  return (
    <ol className="mt-1 rounded-2xl border border-borde bg-superficie px-3 text-sm">
      {filas.map((f) => (
        <li
          key={f.jugadorId}
          className={`flex items-baseline gap-3 border-t border-borde py-2 first:border-t-0 ${f.jugadorId === yo ? "-mx-3 bg-acento/10 px-3" : ""}`}
        >
          <span className="w-7 shrink-0 text-right font-semibold text-tenue">{f.pos}°</span>
          <span className="min-w-0 flex-1 truncate text-texto">
            {f.nombre}
            {f.puesto != null && <span className="ml-1.5 text-xs text-tenue">#{f.puesto}</span>}
          </span>
          <span className="shrink-0 text-right">
            <span className="titulo text-lg text-texto">{f.marca.rm.toLocaleString("es-AR")}</span>
            <span className="block text-xs text-tenue">
              {f.marca.kg.toLocaleString("es-AR")} kg × {f.marca.reps}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
