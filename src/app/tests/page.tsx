"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import {
  borrarJornada,
  guardarEstandar,
  guardarJornada,
  leerEstandares,
  leerJornadas,
  leerPesos,
  leerRankingTests,
  leerTestsDivision,
  recalcularRankingTests,
  type EstandaresDivision,
  type Jornada,
  type PesoFechado,
  type ResultadosJugador,
} from "@/components/tests/datos";
import { Planilla } from "@/components/tests/Planilla";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { DIVISIONES, nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { fechaLocal } from "@/lib/presentismo";
import {
  colorSemaforo,
  esXPC,
  GRUPOS_SEMAFORO,
  limitesDe,
  NOMBRE_COLOR,
  pesoCercano,
  textoXPC,
  tieneSemaforo,
  valorSemaforo,
  type Color,
} from "@/lib/semaforoTests";
import {
  alDia,
  cargaTests,
  veTests,
  conUnidad,
  cumpleEstandar,
  enGrupoPuesto,
  formatoValor,
  esGrupoLinea,
  estandarDe,
  GRUPOS_PUESTO,
  leerValor,
  mejora,
  MESES_AL_DIA,
  resumenTest,
  TESTS,
  TESTS_VISIBLES,
  type GrupoPuesto,
  type TestId,
} from "@/lib/tests";
import { porDivision, type Jugador } from "@/lib/types";

// Tests físicos: carga el preparador físico (y coordinación / admin); el staff consulta su división.

interface Datos {
  jugadores: Jugador[];
  resultados: Record<string, ResultadosJugador>;
  jornadas: Jornada[];
  estandares: EstandaresDivision;
}

const fechaCorta = (f: string) => f.split("-").reverse().join("/");

const PUNTO: Record<Color, string> = { verde: "bg-green-400", amarillo: "bg-amber-300", rojo: "bg-red-400" };
const TEXTO: Record<Color, string> = { verde: "text-green-300", amarillo: "text-amber-300", rojo: "text-red-300" };

function EditorEstandar({ valor, test, onGuardar }: { valor?: number; test: (typeof TESTS)[number]; onGuardar: (v: number | null) => Promise<void> }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor !== undefined ? formatoValor(test, valor).replace(/\./g, "") : "");
  const [error, setError] = useState(false);
  if (!editando)
    return (
      <button onClick={() => setEditando(true)} className="text-sm text-acento hover:underline">
        {valor !== undefined ? "Cambiar" : "Definir estándar"}
      </button>
    );
  return (
    <span className="flex items-center gap-2">
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={test.ayuda}
        aria-label="Estándar"
        className={`w-24 rounded-lg border bg-superficie px-2 py-1 text-right text-sm text-texto ${error ? "border-red-400" : "border-borde"}`}
      />
      <button
        onClick={async () => {
          const v = leerValor(test, texto);
          if (texto.trim() && v === null) return setError(true);
          await onGuardar(v);
          setEditando(false);
        }}
        className="rounded-lg bg-acento px-2.5 py-1 text-sm text-fondo"
      >
        Guardar
      </button>
      <button onClick={() => setEditando(false)} className="text-sm text-suave">
        Cancelar
      </button>
    </span>
  );
}

