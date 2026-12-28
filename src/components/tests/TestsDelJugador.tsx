"use client";

import { useEffect, useState } from "react";

import { leerEstandares, leerPesos, leerTestsJugador, type EstandaresDivision, type PesoFechado, type ResultadosJugador } from "@/components/tests/datos";
import { nombreDivision } from "@/lib/estructura";
import { colorSemaforo, esXPC, estandarPerfil, nombreGrupoSemaforo, pesoCercano, textoXPC, tieneSemaforo } from "@/lib/semaforoTests";
import { conUnidad, cumpleEstandar, formatoValor, GRUPOS_PUESTO, grupoLinea, mejora, resumenTest, TESTS_VISIBLES, type TestFisico } from "@/lib/tests";

const fechaCorta = (f: string) => f.split("-").reverse().join("/");

// Último y mejor resultado de cada test, con la evolución y los objetivos (estándares) de la división y de su puesto.
// La usan la ficha (staff, preparador físico, coordinación, admin) y "Mis tests" del jugador.
export function TestsDelJugador({ jugadorId, divisionId, puestoNumero }: { jugadorId: string; divisionId: string; puestoNumero: number | null }) {
  const [datos, setDatos] = useState<{ r: ResultadosJugador; e: EstandaresDivision; pesos: PesoFechado[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setDatos(null);
    // Peso (para el estándar de fuerza en veces el peso corporal): solo si la división tiene parámetros
    const pesos = tieneSemaforo(divisionId, "banca")
      ? leerPesos([jugadorId]).then((x) => x[jugadorId] ?? []).catch((): PesoFechado[] => [])
      : Promise.resolve([] as PesoFechado[]);
    Promise.all([leerTestsJugador(jugadorId), leerEstandares(divisionId).catch((): EstandaresDivision => ({ valores: {}, porPuesto: {} })), pesos])
      .then(([r, e, p]) => vigente && setDatos({ r, e, pesos: p }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [jugadorId, divisionId]);

  if (error) return <p className="mt-2 text-sm text-red-400">No se pudieron cargar los tests.</p>;
  if (!datos) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;

  const grupo = grupoLinea(puestoNumero);
  const nombreGrupo = GRUPOS_PUESTO.find((g) => g.id === grupo)?.nombre ?? "";
  const filas = TESTS_VISIBLES.map((t) => ({ t, r: resumenTest(t, datos.r[t.id]) })).filter((x) => x.r);
  if (filas.length === 0) return <p className="mt-2 text-sm text-suave">Todavía no hay tests cargados.</p>;

  return (
    <ul className="mt-2 divide-y divide-borde">
      {filas.map(({ t, r }) => {
        if (!r) return null;
        const m = mejora(t, r);
        // Con parámetros por perfil, el objetivo es el límite de "Muy bueno" de su grupo (cumple = verde)
        const peso = esXPC(t) ? pesoCercano(datos.pesos, r.ultimo.fecha) : null;
        const perfil = estandarPerfil(t, divisionId, puestoNumero, peso);
        const deDivision = datos.e.valores?.[t.id] ?? null;
        const dePuesto = grupo ? (datos.e.porPuesto?.[t.id]?.[grupo] ?? null) : null;
        return (
          <li key={t.id} className="py-2 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-texto">{t.nombre}</span>
              <span className="titulo text-xl text-texto">{conUnidad(t, r.ultimo.valor)}</span>
            </div>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-suave">
              <span>{fechaCorta(r.ultimo.fecha)}</span>
              {m !== null && m !== 0 && (
                <span className={m > 0 ? "text-green-300" : "text-red-300"}>
                  {m > 0 ? "▲ mejoró" : "▼ empeoró"} {formatoValor(t, Math.abs(m))}
                  {t.tiempo ? "" : ` ${t.unidad}`}
                </span>
              )}
              {r.cantidad > 1 && <span>Mejor: {conUnidad(t, r.mejor.valor)}</span>}
            </p>
            {perfil ? (
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <Objetivo
                  titulo={`Obj. ${nombreGrupoSemaforo(perfil.grupo)}`}
                  cumple={colorSemaforo(t, divisionId, puestoNumero, r.ultimo.valor, peso) === "verde"}
                  texto={`${t.mejor === "menos" ? "< " : "> "}${
                    esXPC(t) ? `${textoXPC(perfil.limite)}${perfil.valor !== null ? ` (${conUnidad(t, perfil.valor)})` : ""}` : conUnidad(t, perfil.limite)
                  }`}
                  sinPeso={esXPC(t) && perfil.valor === null}
                />
              </div>
            ) : (deDivision !== null || dePuesto !== null) && (
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <ObjetivoManual titulo={`Obj. ${nombreDivision(divisionId)}`} t={t} valor={r.ultimo.valor} objetivo={deDivision} />
                {grupo && <ObjetivoManual titulo={`Obj. ${nombreGrupo}`} t={t} valor={r.ultimo.valor} objetivo={dePuesto} />}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Objetivo (estándar) manual de la división o del puesto
function ObjetivoManual({ titulo, t, valor, objetivo }: { titulo: string; t: TestFisico; valor: number; objetivo: number | null }) {
  return objetivo === null ? (
    <Objetivo titulo={titulo} texto={null} cumple={false} />
  ) : (
    <Objetivo titulo={titulo} texto={conUnidad(t, objetivo)} cumple={!!cumpleEstandar(t, valor, objetivo)} />
  );
}

// Objetivo con ✓ si lo cumple y ⚠ si no (sin peso: no se puede evaluar la fuerza)
function Objetivo({ titulo, texto, cumple, sinPeso = false }: { titulo: string; texto: string | null; cumple: boolean; sinPeso?: boolean }) {
  return (
    <div className="rounded-lg border border-borde px-2 py-1 text-xs">
      <span className="etiqueta block truncate text-[10px] text-tenue">{titulo}</span>
      {texto === null ? (
        <span className="text-tenue">Sin objetivo</span>
      ) : sinPeso ? (
        <span className="text-suave" title="Falta el peso para calcularlo en kg">
          {texto} · sin peso
        </span>
      ) : (
        <span className={`font-semibold ${cumple ? "text-green-300" : "text-amber-300"}`}>
          {cumple ? "✓" : "⚠"} {texto}
        </span>
      )}
    </div>
  );
}
