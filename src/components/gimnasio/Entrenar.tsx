"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { borrarAviso, guardarAviso, sumarAlRanking } from "@/components/gimnasio/datos";

import { NombreEjercicio } from "@/components/gimnasio/VideoEjercicio";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  DESCANSOS,
  estructura,
  MAX_DURACION,
  pctDe1RM,
  planificado,
  RIRS,
  textoLinea,
  idAviso,
  lineasDeAviso,
  maxReps,
  pausaDeSerie,
  sinKg,
  textoCantidad,
  textoSegundos,
  validarEjerciciosHechos,
  type Ejercicio,
  type EjercicioHecho,
  type Rutina,
  type TestRM,
} from "@/lib/gimnasio";
import { marcasDeLineas } from "@/lib/ranking";
import type { Jugador } from "@/lib/types";

// Entrenar con la rutina en el celular (12/2026, idea de Spectrum Coach): por serie, reps y kg precargados
// con el plan (el % ya pasado a kg con su 1RM), RIR opcional y un tilde. Al tildar arranca el descanso.
// Cada serie tildada se guarda sola en la plataforma (el aviso de la sesión, con sus series): cuenta para el
// objetivo, la carga y el ranking aunque no toque Terminar. En el celular (localStorage) queda el borrador para
// seguir entrenando. No se envía nada.

interface SerieBorrador {
  reps: string;
  kg: string;
  rir: number | null;
  hecha: boolean;
}

interface Borrador {
  fecha: string;
  inicio: number; // ms
  series: SerieBorrador[][]; // por línea de la rutina
  guardado?: boolean; // ya hay un aviso guardado en la plataforma con estas series
}

const clave = (jugadorId: string, rutinaId: string) => `r360-entreno-${jugadorId}-${rutinaId}`;

export function leerBorrador(jugadorId: string, rutinaId: string, hoy: string): Borrador | null {
  try {
    const b = JSON.parse(localStorage.getItem(clave(jugadorId, rutinaId)) ?? "null") as Borrador | null;
    return b && b.fecha === hoy ? b : null;
  } catch {
    return null;
  }
}

export function borrarBorrador(jugadorId: string, rutinaId: string) {
  try {
    localStorage.removeItem(clave(jugadorId, rutinaId));
  } catch {
    // sin almacenamiento: nada que borrar
  }
}

const numero = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const kgTexto = (v: string) => (v === "" ? "—" : v.replace(".", ","));

