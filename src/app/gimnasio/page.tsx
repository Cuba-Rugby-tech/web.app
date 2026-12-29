"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  borrarEjercicio,
  borrarRutina,
  crearEjercicio,
  guardarDetalle,
  guardarRutina,
  leerDetalles,
  leerEjercicios,
  leerRutinas,
  leerRanking,
  leerSesiones,
  recalcularRanking,
  leerObjetivos,
  guardarObjetivo,
} from "@/components/gimnasio/datos";
import { FormRutina } from "@/components/gimnasio/FormRutina";
import { LineasRutina } from "@/components/gimnasio/LineasRutina";
import { RankingGimnasio } from "@/components/gimnasio/RankingGimnasio";
import { NombreEjercicio } from "@/components/gimnasio/VideoEjercicio";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import {
  leerTestsDivision,
  type ResultadosJugador,
} from "@/components/tests/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { DIVISIONES, nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  busquedaYoutube,
  faltanVideo,
  cargaGimnasio,
  catalogo,
  GRUPOS,
  GRUPOS_RUTINA,
  kgDesdePct,
  semanaDelPlan,
  idEjercicio,
  textoProgresion,
  resumenSesion,
  MAX_NOTA,
  validarDetalle,
  validarEjercicio,
  type DetalleEjercicio,
  type Ejercicio,
  type Grupo,
  type Rutina,
  type SesionGimnasio,
  type TestRM,
} from "@/lib/gimnasio";
import { fechaLocal } from "@/lib/presentismo";
import type { FilaRanking } from "@/lib/ranking";
import { DIAS } from "@/lib/horarios";
import { resumenTest, testPorId, veTests } from "@/lib/tests";
import { porDivision, type Jugador } from "@/lib/types";

// Gimnasio · PR A: ejercicios y rutinas por división. PR B: sesiones (registro por jugador en /gimnasio/sesion/). Las arma el preparador físico (y coordinación / admin);
// el staff de la división las consulta. Los jugadores no ven nada. Regla de oro: no se envía nada.

interface Datos {
  rutinas: Rutina[];
  jugadores: Jugador[];
  tests: Record<string, ResultadosJugador>;
  sesiones: SesionGimnasio[];
  objetivo: number;
  ranking: FilaRanking[];
}

