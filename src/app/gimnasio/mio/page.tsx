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
  leerRutinas,
} from "@/components/gimnasio/datos";
import { LineasRutina } from "@/components/gimnasio/LineasRutina";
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
  SEMANAS_ADHERENCIA,
} from "@/lib/gimnasio";
import { DIAS } from "@/lib/horarios";
import { fechaLocal } from "@/lib/presentismo";
import { resumenTest, testPorId } from "@/lib/tests";
import type { Jugador } from "@/lib/types";

// Gimnasio del jugador (ampliación autorizada por los admins, 12/2026): ve las rutinas de su división
// y las rutinas individuales que le asignaron (vigentes),
// y avisa cuando hizo una. El aviso cuenta directo para el objetivo semanal. Regla de oro: no se envía nada.

interface Datos {
  jugador: Jugador;
  rutinas: Rutina[]; // primero las individuales vigentes, después las de su división
  individuales: Record<string, string | null>; // id → vence (AAAA-MM-DD) o null
  ejercicios: Ejercicio[];
  tests: ResultadosJugador;
  objetivo: number;
  avisos: AvisoGimnasio[];
}

const fechaCorta = (f: string) => f.split("-").reverse().slice(0, 2).join("/");

export default function MiGimnasioPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null); // rutina con el formulario abierto
  const confirmar = useConfirmar();
  const hoy = fechaLocal();

  const cargar = useCallback(async () => {
    if (!jugadorId) return;
    try {
      const s = await getDoc(doc(getDb(), "jugadores", jugadorId));
      if (!s.exists()) throw new Error("No encontramos tu ficha.");
      const jugador = { id: s.id, ...(s.data() as Omit<Jugador, "id">) };
      const div = jugador.divisionActual;
      const [individuales, rutinas, propios, detalles, tests, obj, avisos] = await Promise.all([
        leerIndividuales(jugadorId),
        leerRutinas(div),
        leerEjercicios(),
        leerDetalles(),
        leerTestsJugador(jugadorId).catch(() => ({})),
        leerObjetivos([div]),
        leerMisAvisos(jugadorId),
      ]);
      setDatos({
        jugador,
        rutinas: [...individuales.filter((r) => vigente(r, fechaLocal())), ...rutinasPara(rutinas, tipoPuesto(jugador))],
        individuales: Object.fromEntries(individuales.map((r) => [r.id, r.hasta])),
        ejercicios: catalogo(propios, detalles),
        tests,
        objetivo: obj[div],
        avisos,
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [jugadorId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const estaSemana = datos?.avisos.filter((a) => lunesDe(a.fecha) === lunesDe(hoy)) ?? [];
  const adh = datos ? adherencia(datos.avisos.map((a) => a.fecha), datos.objetivo, hoy) : null;
  const recientes = datos?.avisos.filter((a) => a.fecha >= sumarDias(hoy, -14)) ?? [];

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
                  const rm = (t: "sentadilla" | "banca") => {
                    const test = testPorId(t);
                    return test ? (resumenTest(test, datos.tests[t])?.ultimo.valor ?? null) : null;
                  };
                  const plan = planificado(r, datos.ejercicios, rm);
                  return (
                    <section key={r.id} className="rounded-2xl border border-borde bg-superficie p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-semibold text-texto">
                          {r.nombre}
                          {r.id in datos.individuales && (
                            <span className="etiqueta mt-1 block w-fit rounded-md bg-acento/15 px-1.5 py-0.5 text-xs text-acento">
                              Tu plan individual
                              {datos.individuales[r.id] ? ` · hasta el ${fechaCorta(datos.individuales[r.id]!)}` : ""}
                            </span>
                          )}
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
                          onCancelar={() => setAbierta(null)}
                          onGuardado={async () => {
                            setAbierta(null);
                            await cargar();
                          }}
                        />
                      ) : (
                        <button
                          onClick={() => setAbierta(r.id)}
                          className="etiqueta corte-angulo mt-3 bg-acento px-4 py-2 text-fondo hover:bg-acento/90"
                        >
                          ✓ La hice
                        </button>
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
            <p className="mt-3 text-xs text-tenue">
              Lo que avisás lo ve tu staff y el preparador físico, y cuenta para el objetivo semanal. Podés avisar hasta{" "}
              {DIAS_AVISO} días después.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

function FormAviso({
  rutina,
  jugador,
  hoy,
  onCancelar,
  onGuardado,
}: {
  rutina: Rutina;
  jugador: Jugador;
  hoy: string;
  onCancelar: () => void;
  onGuardado: () => Promise<void>;
}) {
  const [fecha, setFecha] = useState(hoy);
  const [rpe, setRpe] = useState<number | null>(null);
  const [minutos, setMinutos] = useState<number | null>(null);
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
      });
      await onGuardado();
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  return (
    <div className="mt-3 border-t border-borde pt-3">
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
        {DURACIONES_GIMNASIO.map((n) => (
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
          {guardando ? "Guardando…" : "Avisar"}
        </button>
        <button onClick={onCancelar} className="text-sm text-suave hover:underline">
          Cancelar
        </button>
      </div>
    </div>
  );
}