export default function TestsPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const carga = cargaTests(perfil);
  const puedeVer = veTests(perfil);
  const misDivisiones = useMemo(
    () => (porDivision(perfil?.rol) ? DIVISIONES.filter((d) => perfil.divisiones?.includes(d.id)) : DIVISIONES),
    [perfil],
  );
  const confirmar = useConfirmar();

  const [division, setDivision] = useState("");
  const [testId, setTestId] = useState<TestId>("bronco");
  const [puesto, setPuesto] = useState<GrupoPuesto | "">("");
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planilla, setPlanilla] = useState<Jornada | "nueva" | null>(null);
  // Peso corporal por jugador (para la fuerza en "X PC"); se lee una vez por división, solo si hace falta
  const [pesos, setPesos] = useState<{ div: string; porJugador: Record<string, PesoFechado[]> } | null>(null);
  const test = TESTS.find((t) => t.id === testId)!;
  const div = division || misDivisiones[0]?.id || "";

  const cargar = useCallback(async () => {
    if (!div) return;
    setDatos(null);
    try {
      const [js, resultados, jornadas, estandares] = await Promise.all([
        getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "==", div))),
        leerTestsDivision(div),
        leerJornadas(div),
        leerEstandares(div),
      ]);
      const jugadores = js.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
        .filter((j) => j.activo !== false);
      // Ranking que ven los jugadores: si a la división le faltan fichas (tests cargados antes de que existiera, o
      // jugadores nuevos), quien carga tests lo arma una vez al entrar. Después se actualiza solo al guardar jornadas.
      if (carga)
        leerRankingTests(div)
          .then((r) => (r.length < jugadores.length ? recalcularRankingTests(div, jugadores) : undefined))
          .catch(() => {});
      setDatos({
        jugadores: jugadores.sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es")),
        resultados,
        jornadas,
        estandares,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div, carga]);

  useEffect(() => {
    if (puedeVer) cargar();
  }, [puedeVer, cargar]);

  const semaforo = tieneSemaforo(div, testId);
  const necesitaPesos = semaforo && esXPC(test) && !!datos && pesos?.div !== div;
  useEffect(() => {
    if (!necesitaPesos || !datos) return;
    let vigente = true;
    leerPesos(datos.jugadores.map((j) => j.id))
      .then((porJugador) => vigente && setPesos({ div, porJugador }))
      .catch(() => vigente && setPesos({ div, porJugador: {} }));
    return () => {
      vigente = false;
    };
  }, [necesitaPesos, datos, div]);

  const hoy = fechaLocal();
  // Filtro por puesto: afecta la tabla y las tarjetas (la planilla de carga tiene sus propias burbujas)
  const jugadores = useMemo(() => (datos?.jugadores ?? []).filter((j) => enGrupoPuesto(j, puesto)), [datos, puesto]);
  const filas = useMemo(
    () =>
      jugadores
        .map((j) => ({ j, r: resumenTest(test, datos?.resultados[j.id]?.[test.id]) }))
        .sort((a, b) => {
          if (!a.r || !b.r) return a.r ? -1 : b.r ? 1 : 0;
          return test.mejor === "menos" ? a.r.ultimo.valor - b.r.ultimo.valor : b.r.ultimo.valor - a.r.ultimo.valor;
        }),
    [jugadores, datos, test],
  );
  // Estándar: el de la división o, con un puesto elegido (por línea), el de ese puesto
  const grupoEst = puesto && esGrupoLinea(puesto) ? puesto : null;
  const estDivision = datos?.estandares.valores[test.id];
  const estGrupo = grupoEst ? datos?.estandares.porPuesto[test.id]?.[grupoEst] : undefined;
  const estandar = grupoEst ? estGrupo : estDivision;
  const nombreGrupo = GRUPOS_PUESTO.find((g) => g.id === grupoEst)?.nombre;
  const estandarJ = (j: Jugador) => estandarDe(test.id, datos?.estandares.valores, datos?.estandares.porPuesto, j.puestoNumero ?? null);
  const conTest = filas.filter((f) => f.r && alDia(f.r.ultimo.fecha, hoy));
  const promedio = conTest.length ? conTest.reduce((s, f) => s + f.r!.ultimo.valor, 0) / conTest.length : null;
  // Semáforo por perfil (parámetros del PF): el peso más cercano a la fecha del test para la fuerza
  const pesoDe = (j: Jugador, fecha: string) => (pesos?.div === div ? pesoCercano(pesos.porJugador[j.id] ?? [], fecha) : null);
  const colorDe = (j: Jugador, u: { fecha: string; valor: number }) => colorSemaforo(test, div, j.puestoNumero ?? null, u.valor, pesoDe(j, u.fecha));
  // Estándar por perfil: donde hay parámetros, cumple = verde (el manual queda para las divisiones sin parámetros)
  const tienePerfil = (j: Jugador) => !!limitesDe(div, j.puestoNumero ?? null, test.id);
  const conEstandar = filas.some((f) => tienePerfil(f.j) || estandarJ(f.j) !== null);
  const debajo = conTest.filter((f) => {
    if (!tienePerfil(f.j)) return cumpleEstandar(test, f.r!.ultimo.valor, estandarJ(f.j)) === false;
    const c = colorDe(f.j, f.r!.ultimo);
    return c !== null && c !== "verde";
  }).length;
  const cuentaColores = { verde: 0, amarillo: 0, rojo: 0, sinDato: 0 };
  if (semaforo)
    for (const f of conTest) {
      const c = colorDe(f.j, f.r!.ultimo);
      if (c) cuentaColores[c]++;
      else cuentaColores.sinDato++;
    }
  const jornadas = (datos?.jornadas ?? []).filter((j) => j.testId === test.id).sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Tests físicos</h1>
            {div && <p className="etiqueta mt-1 text-acento">{nombreDivision(div)} · {test.nombre}</p>}
          </div>
          {carga && datos && (
            <button onClick={() => setPlanilla("nueva")} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              + Cargar jornada
            </button>
          )}
        </div>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puedeVer ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el preparador físico, el staff, los médicos, Capitanía y admins.{" "}
            {perfil?.rol === "jugador" ? (
              <Link href="/tests/mios/" className="underline">Ir a Mis tests</Link>
            ) : (
              <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
            )}
          </p>
        ) : !div ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Todavía no tenés divisiones asignadas.</p>
        ) : (
          <>
            {misDivisiones.length > 1 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {misDivisiones.map((d) => (
                  <Opcion key={d.id} activo={div === d.id} onClick={() => setDivision(d.id)}>
                    {d.nombre}
                  </Opcion>
                ))}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {TESTS_VISIBLES.map((t) => (
                <Opcion key={t.id} activo={testId === t.id} onClick={() => setTestId(t.id)}>
                  {t.nombre}
                </Opcion>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Puesto">
              {[{ id: "" as const, nombre: "Todos" }, ...GRUPOS_PUESTO].map((g) => (
                <button
                  key={g.id || "todos"}
                  type="button"
                  onClick={() => setPuesto(g.id)}
                  aria-pressed={puesto === g.id}
                  className={`rounded-full border px-3 py-1 text-xs ${puesto === g.id ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
                >
                  {g.nombre}
                </button>
              ))}
            </div>

            {error ? (
              <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
            ) : !datos ? (
              <p className="mt-6 text-tenue">Cargando…</p>
            ) : (
              <>
                {/* Resumen */}
                <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-2xl border border-borde bg-superficie p-4">
                    <p className="etiqueta text-tenue">Test al día</p>
                    <p className="titulo mt-1 text-3xl text-texto">
                      {jugadores.length ? Math.round((conTest.length / jugadores.length) * 100) : 0}%
                    </p>
                    <p className="text-xs text-suave">
                      {conTest.length} de {jugadores.length}, últimos {MESES_AL_DIA} meses
                    </p>
                  </div>
                  <div className="rounded-2xl border border-borde bg-superficie p-4">
                    <p className="etiqueta text-tenue">Promedio</p>
                    <p className="titulo mt-1 text-3xl text-texto">{promedio === null ? "—" : conUnidad(test, promedio)}</p>
                    <p className="text-xs text-suave">De los tests al día</p>
                  </div>
                  {semaforo ? (
                    <div className="rounded-2xl border border-borde bg-superficie p-4">
                      <p className="etiqueta text-tenue">Estándar por perfil</p>
                      <ul className="mt-1 space-y-0.5 text-sm text-texto">
                        {GRUPOS_SEMAFORO.map((g) => {
                          const l = limitesDe(div, g.numeros[0], test.id);
                          if (!l) return null;
                          return (
                            <li key={g.id} className="flex justify-between gap-2">
                              <span className="truncate text-suave">{g.nombre}</span>
                              <strong>
                                {test.mejor === "menos" ? "< " : "> "}
                                {esXPC(test) ? textoXPC(l.verde) : conUnidad(test, l.verde)}
                              </strong>
                            </li>
                          );
                        })}
                      </ul>
                      <p className="mt-1 text-xs text-tenue">
                        Límite de Muy bueno (parámetros del PF){esXPC(test) ? "; en kg, según el peso de cada jugador" : ""}.
                      </p>
                    </div>
                  ) : (
                  <div className="rounded-2xl border border-borde bg-superficie p-4">
                    <p className="etiqueta text-tenue">Estándar{nombreGrupo ? ` · ${nombreGrupo}` : ""}</p>
                    <p className="titulo mt-1 text-3xl text-texto">{estandar === undefined ? "—" : conUnidad(test, estandar)}</p>
                    {grupoEst && estandar === undefined && (
                      <p className="text-xs text-suave">Usa el de la división{estDivision !== undefined ? `: ${conUnidad(test, estDivision)}` : ""}</p>
                    )}
                    <div className="text-xs text-suave">
                      {carga ? (
                        <EditorEstandar
                          key={`${div}-${test.id}-${grupoEst}-${estandar}`}
                          valor={estandar}
                          test={test}
                          onGuardar={async (v) => {
                            await guardarEstandar(div, test.id, v, uid, grupoEst ?? undefined);
                            cargar();
                          }}
                        />
                      ) : (
                        "Lo define el preparador físico"
                      )}
                    </div>
                    {!grupoEst && <p className="mt-1 text-xs text-tenue">Por puesto: elegí un puesto (Pilares, Hooker…).</p>}
                  </div>
                  )}
                  <div className="rounded-2xl border border-borde bg-superficie p-4">
                    <p className="etiqueta text-tenue">Debajo del estándar</p>
                    <p className={`titulo mt-1 text-3xl ${debajo ? "text-amber-300" : "text-texto"}`}>{conEstandar ? debajo : "—"}</p>
                    <p className="text-xs text-suave">{test.mejor === "menos" ? "Menor es mejor" : "Mayor es mejor"}</p>
                  </div>
                </div>

                {/* Semáforo por perfil (KPI: cuántos en cada nivel, de los tests al día) */}
                {semaforo && (
                  <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-borde bg-superficie px-4 py-3 text-sm">
                    <span className="etiqueta text-tenue">Semáforo</span>
                    {(["verde", "amarillo", "rojo"] as const).map((c) => (
                      <span key={c} className="flex items-center gap-1.5 text-texto">
                        <span className={`inline-block h-2.5 w-2.5 rounded-full ${PUNTO[c]}`} />
                        {NOMBRE_COLOR[c]}: <strong>{cuentaColores[c]}</strong>
                        {conTest.length > 0 && <span className="text-suave">({Math.round((cuentaColores[c] / conTest.length) * 100)}%)</span>}
                      </span>
                    ))}
                    {cuentaColores.sinDato > 0 && (
                      <span className="text-suave" title={esXPC(test) ? "Sin puesto o sin peso cargado" : "Sin puesto cargado"}>
                        Sin semáforo: {cuentaColores.sinDato}
                      </span>
                    )}
                    {esXPC(test) && necesitaPesos && <span className="text-tenue">Leyendo pesos…</span>}
                    <span className="w-full text-xs text-tenue">
                      Tests al día, según los parámetros del PF por división y puesto{esXPC(test) ? " (veces el peso corporal, con el peso más cercano a la fecha del test)" : ""}.
                    </span>
                  </div>
                )}

                {/* Resultados por jugador */}
                <section className="mt-6 overflow-x-auto rounded-2xl border border-borde bg-superficie p-4">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-tenue">
                        <th className="py-2 font-medium">Jugador</th>
                        <th className="py-2 text-right font-medium">Último</th>
                        <th className="py-2 text-right font-medium">Vs. anterior</th>
                        <th className="hidden py-2 text-right font-medium sm:table-cell">Mejor</th>
                        <th className="py-2 text-right font-medium">Fecha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filas.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-3 text-suave">
                            No hay jugadores {puesto ? "con ese puesto " : ""}en {nombreDivision(div)}.
                          </td>
                        </tr>
                      )}
                      {filas.map(({ j, r }) => {
                        const m = r ? mejora(test, r) : null;
                        const color = r && semaforo ? colorDe(j, r.ultimo) : null;
                        const cumple = r && !tienePerfil(j) ? cumpleEstandar(test, r.ultimo.valor, estandarJ(j)) : null;
                        const xpc = r && color && esXPC(test) ? valorSemaforo(test, r.ultimo.valor, pesoDe(j, r.ultimo.fecha)) : null;
                        const viejo = r && !alDia(r.ultimo.fecha, hoy);
                        return (
                          <tr key={j.id} className="border-t border-borde">
                            <td className="py-2 text-texto">
                              {j.apellido}, {j.nombre}
                            </td>
                            <td
                              className={`py-2 text-right ${color ? TEXTO[color] : cumple === false ? "text-amber-300" : cumple ? "text-green-300" : "text-texto"}`}
                              title={color ? NOMBRE_COLOR[color] : undefined}
                            >
                              {color && <span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full ${PUNTO[color]}`} aria-label={NOMBRE_COLOR[color]} />}
                              {r ? conUnidad(test, r.ultimo.valor) : <span className="text-tenue">—</span>}
                              {xpc !== null && <span className="ml-1 text-xs text-suave">({xpc.toLocaleString("es-AR", { maximumFractionDigits: 2 })} X PC)</span>}
                              {cumple === false && " ⚠"}
                            </td>
                            <td className="py-2 text-right">
                              {m === null || m === 0 ? (
                                <span className="text-tenue">—</span>
                              ) : (
                                <span className={m > 0 ? "text-green-300" : "text-red-300"}>
                                  {m > 0 ? "▲" : "▼"} {formatoValor(test, Math.abs(m))}
                                </span>
                              )}
                            </td>
                            <td className="hidden py-2 text-right text-suave sm:table-cell">{r && r.cantidad > 1 ? conUnidad(test, r.mejor.valor) : "—"}</td>
                            <td className={`py-2 text-right ${viejo ? "text-amber-300" : "text-suave"}`} title={viejo ? `Más de ${MESES_AL_DIA} meses` : undefined}>
                              {r ? fechaCorta(r.ultimo.fecha) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>

                {/* Jornadas */}
                <h2 className="etiqueta mt-8 text-tenue">Jornadas de {test.nombre}</h2>
                {jornadas.length === 0 ? (
                  <p className="mt-2 text-sm text-suave">Todavía no hay jornadas de este test en {nombreDivision(div)}.</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {jornadas.map((jo) => (
                      <li key={jo.id}>
                        <button
                          onClick={() => carga && setPlanilla(jo)}
                          disabled={!carga}
                          className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto enabled:hover:bg-superficie-alta"
                        >
                          {fechaCorta(jo.fecha)} · {Object.keys(jo.resultados ?? {}).length} jugadores
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </main>

      {planilla && datos && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Jornada de tests">
          <button aria-label="Cerrar" onClick={() => setPlanilla(null)} className="absolute inset-0 bg-black/60" />
          <aside className="relative h-full w-full max-w-md overflow-y-auto bg-panel px-6 pt-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="titulo text-2xl text-texto">{test.nombre}</h2>
                <p className="text-sm text-acento">{nombreDivision(div)}</p>
              </div>
              <button onClick={() => setPlanilla(null)} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
                ×
              </button>
            </div>
            <Planilla
              test={test}
              jugadores={datos.jugadores}
              fechaInicial={planilla === "nueva" ? undefined : planilla.fecha}
              fechaFija={planilla !== "nueva"}
              resultados={planilla === "nueva" ? {} : (planilla.resultados ?? {})}
              onCancelar={() => setPlanilla(null)}
              onGuardar={async (fecha, resultados) => {
                // Si ya hay una jornada de ese test en esa fecha, se completa
                const existente = planilla === "nueva" ? (datos.jornadas.find((x) => x.testId === test.id && x.fecha === fecha) ?? null) : planilla;
                const r = existente && planilla === "nueva" ? { ...existente.resultados, ...resultados } : resultados;
                await guardarJornada({ divisionId: div, fecha, testId: test.id, uid, resultados: r, existente });
                // El ranking que ven los jugadores; si falla, la jornada ya quedó guardada (se rearma con el botón)
                await recalcularRankingTests(div, datos.jugadores).catch(() => {});
                setPlanilla(null);
                cargar();
              }}
              onBorrar={
                planilla === "nueva"
                  ? undefined
                  : async () => {
                      const ok = await confirmar({
                        titulo: "Borrar jornada",
                        mensaje: (
                          <p>
                            Se borran los resultados de {test.nombre} del {fechaCorta(planilla.fecha)} ({nombreDivision(div)}), también del historial de cada jugador.
                          </p>
                        ),
                        confirmar: "Borrar",
                        peligro: true,
                      });
                      if (!ok) return;
                      await borrarJornada(planilla, uid);
                      await recalcularRankingTests(div, datos.jugadores).catch(() => {});
                      setPlanilla(null);
                      cargar();
                    }
              }
            />
          </aside>
        </div>
      )}
    </div>
  );
}