export default function GimnasioPage() {
  const sesion = useAuth();
  const perfil =
    sesion.estado === "conSesion" && sesion.perfil !== "cargando"
      ? sesion.perfil
      : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const carga = cargaGimnasio(perfil);
  const ve = veTests(perfil);
  const misDivisiones = useMemo(
    () =>
      porDivision(perfil?.rol)
        ? DIVISIONES.filter((d) => perfil.divisiones?.includes(d.id))
        : DIVISIONES,
    [perfil],
  );
  const confirmar = useConfirmar();

  const [division, setDivision] = useState("");
  const [propios, setPropios] = useState<Ejercicio[]>([]);
  const [detalles, setDetalles] = useState<Record<string, DetalleEjercicio>>({});
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<Rutina | "nueva" | null>(null);
  const [verEjercicios, setVerEjercicios] = useState(false);
  const [jugador, setJugador] = useState(""); // calcular kg para este jugador
  const [registrando, setRegistrando] = useState(false);
  const div = division || misDivisiones[0]?.id || "";
  const ejercicios = useMemo(() => catalogo(propios, detalles), [propios, detalles]);
  const ejercicio = (id: string) => ejercicios.find((e) => e.id === id);

  const cargarEjercicios = useCallback(
    () =>
      Promise.all([leerEjercicios(), leerDetalles()]).then(([p, d]) => {
        setPropios(p);
        setDetalles(d);
      }),
    [],
  );

  const cargar = useCallback(async () => {
    if (!div) return;
    setDatos(null);
    setError(null);
    try {
      const [rutinas, js, tests, sesiones, objetivos, ranking] = await Promise.all([
        leerRutinas(div),
        getDocs(
          query(
            collection(getDb(), "jugadores"),
            where("divisionActual", "==", div),
          ),
        ),
        leerTestsDivision(div).catch(() => ({})),
        leerSesiones(div),
        leerObjetivos([div]),
        leerRanking(div).catch(() => []),
      ]);
      const jugadores = js.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
        .filter((j) => j.activo !== false)
        .sort((a, b) =>
          `${a.apellido} ${a.nombre}`.localeCompare(
            `${b.apellido} ${b.nombre}`,
            "es",
          ),
        );
      setDatos({
        rutinas,
        jugadores,
        tests,
        sesiones,
        objetivo: objetivos[div],
        ranking,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div]);

  // ?division=X (al volver de una sesión)
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("division");
    if (d) setDivision(d);
  }, []);

  useEffect(() => {
    if (ve) cargarEjercicios().catch((e) => setError((e as Error).message));
  }, [ve, cargarEjercicios]);
  useEffect(() => {
    if (ve) cargar();
  }, [ve, cargar]);

  // 1RM del jugador elegido para el test del ejercicio
  function rm(test: TestRM | null | undefined): number | null {
    if (!jugador || !test || !datos) return null;
    const t = testPorId(test);
    return t
      ? (resumenTest(t, datos.tests[jugador]?.[test])?.ultimo.valor ?? null)
      : null;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Gimnasio</h1>
            {div && (
              <p className="etiqueta mt-1 text-acento">
                {nombreDivision(div)} · Temporada {TEMPORADA_ACTUAL}
              </p>
            )}
          </div>
          {carga && datos && (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setVerEjercicios(true)}
                className="rounded-xl border border-borde px-4 py-2.5 text-sm text-suave hover:bg-superficie-alta"
              >
                Ejercicios
              </button>
              {datos.rutinas.length > 0 && (
                <button
                  onClick={() => setRegistrando(true)}
                  className="rounded-xl border border-acento px-4 py-2.5 text-sm text-acento hover:bg-acento/10"
                >
                  Registrar sesión
                </button>
              )}
              <button
                onClick={() => setAbierta("nueva")}
                className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90"
              >
                + Nueva rutina
              </button>
            </div>
          )}
        </div>

        {sesion.estado === "cargando" ||
        (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !ve ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el preparador físico, el staff, los médicos, Capitanía y
            admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : !div ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Todavía no tenés divisiones asignadas.
          </p>
        ) : (
          <>
            {misDivisiones.length > 1 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {misDivisiones.map((d) => (
                  <Opcion
                    key={d.id}
                    activo={div === d.id}
                    onClick={() => {
                      setDivision(d.id);
                      setJugador("");
                    }}
                  >
                    {d.nombre}
                  </Opcion>
                ))}
              </div>
            )}

            {datos && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-suave">
                Objetivo: sesiones por semana
                {carga ? (
                  [1, 2, 3, 4, 5].map((n) => (
                    <Opcion
                      key={n}
                      activo={datos.objetivo === n}
                      onClick={async () => {
                        try {
                          await guardarObjetivo(div, n, uid);
                          setDatos({ ...datos, objetivo: n });
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      {n}
                    </Opcion>
                  ))
                ) : (
                  <b className="text-texto">{datos.objetivo}</b>
                )}
              </div>
            )}

            {error ? (
              <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">
                No se pudo cargar ({error}).
              </p>
            ) : !datos ? (
              <p className="mt-6 text-tenue">Cargando…</p>
            ) : datos.rutinas.length === 0 ? (
              <p className="mt-6 text-sm text-suave">
                Todavía no hay rutinas para {nombreDivision(div)}.
                {carga && " Armá la primera con “+ Nueva rutina”."}
              </p>
            ) : (
              <>
                <label className="mt-6 flex flex-wrap items-center gap-2 text-sm text-suave">
                  Calcular los kg para
                  <select
                    value={jugador}
                    onChange={(e) => setJugador(e.target.value)}
                    aria-label="Calcular los kg para"
                    className="rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto [color-scheme:dark]"
                  >
                    <option value="">— elegí un jugador —</option>
                    {datos.jugadores.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.apellido}, {j.nombre}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {datos.rutinas.map((r) => (
                    <section
                      key={r.id}
                      className="rounded-2xl border border-borde bg-superficie p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="titulo truncate text-xl text-texto">
                            {r.nombre}
                          </h2>
                          <p className="text-xs text-suave">
                            {GRUPOS_RUTINA.find((g) => g.id === r.grupo)?.texto}
                            {r.dias.length > 0 &&
                              ` · ${r.dias.map((d) => DIAS[d - 1].slice(0, 3)).join(", ")}`}
                          </p>
                          <TextoPlan rutina={r} />
                        </div>
                        {carga && (
                          <span className="flex shrink-0 gap-3">
                            <button
                              onClick={() =>
                                setAbierta({ ...r, id: "", nombre: `${r.nombre} (copia)`.slice(0, 40) })
                              }
                              className="text-sm text-acento hover:underline"
                            >
                              Duplicar
                            </button>
                            <button
                              onClick={() => setAbierta(r)}
                              className="text-sm text-acento hover:underline"
                            >
                              Editar
                            </button>
                          </span>
                        )}
                      </div>
                      <LineasRutina
                        lineas={r.ejercicios}
                        ejercicios={ejercicios}
                        debajo={(l) => {
                          const prog = textoProgresion(l);
                          return prog && <span className="block text-xs text-tenue">{prog}</span>;
                        }}
                        extra={(l) => {
                          const base = l.pct != null && jugador ? rm(ejercicio(l.ejercicioId)?.test) : null;
                          return (
                            <>
                              {l.pct != null && jugador && (
                                <span className={`block text-xs ${base ? "text-acento" : "text-tenue"}`}>
                                  {base
                                    ? `→ ${kgDesdePct(l.pct, base).toLocaleString("es-AR")} kg`
                                    : "sin 1RM cargado"}
                                </span>
                              )}
                            </>
                          );
                        }}
                      />
                    </section>
                  ))}
                </div>
              </>
            )}

            {datos && (
              <section className="mt-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="etiqueta text-tenue">Ranking de la temporada</h2>
                  {carga && (
                    <button
                      onClick={async () => {
                        try {
                          await recalcularRanking(div, datos.jugadores);
                          await cargar();
                        } catch (e) {
                          setError(`No se pudo recalcular el ranking: ${(e as Error).message}`);
                        }
                      }}
                      className="text-sm text-acento hover:underline"
                    >
                      Recalcular ranking
                    </button>
                  )}
                </div>
                <RankingGimnasio filas={datos.ranking} ejercicios={ejercicios} division={nombreDivision(div)} />
                <p className="mt-1 text-xs text-tenue">
                  Lo ven también los jugadores de la división (solo nombre, puesto y valores).
                </p>
              </section>
            )}

            {datos && (
              <>
                <h2 className="etiqueta mt-8 text-tenue">Sesiones</h2>
                {datos.sesiones.length === 0 ? (
                  <p className="mt-2 text-sm text-suave">
                    Todavía no hay sesiones registradas.
                  </p>
                ) : (
                  <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-4">
                    {datos.sesiones.map((s) => {
                      const r = resumenSesion(s);
                      return (
                        <li
                          key={s.id}
                          className="border-t border-borde first:border-t-0"
                        >
                          <Link
                            href={`/gimnasio/sesion/?division=${s.divisionId}&fecha=${s.fecha}&rutina=${s.rutinaId}`}
                            className="flex items-center justify-between gap-3 py-2.5 text-sm hover:opacity-80"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-texto">
                                {s.rutinaNombre}
                              </span>
                              <span className="block text-xs text-tenue">
                                {s.fecha.split("-").reverse().join("/")}
                                {s.duracion ? ` · ${s.duracion}'` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 text-right text-xs text-suave">
                              {r.jugadores} jugadores
                              {r.rpe !== null && (
                                <span className="block">
                                  RPE{" "}
                                  {r.rpe.toLocaleString("es-AR", {
                                    maximumFractionDigits: 1,
                                  })}
                                </span>
                              )}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </main>

      {registrando && datos && (
        <NuevaSesion
          division={div}
          rutinas={datos.rutinas}
          onCerrar={() => setRegistrando(false)}
        />
      )}

      {abierta && (
        <div
          className="fixed inset-0 z-40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Rutina"
        >
          <button
            aria-label="Cerrar"
            onClick={() => setAbierta(null)}
            className="absolute inset-0 bg-black/60"
          />
          <aside className="relative h-full w-full max-w-2xl overflow-y-auto bg-panel px-6 pt-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="titulo text-2xl text-texto">
                  {abierta === "nueva" ? "Nueva rutina" : abierta.nombre}
                </h2>
                <p className="text-sm text-acento">{nombreDivision(div)}</p>
              </div>
              <button
                onClick={() => setAbierta(null)}
                className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>
            <FormRutina
              key={abierta === "nueva" ? "nueva" : abierta.id || "copia"}
              rutina={abierta === "nueva" ? null : abierta}
              ejercicios={ejercicios}
              onCrearEjercicio={async (nombre, grupo) => {
                await crearEjercicio(nombre, grupo, null, uid);
                await cargarEjercicios();
                return idEjercicio(nombre);
              }}
              onCancelar={() => setAbierta(null)}
              onGuardar={async (d) => {
                await guardarRutina(
                  abierta === "nueva" ? null : abierta.id || null,
                  div,
                  d,
                  uid,
                );
                setAbierta(null);
                cargar();
              }}
              onBorrar={
                abierta === "nueva" || !abierta.id
                  ? undefined
                  : async () => {
                      const ok = await confirmar({
                        titulo: "Borrar rutina",
                        mensaje: <p>Se borra la rutina “{abierta.nombre}”.</p>,
                        confirmar: "Borrar",
                        peligro: true,
                      });
                      if (!ok) return;
                      await borrarRutina(abierta.id);
                      setAbierta(null);
                      cargar();
                    }
              }
            />
          </aside>
        </div>
      )}

      {verEjercicios && (
        <Ejercicios
          ejercicios={ejercicios}
          divisiones={misDivisiones.map((d) => d.id)}
          onCerrar={() => setVerEjercicios(false)}
          onDetalle={async (id, d) => {
            await guardarDetalle(id, d, uid);
            await cargarEjercicios();
          }}
          onCrear={async (nombre, grupo, test) => {
            await crearEjercicio(nombre, grupo, test, uid);
            await cargarEjercicios();
          }}
          onBorrar={async (e) => {
            const ok = await confirmar({
              titulo: "Borrar ejercicio",
              mensaje: (
                <p>
                  Se borra “{e.nombre}”. Las rutinas que lo usan lo van a
                  mostrar como “Ejercicio borrado”.
                </p>
              ),
              confirmar: "Borrar",
              peligro: true,
            });
            if (!ok) return;
            await borrarEjercicio(e.id);
            await cargarEjercicios();
          }}
        />
      )}
    </div>
  );
}

function Ejercicios({
  ejercicios,
  divisiones,
  onCerrar,
  onDetalle,
  onCrear,
  onBorrar,
}: {
  ejercicios: Ejercicio[];
  divisiones: string[];
  onCerrar: () => void;
  onDetalle: (id: string, d: DetalleEjercicio) => Promise<void>;
  onCrear: (nombre: string, grupo: Grupo, test: TestRM | null) => Promise<void>;
  onBorrar: (e: Ejercicio) => Promise<void>;
}) {
  const [nombre, setNombre] = useState("");
  const [grupo, setGrupo] = useState<Grupo>("piernas");
  const [test, setTest] = useState<TestRM | "">("");
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null); // ejercicio con video / nota abiertos
  const [soloFaltan, setSoloFaltan] = useState(false);
  const [rutinas, setRutinas] = useState<Rutina[] | null>(null); // de todas sus divisiones, para priorizar los que faltan

  // Se leen recién al tocar "Faltan"
  async function verFaltan() {
    setSoloFaltan(true);
    if (rutinas) return;
    try {
      setRutinas((await Promise.all(divisiones.map((d) => leerRutinas(d)))).flat());
    } catch (x) {
      setError(`No se pudieron leer las rutinas: ${(x as Error).message}`);
    }
  }

  const conVideo = ejercicios.filter((e) => e.video).length;
  const faltan = faltanVideo(ejercicios, rutinas ?? []);
  const secciones = !soloFaltan
    ? GRUPOS.map((g) => ({ id: g.id as string, texto: g.texto, es: ejercicios.filter((e) => e.grupo === g.id) }))
    : rutinas
      ? [
          { id: "rutinas", texto: `En rutinas de división (${faltan.enRutinas.length})`, es: faltan.enRutinas },
          { id: "resto", texto: `El resto (${faltan.resto.length})`, es: faltan.resto },
        ]
      : [{ id: "faltan", texto: "Sin video", es: faltan.resto }];

  async function crear() {
    const e = validarEjercicio(nombre, ejercicios);
    if (e) return setError(e);
    setError(null);
    try {
      await onCrear(nombre, grupo, test || null);
      setNombre("");
      setTest("");
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
    }
  }

  const campo =
    "rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto [color-scheme:dark]";
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Ejercicios"
    >
      <button
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/60"
      />
      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl border border-borde bg-panel p-4 sm:rounded-2xl">
        <div className="flex items-start justify-between">
          <h2 className="titulo text-2xl text-texto">Ejercicios</h2>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-lg px-2 text-2xl text-suave hover:bg-superficie-alta"
          >
            ×
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nuevo ejercicio"
            maxLength={40}
            aria-label="Nombre del ejercicio"
            className={`min-w-0 flex-1 ${campo}`}
          />
          <select
            value={grupo}
            onChange={(e) => setGrupo(e.target.value as Grupo)}
            aria-label="Grupo"
            className={campo}
          >
            {GRUPOS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.texto}
              </option>
            ))}
          </select>
          <select
            value={test}
            onChange={(e) => setTest(e.target.value as TestRM | "")}
            aria-label="1RM para el %"
            className={campo}
            title="Si la carga en % se calcula con el 1RM de un test"
          >
            <option value="">Sin % del 1RM</option>
            <option value="sentadilla">% del 1RM de Sentadilla</option>
            <option value="banca">% del 1RM de Press de banca</option>
          </select>
          <button
            onClick={crear}
            className="rounded-lg bg-acento px-3 py-1.5 text-sm text-fondo"
          >
            Agregar
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Opcion activo={!soloFaltan} onClick={() => setSoloFaltan(false)}>
            Todos
          </Opcion>
          <Opcion activo={soloFaltan} onClick={verFaltan}>
            Faltan ({ejercicios.length - conVideo})
          </Opcion>
          <span className="ml-auto text-xs text-tenue">
            Con video: {conVideo} de {ejercicios.length}
          </span>
        </div>
        <ul className="mt-3 overflow-y-auto">
          {soloFaltan && conVideo === ejercicios.length && (
            <li className="text-sm text-suave">Todos los ejercicios tienen video.</li>
          )}
          {secciones.map(({ es, ...g }) => {
            if (!es.length) return null;
            return (
              <li key={g.id} className="mt-2">
                <p className="etiqueta text-xs text-tenue">{g.texto}</p>
                <ul>
                  {es.map((e) => (
                    <li
                      key={e.id}
                      className="border-t border-borde py-1.5 text-sm first:border-t-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 text-texto">
                          <NombreEjercicio ejercicio={e} />
                          {e.test && (
                            <span className="ml-2 text-xs text-tenue">% 1RM</span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => setEditando(editando === e.id ? null : e.id)}
                            className="px-1 text-xs text-acento hover:underline"
                          >
                            {e.video || e.nota ? "Editar video" : "+ Video"}
                          </button>
                          {!e.base && (
                            <button
                              onClick={() => onBorrar(e)}
                              aria-label={`Borrar ${e.nombre}`}
                              className="px-1 text-tenue hover:text-red-300"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      </div>
                      {editando === e.id && (
                        <FormDetalle
                          ejercicio={e}
                          onCancelar={() => setEditando(null)}
                          onGuardar={async (d) => {
                            await onDetalle(e.id, d);
                            setEditando(null);
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// Video (YouTube o Drive) y nota técnica de un ejercicio. Vacíos, se borran.
function FormDetalle({
  ejercicio: e,
  onCancelar,
  onGuardar,
}: {
  ejercicio: Ejercicio;
  onCancelar: () => void;
  onGuardar: (d: DetalleEjercicio) => Promise<void>;
}) {
  const [video, setVideo] = useState(e.video ?? "");
  const [nota, setNota] = useState(e.nota ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const d = { video: video.trim() || null, nota: nota.trim() || null };
    const x = validarDetalle(d);
    if (x) return setError(x);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(d);
    } catch (y) {
      setError(`No se pudo guardar: ${(y as Error).message}`);
      setGuardando(false);
    }
  }

  const campo =
    "mt-1 block w-full rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto";
  return (
    <div className="mt-2 rounded-xl bg-superficie-alta p-3">
      <label className="block text-xs text-suave">
        Video (link de YouTube o Google Drive)
        <input
          value={video}
          onChange={(x) => setVideo(x.target.value)}
          placeholder="https://youtu.be/…"
          maxLength={300}
          inputMode="url"
          className={campo}
        />
      </label>
      <a
        href={busquedaYoutube(e.nombre)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-block text-xs text-acento hover:underline"
      >
        Buscar en YouTube ↗
      </a>
      <p className="mt-1 text-xs text-tenue">Miralo entero antes de guardarlo: lo ven todos los jugadores.</p>
      <label className="mt-2 block text-xs text-suave">
        Nota técnica (la ve el jugador)
        <textarea
          value={nota}
          onChange={(x) => setNota(x.target.value)}
          maxLength={MAX_NOTA}
          rows={2}
          placeholder="Ej.: espalda neutra, bajar en 3 segundos"
          className={campo}
        />
      </label>
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
      <div className="mt-2 flex gap-3">
        <button
          onClick={guardar}
          disabled={guardando}
          className="rounded-lg bg-acento px-3 py-1.5 text-sm text-fondo disabled:opacity-40"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button onClick={onCancelar} className="text-sm text-suave hover:underline">
          Cancelar
        </button>
      </div>
    </div>
  );
}

// Elegir fecha y rutina para registrar (o retomar) una sesión
function NuevaSesion({
  division,
  rutinas,
  onCerrar,
}: {
  division: string;
  rutinas: Rutina[];
  onCerrar: () => void;
}) {
  const hoy = fechaLocal();
  const [fecha, setFecha] = useState(hoy);
  const [rutina, setRutina] = useState(rutinas[0]?.id ?? "");
  const campo =
    "mt-1 block w-full rounded-lg border border-borde bg-superficie px-2 py-2 text-sm text-texto [color-scheme:dark]";
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Registrar sesión"
    >
      <button
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/60"
      />
      <div className="relative w-full max-w-md rounded-t-2xl border border-borde bg-panel p-4 sm:rounded-2xl">
        <h2 className="titulo text-2xl text-texto">Registrar sesión</h2>
        <label className="mt-3 block text-sm text-suave">
          Fecha
          <input
            type="date"
            value={fecha}
            max={hoy}
            onChange={(e) => setFecha(e.target.value)}
            className={campo}
          />
        </label>
        <label className="mt-3 block text-sm text-suave">
          Rutina
          <select
            value={rutina}
            onChange={(e) => setRutina(e.target.value)}
            className={campo}
          >
            {rutinas.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-xs text-tenue">
          Si ya hay una sesión de esa rutina en esa fecha, se abre para seguir
          cargando.
        </p>
        <div className="mt-4 flex gap-3">
          {fecha && fecha <= hoy && rutina ? (
            <Link
              href={`/gimnasio/sesion/?division=${division}&fecha=${fecha}&rutina=${rutina}`}
              className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90"
            >
              Abrir
            </Link>
          ) : (
            <span className="text-sm text-red-300">
              Elegí una fecha de hoy o anterior.
            </span>
          )}
          <button
            onClick={onCerrar}
            className="rounded-xl px-4 py-2.5 text-suave hover:bg-superficie-alta"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

// "Plan de 4 semanas desde el 1/3 · semana 2" (rutinas con plan)
function TextoPlan({ rutina }: { rutina: Rutina }) {
  const s = semanaDelPlan(rutina, fechaLocal());
  if (!s || !rutina.inicio) return null;
  const desde = rutina.inicio.split("-").reverse().slice(0, 2).join("/");
  return (
    <p className="text-xs text-acento">
      Plan de {s.total} semanas desde el {desde} ·{" "}
      {s.estado === "antes" ? "todavía no empezó" : s.estado === "terminado" ? "terminado" : `semana ${s.n}`}
    </p>
  );
}
