"use client";

import { useEffect, useState } from "react";

import { Opcion } from "@/components/lesiones/FormLesion";
import { leerRankingTests } from "@/components/tests/datos";
import { lineaDe } from "@/lib/ranking";
import { rankingTest, testsConMarcas, type FilaRankingTests, type PuestoRankingTest } from "@/lib/rankingTests";
import { conUnidad, type TestFisico } from "@/lib/tests";

// Ranking de tests del jugador (autorizado por los admins 12/2026): por test, el mejor resultado de la temporada.
// Burbujas para compararse con la camada, su línea o su puesto (mismo número). Solo nombre, puesto y valor.
// El puesto sale de su ficha (no de su fila del ranking, que puede no tener tests).
export function RankingTests({ divisionId, division, yo, puesto }: { divisionId: string; division: string; yo: string; puesto: number | null }) {
  const [filas, setFilas] = useState<FilaRankingTests[] | null>(null);
  const [testId, setTestId] = useState<string>("");
  const [grupo, setGrupo] = useState<"camada" | "linea" | "puesto">("camada");

  useEffect(() => {
    leerRankingTests(divisionId).then(setFilas).catch(() => setFilas([]));
  }, [divisionId]);

  if (filas === null) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;
  const tests = testsConMarcas(filas);
  if (!tests.length) return <p className="mt-2 text-sm text-suave">Todavía no hay resultados cargados esta temporada.</p>;

  const test: TestFisico = tests.find((t) => t.id === testId) ?? tests.find((t) => filas.find((f) => f.jugadorId === yo)?.tests?.[t.id]) ?? tests[0];
  const linea = lineaDe(puesto);
  const opciones = [
    { id: "camada" as const, texto: `👥 Camada · ${division}`, titulo: `Camada · ${division}`, lista: rankingTest(filas, test), todos: filas },
    ...(linea
      ? [{ id: "linea" as const, texto: `Mi línea · ${linea.texto}`, titulo: `${linea.texto} · ${division}`, lista: rankingTest(filas, test, { linea: linea.id }), todos: filas.filter((f) => lineaDe(f.puesto)?.id === linea.id) }]
      : []),
    ...(puesto != null
      ? [{ id: "puesto" as const, texto: `#${puesto} Mi puesto`, titulo: `Puesto #${puesto} · ${division}`, lista: rankingTest(filas, test, { puesto }), todos: filas.filter((f) => f.puesto === puesto) }]
      : []),
  ];
  const elegida = opciones.find((o) => o.id === grupo) ?? opciones[0];
  const mio = elegida.lista.find((x) => x.jugadorId === yo);
  const sinMarca = elegida.todos.filter((f) => !f.tests?.[test.id]).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return (
    <div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {tests.map((t) => (
          <Opcion key={t.id} activo={test.id === t.id} onClick={() => setTestId(t.id)}>
            {t.nombre}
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
        {mio ? (
          <p className="titulo mt-1 text-3xl text-texto">
            {mio.pos}°<span className="text-lg text-tenue"> de {elegida.lista.length}</span>
          </p>
        ) : (
          <p className="mt-1 text-sm text-suave">Sin resultado en este test</p>
        )}
      </div>

      <Lista filas={elegida.lista} yo={yo} test={test} />
      {sinMarca.length > 0 && (
        <p className="mt-2 text-xs text-tenue">
          <span className="etiqueta">Sin resultado ({sinMarca.length}):</span>{" "}
          {sinMarca.map((f, i) => (
            <span key={f.jugadorId} className={f.jugadorId === yo ? "font-semibold text-acento" : ""}>
              {f.nombre}
              {i < sinMarca.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
      <p className="mt-3 text-xs text-tenue">Mejor resultado de la temporada de cada uno.</p>
    </div>
  );
}

function Lista({ filas, yo, test }: { filas: PuestoRankingTest[]; yo: string; test: TestFisico }) {
  if (!filas.length) return <p className="mt-3 text-sm text-suave">Nadie tiene resultado en este test.</p>;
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
          <span className="titulo shrink-0 text-lg text-texto">{conUnidad(test, f.marca.valor)}</span>
        </li>
      ))}
    </ol>
  );
}