export function Entrenar({
  rutina,
  ejercicios,
  rm,
  jugador,
  hoy,
  onSalir,
  onTerminar,
}: {
  rutina: Rutina;
  ejercicios: Ejercicio[];
  rm: (t: TestRM) => number | null;
  jugador: Jugador;
  hoy: string;
  onSalir: () => void;
  // Con series: ya quedaron guardadas (fecha de la sesión); sin series: no se guardó nada
  onTerminar: (hechos: EjercicioHecho[] | null, minutos: number, fecha: string) => void;
}) {
  const jugadorId = jugador.id;
  const confirmar = useConfirmar();
  const plan = planificado(rutina, ejercicios, rm);
  const [b, setB] = useState<Borrador>(
    () =>
      leerBorrador(jugadorId, rutina.id, hoy) ?? {
        fecha: hoy,
        inicio: Date.now(),
        series: rutina.ejercicios.map((l, i) =>
          Array.from({ length: l.series }, () => ({
            reps: String(l.reps),
            kg: plan[i]?.kg != null ? String(plan[i].kg) : "",
            rir: null,
            hecha: false,
          })),
        ),
      },
  );
  const [descanso, setDescanso] = useState(90);
  const [finDescanso, setFinDescanso] = useState<number | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [teclado, setTeclado] = useState<{ i: number; k: number; campo: "reps" | "kg" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<"" | "guardando" | "guardado" | "error">("");

  useEffect(() => {
    try {
      localStorage.setItem(clave(jugadorId, rutina.id), JSON.stringify(b));
    } catch {
      // sin almacenamiento (modo privado): se entrena igual, sin borrador
    }
  }, [b, jugadorId, rutina.id]);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const resta = finDescanso ? Math.ceil((finDescanso - ahora) / 1000) : 0;
  const minutos = Math.min(MAX_DURACION, Math.max(1, Math.round((ahora - b.inicio) / 60000)));
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const cambiar = (i: number, k: number, x: Partial<SerieBorrador>) =>
    setB((v) => ({
      ...v,
      series: v.series.map((ss, a) => (a === i ? ss.map((s, c) => (c === k ? { ...s, ...x } : s)) : ss)),
    }));

  function tildar(i: number, k: number) {
    const hecha = !b.series[i][k].hecha;
    cambiar(i, k, { hecha });
    // La pausa de la línea (si el PF la puso) manda sobre la elegida arriba
    const l = rutina.ejercicios[i];
    if (hecha) setFinDescanso(Date.now() + (pausaDeSerie(l, Number(b.series[i][k].reps)) ?? descanso) * 1000);
  }

  function sumarSerie(i: number) {
    setB((v) => ({
      ...v,
      series: v.series.map((ss, a) =>
        a === i && ss.length < 10 ? [...ss, { ...ss[ss.length - 1], rir: null, hecha: false }] : ss,
      ),
    }));
  }

  function quitarSerie(i: number) {
    setB((v) => ({ ...v, series: v.series.map((ss, a) => (a === i && ss.length > 1 ? ss.slice(0, -1) : ss)) }));
  }

  function hechos(): EjercicioHecho[] | null {
    const xs = rutina.ejercicios
      .map((l, i) => ({
        ejercicioId: l.ejercicioId,
        ...(l.seg ? { seg: true } : {}),
        ...(l.m ? { m: true } : {}),
        series: b.series[i]
          .filter((s) => s.hecha)
          .map((s) => ({ reps: Number(s.reps), kg: sinKg(l) ? null : numero(s.kg), rir: s.rir })),
      }))
      .filter((x) => x.series.length > 0);
    return xs.length ? xs : null;
  }

  // ---- Guardado automático: cada cambio en las series tildadas se guarda en la plataforma ----
  const xs = hechos();
  const firma = JSON.stringify(xs);
  const ultima = useRef(b.guardado ? firma : "null"); // lo último guardado
  const minutosRef = useRef(minutos);
  minutosRef.current = minutos;

  const guardar = useCallback(
    async (series: EjercicioHecho[] | null, f: string) => {
      if (f === ultima.current) return;
      const e = series ? validarEjerciciosHechos(series) : null;
      if (e) {
        setError(e);
        return;
      }
      setError(null);
      setEstado("guardando");
      try {
        if (series) {
          await guardarAviso({
            jugadorId,
            divisionId: jugador.divisionActual,
            rutinaId: rutina.id,
            rutinaNombre: rutina.nombre,
            fecha: b.fecha,
            rpe: null,
            minutos: minutosRef.current,
            sueno: null,
            energia: null,
            estres: null,
            ejercicios: series,
          });
          await sumarAlRanking(jugador, marcasDeLineas(lineasDeAviso({ ejercicios: series }), b.fecha));
        } else {
          // Destildó todo: se borra lo guardado
          await borrarAviso(idAviso(jugadorId, b.fecha, rutina.id));
        }
        ultima.current = f;
        setB((v) => ({ ...v, guardado: !!series }));
        setEstado("guardado");
      } catch (x) {
        setEstado("error");
        setError(`No se pudo guardar: ${(x as Error).message}. Se reintenta con el próximo cambio.`);
      }
    },
    [jugador, jugadorId, rutina.id, rutina.nombre, b.fecha],
  );

  useEffect(() => {
    const t = setTimeout(() => guardar(xs, firma), 1500);
    return () => clearTimeout(t);
    // xs cambia con firma
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, guardar]);

  async function terminar() {
    const e = xs ? validarEjerciciosHechos(xs) : null;
    if (e) return setError(e);
    if (xs) {
      await guardar(xs, firma); // lo que falte guardar
      if (ultima.current !== firma) return; // no se pudo: queda el error en pantalla
    }
    if (!xs) {
      const ok = await confirmar({
        titulo: "No tildaste ninguna serie",
        mensaje: "Podés avisar la sesión igual, sin el detalle de las series.",
        confirmar: "Seguir",
      });
      if (!ok) return;
    }
    onTerminar(xs, minutos, b.fecha);
  }

  async function descartar() {
    const ok = await confirmar({
      titulo: "Descartar el entrenamiento",
      mensaje: "Se borra lo que cargaste en esta sesión, también lo que ya se guardó en la plataforma.",
      confirmar: "Descartar",
      peligro: true,
    });
    if (!ok) return;
    if (b.guardado) {
      try {
        await borrarAviso(idAviso(jugadorId, b.fecha, rutina.id));
      } catch (x) {
        return setError(`No se pudo borrar: ${(x as Error).message}`);
      }
    }
    borrarBorrador(jugadorId, rutina.id);
    onSalir();
  }

  const sTeclado = teclado ? b.series[teclado.i][teclado.k] : null;
  const lTeclado = teclado ? rutina.ejercicios[teclado.i] : null;

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-fondo" role="dialog" aria-modal="true" aria-label={`Entrenar ${rutina.nombre}`}>
      <header className="sticky top-0 z-10 border-b border-borde bg-panel px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <button
            onClick={async () => {
              await guardar(xs, firma); // lo que falte guardar antes de salir
              onSalir();
            }}
            className="text-sm text-suave hover:underline"
          >
            ← Salir
          </button>
          <div className="min-w-0 text-center">
            <p className="truncate font-semibold text-texto">{rutina.nombre}</p>
            <p className="text-xs text-tenue">
              {minutos} min
              {estado === "guardando"
                ? " · Guardando…"
                : estado === "guardado"
                  ? " · ✓ Guardado"
                  : estado === "error"
                    ? " · Sin guardar"
                    : ""}
            </p>
          </div>
          <button onClick={terminar} className="etiqueta corte-angulo bg-acento px-3 py-1.5 text-fondo hover:bg-acento/90">
            Terminar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-40 pt-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-suave">
          Descanso:
          {DESCANSOS.map((d) => (
            <button
              key={d}
              onClick={() => setDescanso(d)}
              className={`rounded-lg border px-2.5 py-1 text-xs ${descanso === d ? "border-acento bg-acento/15 text-acento" : "border-borde text-suave"}`}
            >
              {d}″
            </button>
          ))}
        </div>

        {estructura(rutina.ejercicios).map((bl, n) => (
          <section key={n} className="mt-5">
            {bl.bloque && <p className="etiqueta text-xs text-acento">{bl.bloque}</p>}
            {bl.lineas.map(({ i, etiqueta }) => {
              const l = rutina.ejercicios[i];
              const ej = ejercicios.find((e) => e.id === l.ejercicioId);
              const base = ej?.test ? rm(ej.test) : null;
              return (
                <div key={i} className="mt-2 rounded-2xl border border-borde bg-superficie p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="w-6 shrink-0 text-xs font-semibold text-tenue">{etiqueta}</span>
                      <NombreEjercicio ejercicio={ej} />
                    </span>
                    <span className="shrink-0 text-xs text-tenue">{textoLinea(l)}</span>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {b.series[i].map((s, k) => {
                      const pct = sinKg(l) ? null : pctDe1RM(numero(s.kg), base);
                      return (
                        <li key={k} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${s.hecha ? "bg-acento/10" : ""}`}>
                          <span className="w-6 text-xs text-tenue">S{k + 1}</span>
                          <button
                            onClick={() => setTeclado({ i, k, campo: "reps" })}
                            aria-label={`Serie ${k + 1}: ${l.m ? "metros" : l.seg ? "segundos" : "repeticiones"}`}
                            className="min-w-12 rounded-lg border border-borde bg-panel px-2 py-1.5 text-texto"
                          >
                            {l.seg && s.reps ? textoSegundos(Number(s.reps)) : s.reps || "—"}
                            {l.m && <span className="ml-0.5 text-xs text-tenue">m</span>}
                          </button>
                          {!sinKg(l) && (
                            <>
                              <span className="text-tenue">×</span>
                              <button
                                onClick={() => setTeclado({ i, k, campo: "kg" })}
                                aria-label={`Serie ${k + 1}: kg`}
                                className="min-w-16 rounded-lg border border-borde bg-panel px-2 py-1.5 text-texto"
                              >
                                {kgTexto(s.kg)} <span className="text-xs text-tenue">kg</span>
                              </button>
                            </>
                          )}
                          {pct != null && <span className="text-xs text-acento">{pct}%</span>}
                          {l.m || l.int != null ? (
                            <span className="ml-auto" />
                          ) : (
                            <select
                              value={s.rir ?? ""}
                              onChange={(e) => cambiar(i, k, { rir: e.target.value === "" ? null : Number(e.target.value) })}
                              aria-label={`Serie ${k + 1}: repeticiones en reserva`}
                              className="ml-auto rounded-lg border border-borde bg-panel px-1 py-1.5 text-xs text-suave [color-scheme:dark]"
                            >
                              <option value="">RIR</option>
                              {RIRS.map((r) => (
                                <option key={r} value={r}>
                                  RIR {r}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            onClick={() => tildar(i, k)}
                            aria-label={`Serie ${k + 1} hecha`}
                            aria-pressed={s.hecha}
                            className={`h-9 w-9 shrink-0 rounded-lg border text-lg ${s.hecha ? "border-acento bg-acento text-fondo" : "border-borde text-tenue"}`}
                          >
                            ✓
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-1 flex gap-4 text-xs">
                    <button onClick={() => sumarSerie(i)} className="text-acento hover:underline">
                      + serie
                    </button>
                    {b.series[i].length > 1 && (
                      <button onClick={() => quitarSerie(i)} className="text-suave hover:underline">
                        − serie
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        ))}

        {error && <p className="mt-4 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">{error}</p>}
        <p className="mt-6 text-xs text-tenue">
          Cada serie que tildás se guarda sola y cuenta para tu objetivo y el ranking. Al terminar podés sumar cómo te
          fue.{" "}
          <button onClick={descartar} className="text-red-300 hover:underline">
            Descartar
          </button>
        </p>
      </main>

      {resta > 0 && !teclado && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-panel px-4 py-3">
          <div className="mx-auto flex max-w-3xl items-center justify-between">
            <span className="text-sm text-suave">
              Descanso <span className="titulo text-2xl text-texto">{mmss(resta)}</span>
            </span>
            <button onClick={() => setFinDescanso(null)} className="text-sm text-acento hover:underline">
              Saltar
            </button>
          </div>
        </div>
      )}

      {teclado && sTeclado && lTeclado && (
        <Teclado
          titulo={`${ejercicios.find((e) => e.id === lTeclado.ejercicioId)?.nombre ?? "Ejercicio"} · S${teclado.k + 1} · ${
            teclado.campo === "kg" ? "kg" : lTeclado.m ? "metros" : lTeclado.seg ? "segundos" : "repeticiones"
          }`}
          valor={teclado.campo === "kg" ? sTeclado.kg : sTeclado.reps}
          decimal={teclado.campo === "kg"}
          max={teclado.campo === "kg" ? 500 : maxReps(lTeclado)}
          plan={
            teclado.campo === "kg"
              ? plan[teclado.i]?.kg != null
                ? `${String(plan[teclado.i].kg).replace(".", ",")} kg`
                : null
              : textoCantidad(lTeclado)
          }
          hayMas={teclado.k < b.series[teclado.i].length - 1}
          onCerrar={() => setTeclado(null)}
          onListo={(v, autollenar) => {
            const { i, k, campo } = teclado;
            setB((x) => ({
              ...x,
              series: x.series.map((ss, a) =>
                a === i ? ss.map((s, c) => (c === k || (autollenar && c > k && !s.hecha) ? { ...s, [campo]: v } : s)) : ss,
              ),
            }));
            setTeclado(null);
          }}
        />
      )}
    </div>
  );
}

// Teclado numérico grande (para usar con las manos ocupadas en el gimnasio)
function Teclado({
  titulo,
  valor,
  decimal,
  max,
  plan,
  hayMas,
  onCerrar,
  onListo,
}: {
  titulo: string;
  valor: string;
  decimal: boolean;
  max: number;
  plan: string | null;
  hayMas: boolean;
  onCerrar: () => void;
  onListo: (v: string, autollenar: boolean) => void;
}) {
  const [v, setV] = useState(valor);
  const [nuevo, setNuevo] = useState(true); // la primera tecla reemplaza el valor
  const [autollenar, setAutollenar] = useState(true);

  function tecla(t: string) {
    const base = nuevo ? "" : v;
    setNuevo(false);
    if (t === "⌫") return setV(base.slice(0, -1));
    if (t === ",") return decimal && !base.includes(".") && setV((base || "0") + ".");
    const s = base + t;
    const n = Number(s);
    if (s.replace(".", "").length > 5 || n > max) return;
    if (decimal && s.includes(".") && s.split(".")[1].length > 2) return;
    setV(s.replace(/^0+(?=\d)/, ""));
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end" role="dialog" aria-modal="true" aria-label={titulo}>
      <button aria-label="Cerrar el teclado" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <div className="relative mx-auto w-full max-w-md rounded-t-2xl border border-borde bg-panel p-4">
        <p className="truncate text-sm text-suave">{titulo}</p>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="titulo text-5xl text-texto">{v === "" ? "—" : v.replace(".", ",")}</span>
          {plan && <span className="text-sm text-tenue">Plan: {plan}</span>}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", decimal ? "," : "", "0", "⌫"].map((t, n) =>
            t ? (
              <button
                key={n}
                onClick={() => tecla(t)}
                className="rounded-xl border border-borde bg-superficie py-4 text-2xl text-texto active:bg-acento/20"
              >
                {t}
              </button>
            ) : (
              <span key={n} />
            ),
          )}
        </div>
        {hayMas && (
          <label className="mt-3 flex items-center gap-2 text-sm text-suave">
            <input type="checkbox" checked={autollenar} onChange={(e) => setAutollenar(e.target.checked)} className="accent-acento" />
            Autollenar las series siguientes
          </label>
        )}
        <button
          onClick={() => onListo(v, hayMas && autollenar)}
          className="etiqueta corte-angulo mt-3 w-full bg-acento py-3 text-fondo hover:bg-acento/90"
        >
          Listo
        </button>
      </div>
    </div>
  );
}
