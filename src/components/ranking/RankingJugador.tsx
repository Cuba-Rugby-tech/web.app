"use client";

import { useState } from "react";

import { Opcion } from "@/components/lesiones/FormLesion";
import { lineaDe } from "@/lib/ranking";
import { filtrar, nombreCorto, rankingMarcas, type FilaComparable, type FiltroRanking, type PuestoComparable } from "@/lib/rankingTests";

export interface ItemRanking {
  id: string;
  nombre: string;
  mejor: "mas" | "menos";
}

type Grupo = "camada" | "linea" | "puesto";

// Ranking del jugador (gimnasio y tests, autorizados por los admins 12/2026). Misma pantalla para los dos:
// burbujas del ejercicio o test, burbujas Camada / Mi línea / Mi puesto, y arriba su posición, su mejor marca,
// el objetivo (de la división o, con "Mi puesto", el de su puesto) y la mejor marca de su mismo puesto.
// El puesto sale de su ficha. Solo nombre, puesto y valores de sus compañeros.
export function RankingJugador({
  items,
  filas,
  division,
  yo,
  puesto,
  formato,
  objetivo,
  vacio,
  sinMarca,
  nota,
}: {
  items: ItemRanking[]; // ejercicios o tests con al menos una marca
  filas: FilaComparable[];
  division: string; // nombre para mostrar
  yo: string;
  puesto: number | null; // de su ficha
  formato: (id: string, valor: number) => string;
  objetivo: (id: string, dePuesto: boolean) => { valor: number; titulo: string } | null;
  vacio: string;
  sinMarca: string; // "Sin marca" / "Sin resultado"
  nota: string;
}) {
  const mia = filas.find((f) => f.jugadorId === yo);
  const [itemId, setItemId] = useState(() => items.find((x) => mia?.marcas?.[x.id])?.id ?? items[0]?.id ?? "");
  const [grupo, setGrupo] = useState<Grupo>("camada");
  if (!items.length) return <p className="mt-2 text-sm text-suave">{vacio}</p>;

  const item = items.find((x) => x.id === itemId) ?? items[0];
  const linea = lineaDe(puesto);
  const opciones: { id: Grupo; texto: string; titulo: string; filtro: FiltroRanking }[] = [
    { id: "camada", texto: `👥 Camada · ${division}`, titulo: `Camada · ${division}`, filtro: null },
    ...(linea ? [{ id: "linea" as const, texto: `Mi línea · ${linea.texto}`, titulo: `${linea.texto} · ${division}`, filtro: { linea: linea.id } }] : []),
    ...(puesto != null ? [{ id: "puesto" as const, texto: `#${puesto} Mi puesto`, titulo: `Puesto #${puesto} · ${division}`, filtro: { puesto } }] : []),
  ];
  const elegida = opciones.find((o) => o.id === grupo) ?? opciones[0];
  const lista = rankingMarcas(filas, item.id, item.mejor, elegida.filtro);
  const mio = lista.find((x) => x.jugadorId === yo);
  const delPuesto = puesto != null ? rankingMarcas(filas, item.id, item.mejor, { puesto })[0] : undefined;
  const obj = objetivo(item.id, elegida.id === "puesto");
  const miValor = mia?.marcas?.[item.id]?.valor;
  const cumple = obj && miValor !== undefined ? (item.mejor === "menos" ? miValor <= obj.valor : miValor >= obj.valor) : null;
  const faltan = filtrar(filas, elegida.filtro)
    .filter((f) => !f.marcas?.[item.id])
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return (
    <div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((x) => (
          <Opcion key={x.id} activo={item.id === x.id} onClick={() => setItemId(x.id)}>
            {x.nombre}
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
      {puesto == null && <p className="mt-2 text-xs text-tenue">Tu ficha no tiene puesto: no podés compararte por línea ni por puesto.</p>}

      <div className="mt-3 rounded-2xl border border-borde bg-superficie p-3">
        <p className="etiqueta truncate text-xs text-tenue">{elegida.titulo}</p>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
          <Dato titulo="Tu posición">
            {mio ? (
              <>
                <span className="titulo text-2xl text-texto">{mio.pos}°</span>
                <span className="text-sm text-tenue"> de {lista.length}</span>
              </>
            ) : (
              <span className="text-sm text-suave">—</span>
            )}
          </Dato>
          <Dato titulo="Tu mejor">
            {miValor !== undefined ? <span className="titulo text-2xl text-texto">{formato(item.id, miValor)}</span> : <span className="text-sm text-suave">{sinMarca}</span>}
          </Dato>
          <Dato titulo={obj ? obj.titulo : "Objetivo"}>
            {obj ? (
              <span className={`titulo text-2xl ${cumple === null ? "text-texto" : cumple ? "text-green-300" : "text-amber-300"}`}>
                {cumple === null ? "" : cumple ? "✓ " : "⚠ "}
                {formato(item.id, obj.valor)}
              </span>
            ) : (
              <span className="text-sm text-suave">Sin objetivo</span>
            )}
          </Dato>
          <Dato titulo="Mejor del puesto">
            {delPuesto ? (
              <>
                <span className="titulo text-2xl text-texto">{formato(item.id, delPuesto.marca.valor)}</span>
                <span className="block truncate text-xs text-tenue">{delPuesto.jugadorId === yo ? "Vos" : nombreCorto(delPuesto.nombre)}</span>
              </>
            ) : (
              <span className="text-sm text-suave">—</span>
            )}
          </Dato>
        </div>
      </div>

      <Lista filas={lista} yo={yo} formato={(v) => formato(item.id, v)} />
      {faltan.length > 0 && (
        <p className="mt-2 text-xs text-tenue">
          <span className="etiqueta">
            {sinMarca} ({faltan.length}):
          </span>{" "}
          {faltan.map((f, i) => (
            <span key={f.jugadorId} className={f.jugadorId === yo ? "font-semibold text-acento" : ""}>
              {f.nombre}
              {i < faltan.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
      <p className="mt-3 text-xs text-tenue">{nota}</p>
    </div>
  );
}

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="etiqueta truncate text-[10px] text-tenue">{titulo}</p>
      <div>{children}</div>
    </div>
  );
}

function Lista({ filas, yo, formato }: { filas: PuestoComparable[]; yo: string; formato: (v: number) => string }) {
  if (!filas.length) return <p className="mt-3 text-sm text-suave">Nadie tiene marca todavía.</p>;
  return (
    <ol className="mt-3 rounded-2xl border border-borde bg-superficie px-3 text-sm">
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
            <span className="titulo text-lg text-texto">{formato(f.marca.valor)}</span>
            {f.marca.detalle && <span className="block text-xs text-tenue">{f.marca.detalle}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
