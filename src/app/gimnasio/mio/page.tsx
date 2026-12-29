"use client";

import { doc, getDoc } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  borrarAviso,
  guardarAviso,
  leerDetalles,
  leerEjercicios,
  leerIndividuales,
  leerMisAvisos,
  leerObjetivos,
  leerRanking,
  leerRutinas,
} from "@/components/gimnasio/datos";
import { borrarBorrador, Entrenar, leerBorrador } from "@/components/gimnasio/Entrenar";
import { LineasRutina } from "@/components/gimnasio/LineasRutina";
import { RankingGimnasioJugador } from "@/components/gimnasio/RankingGimnasioJugador";
import { VideotecaGimnasio } from "@/components/gimnasio/VideotecaGimnasio";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerTestsJugador, type ResultadosJugador } from "@/components/tests/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { tipoPuesto } from "@/lib/equipos";
import { getDb } from "@/lib/firebase/client";
import {
  catalogo,
  DIAS_AVISO,
  DURACIONES_GIMNASIO,
  lunesDe,
  planificado,
  RPES,
  rutinasPara,
  sumarDias,
  validarAviso,
  vigente,
  WELLNESS,
  type ClaveWellness,
  type AvisoGimnasio,
  type Ejercicio,
  type Rutina,
  adherencia,
  lineasDeAviso,
  rutinaDeSemana,
  semanaDelPlan,
  maximosDelJugador,
  SEMANAS_ADHERENCIA,
  tonelaje,
  type EjercicioHecho,
  type TestRM,
} from "@/lib/gimnasio";
import { DIAS } from "@/lib/horarios";
import { fechaLocal } from "@/lib/presentismo";
import { resumenTest, testPorId } from "@/lib/tests";
import type { FilaRanking } from "@/lib/ranking";
import { nombreDivision } from "@/lib/estructura";
import type { Jugador } from "@/lib/types";

// Gimnasio del jugador (ampliación autorizada por los admins, 12/2026): ve las rutinas de su división
// y las rutinas individuales que le asignaron (vigentes),
// y avisa cuando hizo una (rápido, o serie por serie con "Empezar"). El aviso cuenta directo para el objetivo
// semanal. En la solapa Ejercicios ve todo el catálogo con el video y la nota del PF. Regla de oro: no se envía nada.

interface Datos {
  jugador: Jugador;
  rutinas: Rutina[]; // primero las individuales vigentes, después las de su división
  individuales: Record<string, string | null>; // id → vence (AAAA-MM-DD) o null
  ejercicios: Ejercicio[];
  tests: ResultadosJugador;
  objetivo: number;
  avisos: AvisoGimnasio[];
  ranking: FilaRanking[];
}

interface Hecho {
  rutinaId: string;
  ejercicios: EjercicioHecho[] | null;
  minutos: number;
  fecha: string;
}

const cuantas = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const fechaCorta = (f: string) => f.split("-").reverse().slice(0, 2).join("/");

export default function MiGimnasioPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null); // rutina con el formulario abierto
  const [entrenando, setEntrenando] = useState<string | null>(null); // rutina en pantalla de entrenamiento
  // Lo que se entrenó, para el aviso: series tildadas y minutos
  // Lo que se entrenó con Empezar (ya guardado si tiene series), para sumar RPE y wellness al cerrar
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [verVideoteca, setVerVideoteca] = useState(false); // solapa Ejercicios
  const confirmar = useConfirmar();
  const hoy = fechaLocal();

  const cargar = useCallback(async () => {
    if (!jugadorId) return;
    try {
      const s = await getDoc(doc(getDb(), "jugadores", jugadorId));
      if (!s.exists()) throw new Error("No encontramos tu ficha.");
      const jugador = { id: s.id, ...(s.data() as Omit<Jugador, "id">) };
      const div = jugador.divisionActual;
      const [individuales, rutinas, propios, detalles, tests, obj, avisos, ranking] = await Promise.all([
        leerIndividuales(jugadorId),
        leerRutinas(div),
        leerEjercicios(),
        leerDetalles(),
        leerTestsJugador(jugadorId).catch(() => ({})),
        leerObjetivos([div]),
        leerMisAvisos(jugadorId),
        leerRanking(div).catch(() => []),
      ]);
      setDatos({
        jugador,
        // Con plan en semanas, lo de la semana en curso
        rutinas: [
          ...individuales.filter((r) => vigente(r, fechaLocal())),
          ...rutinasPara(rutinas, tipoPuesto(jugador)).map((r) => rutinaDeSemana(r, fechaLocal())),
        ],
        individuales: Object.fromEntries(individuales.map((r) => [r.id, r.hasta])),
        ejercicios: catalogo(propios, detalles),
        tests,
        objetivo: obj[div],
        avisos,
        ranking,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [jugadorId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Desde la agenda del Inicio (?rutina=<id>): baja a esa rutina y la resalta un momento
  const [resaltada, setResaltada] = useState<string | null>(null);
  useEffect(() => {
    if (!datos) return;
    const id = new URLSearchParams(window.location.search).get("rutina");
    if (!id || !datos.rutinas.some((r) => r.id === id)) return;
    window.history.replaceState(null, "", window.location.pathname);
    document.getElementById(`rutina-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setResaltada(id);
    setTimeout(() => setResaltada(null), 2500);
  }, [datos]);

  const estaSemana = datos?.avisos.filter((a) => lunesDe(a.fecha) === lunesDe(hoy)) ?? [];
  const adh = datos ? adherencia(datos.avisos.map((a) => a.fecha), datos.objetivo, hoy) : null;
  const recientes = datos?.avisos.filter((a) => a.fecha >= sumarDias(hoy, -14)) ?? [];
  const maximos = datos ? maximosDelJugador(datos.avisos) : [];
  const rm = (t: TestRM) => {
    const test = testPorId(t);
    return test && datos ? (resumenTest(test, datos.tests[t])?.ultimo.valor ?? null) : null;
  };
  const enPantalla = datos?.rutinas.find((r) => r.id === entrenando);

  async function quitar(a: AvisoGimnasio) {
    const ok = await confirmar({
      titulo: "Borrar aviso",
      mensaje: `Se borra el aviso de ${a.rutinaNombre} del ${fechaCorta(a.fecha)}.`,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    try {
      await borrarAviso(a.id);
      await cargar();
    } catch (e) {
      setError(`No se pudo borrar: ${(e as Error).message}`);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Mi gimnasio</h1>
        {perfil && !jugadorId ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es para jugadores.</p>
        ) : error ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">{error}</p>
        ) : !datos ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <Opcion activo={!verVideoteca} onClick={() => setVerVideoteca(false)}>
                Mis rutinas
              </Opcion>
              <Opcion activo={verVideoteca} onClick={() => setVerVideoteca(true)}>
                Ejercicios
              </Opcion>
            </div>
            {verVideoteca && <VideotecaGimnasio ejercicios={datos.ejercicios} />}
            {/* Oculto y no desmontado: no se pierde un aviso a medio completar */}
            <div hidden={verVideoteca}>
            <section className="mt-4 rounded-2xl border border-borde bg-superficie p-5">
              <h2 className="etiqueta text-tenue">Esta semana</h2>
              <p className="titulo mt-2 text-4xl text-texto">
                {estaSemana.length}
                <span className="text-2xl text-tenue">/{datos.objetivo}</span>
              </p>
              <p className="mt-1 text-sm text-suave">
                Sesiones que avisaste · el objetivo de tu división es {datos.objetivo} por semana.
              </p>
              {adh?.pct != null && (
                <p className="mt-3 border-t border-borde pt-3 text-sm text-suave">
                  Adherencia: <span className="titulo text-2xl text-texto">{adh.pct}%</span>{" "}
                  <span className="text-xs text-tenue">
                    {adh.hechas} de {adh.esperadas} sesiones en las últimas {SEMANAS_ADHERENCIA} semanas
                  </span>
                </p>
              )}
            </section>

            <h2 className="etiqueta mt-8 text-tenue">Tus rutinas</h2>
            {datos.rutinas.length === 0 ? (
              <p className="mt-2 text-sm text-suave">Todavía no tenés rutinas cargadas.</p>
            ) : (
              <div className="mt-2 space-y-3">
                {datos.rutinas.map((r) => {
                  const plan = planificado(r, datos.ejercicios, rm);
                  return (
                    <section
                      key={r.id}
                      id={`rutina-${r.id}`}
                      className={`scroll-mt-20 rounded-2xl border bg-superficie p-4 transition-colors ${resaltada === r.id ? "border-acento ring-2 ring-acento" : "border-borde"}`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-semibold text-texto">
                          {r.nombre}
                          {r.id in datos.individuales && (
                            <span className="etiqueta mt-1 block w-fit rounded-md bg-acento/15 px-1.5 py-0.5 text-xs text-acento">
                              Tu plan individual
                              {datos.individuales[r.id] ? ` · hasta el ${fechaCorta(datos.individuales[r.id]!)}` : ""}
                            </span>
                          )}
                          {(() => {
                            const s = semanaDelPlan(r, hoy);
                            return s ? (
                              <span className="etiqueta mt-1 block w-fit rounded-md bg-acento/15 px-1.5 py-0.5 text-xs text-acento">
                                Semana {s.n} de {s.total}
                                {s.estado === "antes" ? " · empieza pronto" : s.estado === "terminado" ? " · plan terminado" : ""}
                              </span>
                            ) : null;
                          })()}
                        </h3>
                        <span className="text-xs text-tenue">
                          {r.dias.map((d) => DIAS[d - 1].slice(0, 3)).join(", ") || "Sin días fijos"}
                        </span>
                      </div>
                      <LineasRutina
                        lineas={r.ejercicios}
                        ejercicios={datos.ejercicios}
                        extra={(l, i) => {
                          const kg = plan[i]?.kg;
                          return l.pct != null && kg != null ? (
                            <span className="block text-xs text-acento">≈ {kg.toLocaleString("es-AR")} kg para vos</span>
                          ) : null;
                        }}
                      />
                      {abierta === r.id ? (
                        <FormAviso
                          rutina={r}
                          jugador={datos.jugador}
                          hoy={hoy}
                          hecho={hecho?.rutinaId === r.id ? hecho : null}
                          onCancelar={async () => {
                            setAbierta(null);
                            setHecho(null);
                            await cargar();
                          }}
                          onGuardado={async () => {
                            setAbierta(null);
                            setHecho(null);
                            await cargar();
                          }}
                        />
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-3">
                          <button
                            onClick={() => setEntrenando(r.id)}
                            className="etiqueta corte-angulo bg-acento px-4 py-2 text-fondo hover:bg-acento/90"
                          >
                            {leerBorrador(datos.jugador.id, r.id, hoy) ? "▶ Seguir entrenando" : "▶ Empezar"}
                          </button>
                          <button
                            onClick={() => setAbierta(r.id)}
                            className="etiqueta corte-angulo border border-borde px-4 py-2 text-texto hover:border-acento"
                          >
                            ✓ La hice
                          </button>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            <h2 className="etiqueta mt-8 text-tenue">Tus avisos (últimas 2 semanas)</h2>
            {recientes.length === 0 ? (
              <p className="mt-2 text-sm text-suave">Todavía no avisaste ninguna sesión.</p>
            ) : (
              <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-3 text-sm">
                {recientes.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 border-t border-borde py-2 first:border-t-0">
                    <span className="min-w-0">
                      <span className="block truncate text-texto">{a.rutinaNombre}</span>
                      <span className="block text-xs text-tenue">
                        {fechaCorta(a.fecha)}
                        {a.rpe ? ` · RPE ${a.rpe}` : ""}
                        {a.minutos ? ` · ${a.minutos} min` : ""}
                        {a.ejercicios?.length
                          ? ` · ${cuantas(a.ejercicios.reduce((n, x) => n + x.series.length, 0), "serie", "series")} · ${tonelaje({ ejercicios: lineasDeAviso(a) }).toLocaleString("es-AR")} kg`
                          : ""}
                      </span>
                    </span>
                    {a.fecha >= sumarDias(hoy, -DIAS_AVISO) && (
                      <button onClick={() => quitar(a)} className="shrink-0 text-xs text-red-300 hover:underline">
                        Borrar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {maximos.length > 0 && (
              <>
                <h2 className="etiqueta mt-8 text-tenue">Mis máximos</h2>
                <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-3 text-sm">
                  {maximos.map((m) => (
                    <li key={m.ejercicioId} className="border-t border-borde py-2 first:border-t-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate text-texto">
                          {datos.ejercicios.find((e) => e.id === m.ejercicioId)?.nombre ?? "Ejercicio borrado"}
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="titulo text-xl text-texto">{m.mejorKg.toLocaleString("es-AR")} kg</span>
                          <span className="text-xs text-tenue"> × {m.reps} · {fechaCorta(m.fecha)}</span>
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-tenue">
                        {m.rmEstimado ? `1RM estimado ${m.rmEstimado.toLocaleString("es-AR")} kg` : ""}
                        {m.delta != null && (
                          <span className={m.delta > 0 ? "text-acento" : m.delta < 0 ? "text-amber-300" : ""}>
                            {m.rmEstimado ? " · " : ""}
                            {m.delta > 0 ? "▲" : m.delta < 0 ? "▼" : "="} {Math.abs(m.delta).toLocaleString("es-AR")} kg vs. la anterior
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-tenue">
                        {m.historial
                          .slice(-6)
                          .map((h) => `${fechaCorta(h.fecha)}: ${h.kg.toLocaleString("es-AR")}`)
                          .join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-tenue">La mejor serie de cada ejercicio en las sesiones que registraste serie por serie.</p>
              </>
            )}

            <h2 className="etiqueta mt-8 text-tenue">Ranking de la temporada</h2>
            <RankingGimnasioJugador
              filas={datos.ranking}
              ejercicios={datos.ejercicios}
              divisionId={datos.jugador.divisionActual}
              division={nombreDivision(datos.jugador.divisionActual)}
              yo={datos.jugador.id}
              puesto={datos.jugador.puestoNumero ?? null}
            />

            <p className="mt-3 text-xs text-tenue">
              Lo que avisás lo ve tu staff y el preparador físico, y cuenta para el objetivo semanal. Podés avisar hasta{" "}
              {DIAS_AVISO} días después.
            </p>
            </div>
          </>
        )}
      </main>
      {datos && enPantalla && (
        <Entrenar
          rutina={enPantalla}
          ejercicios={datos.ejercicios}
          rm={rm}
          jugador={datos.jugador}
          hoy={hoy}
          onSalir={() => {
            setEntrenando(null);
            cargar();
          }}
          onTerminar={(ejercicios, minutos, fecha) => {
            // Las series ya están guardadas: se cierra el borrador y se ofrece sumar RPE y wellness
            borrarBorrador(datos.jugador.id, enPantalla.id);
            setHecho({ rutinaId: enPantalla.id, ejercicios, minutos, fecha });
            setAbierta(enPantalla.id);
            setEntrenando(null);
          }}
        />
      )}
    </div>
  );
}

function FormAviso({
  rutina,
  jugador,
  hoy,
  hecho,
  onCancelar,
  onGuardado,
}: {
  rutina: Rutina;
  jugador: Jugador;
  hoy: string;
  hecho: Omit<Hecho, "rutinaId"> | null;
  onCancelar: () => Promise<void>;
  onGuardado: () => Promise<void>;
}) {
  const [fecha, setFecha] = useState(hecho?.fecha ?? hoy);
  const cierre = !!hecho?.ejercicios; // la sesión ya está guardada: solo se suma RPE, minutos y wellness
  const [rpe, setRpe] = useState<number | null>(null);
  const [minutos, setMinutos] = useState<number | null>(hecho?.minutos ?? null);
  const [wellness, setWellness] = useState<Record<ClaveWellness, number | null>>({
    sueno: null,
    energia: null,
    estres: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const e = validarAviso({ fecha, rpe, minutos, ...wellness }, hoy);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await guardarAviso({
        jugadorId: jugador.id,
        divisionId: jugador.divisionActual,
        rutinaId: rutina.id,
        rutinaNombre: rutina.nombre,
        fecha,
        rpe,
        minutos,
        ...wellness,
        ...(hecho?.ejercicios ? { ejercicios: hecho.ejercicios } : {}),
      });
      await onGuardado();
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  return (
    <div className="mt-3 border-t border-borde pt-3">
      {hecho?.ejercicios && (
        <p className="mb-3 rounded-xl bg-acento/10 p-2 text-sm text-texto">
          <span className="font-semibold text-acento">✓ Sesión guardada</span> ·{" "}
          {cuantas(hecho.ejercicios.reduce((n, x) => n + x.series.length, 0), "serie", "series")} en{" "}
          {cuantas(hecho.ejercicios.length, "ejercicio", "ejercicios")} ·{" "}
          {tonelaje({ ejercicios: lineasDeAviso(hecho) }).toLocaleString("es-AR")} kg levantados
          <span className="mt-1 block text-xs text-suave">Si querés, sumá cómo te fue (opcional).</span>
        </p>
      )}
      {!cierre && (
        <>
          <label htmlFor={`fecha-${rutina.id}`} className="text-sm font-semibold text-texto">
            ¿Cuándo?
          </label>
          <input
            id={`fecha-${rutina.id}`}
            type="date"
            value={fecha}
            min={sumarDias(hoy, -DIAS_AVISO)}
            max={hoy}
            onChange={(e) => setFecha(e.target.value)}
            className="mt-1 block rounded-xl border border-borde bg-panel px-3 py-2 text-sm text-texto [color-scheme:dark]"
          />
        </>
      )}
      <p className="mt-3 text-sm font-semibold text-texto">
        ¿Cuánto te costó? <span className="font-normal text-tenue">(1 muy fácil · 10 máximo esfuerzo; opcional)</span>
      </p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {RPES.map((n) => (
          <Opcion key={n} activo={rpe === n} onClick={() => setRpe(rpe === n ? null : n)}>
            {n}
          </Opcion>
        ))}
      </div>
      <p className="mt-3 text-sm font-semibold text-texto">
        Minutos <span className="font-normal text-tenue">(opcional)</span>
      </p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {[...DURACIONES_GIMNASIO, ...(hecho && !DURACIONES_GIMNASIO.includes(hecho.minutos) ? [hecho.minutos] : [])].map((n) => (
          <Opcion key={n} activo={minutos === n} onClick={() => setMinutos(minutos === n ? null : n)}>
            {n}′
          </Opcion>
        ))}
      </div>
      <p className="mt-4 text-sm font-semibold text-texto">
        ¿Cómo llegaste? <span className="font-normal text-tenue">(opcional · 1 mal, 5 bien)</span>
      </p>
      {WELLNESS.map((w) => (
        <div key={w.id} className="mt-2">
          <p className="text-sm text-suave">{w.pregunta}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="w-16 text-right text-xs text-tenue">{w.malo}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <Opcion
                key={n}
                activo={wellness[w.id] === n}
                onClick={() => setWellness((x) => ({ ...x, [w.id]: x[w.id] === n ? null : n }))}
              >
                {n}
              </Opcion>
            ))}
            <span className="text-xs text-tenue">{w.bueno}</span>
          </div>
        </div>
      ))}
      {error && <p className="mt-3 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">{error}</p>}
      <div className="mt-4 flex gap-3">
        <button
          onClick={guardar}
          disabled={guardando}
          className="etiqueta corte-angulo bg-acento px-4 py-2 text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          {guardando ? "Guardando…" : cierre ? "Guardar" : "Avisar"}
        </button>
        <button onClick={onCancelar} className="text-sm text-suave hover:underline">
          {cierre ? "Listo" : "Cancelar"}
        </button>
      </div>
    </div>
  );
}
