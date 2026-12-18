"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  escucharSesion,
  guardarDuracion,
  guardarRegistro,
  sumarAlRanking,
  leerAvisosDivision,
  leerEjercicios,
  leerRutina,
} from "@/components/gimnasio/datos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import {
  leerTestsDivision,
  type ResultadosJugador,
} from "@/components/tests/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { tipoPuesto } from "@/lib/equipos";
import { nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  cargaGimnasio,
  cargaInterna,
  catalogo,
  DURACIONES_GIMNASIO,
  idSesion,
  jugadoresDeRutina,
  planificado,
  resumenSesion,
  RPES,
  tonelaje,
  validarDuracion,
  validarRegistro,
  type Ejercicio,
  type LineaHecha,
  type Registro,
  type Rutina,
  type SesionGimnasio,
  rutinaDeSemana,
} from "@/lib/gimnasio";
import { coincideJugador } from "@/lib/plantel";
import { resumenTest, testPorId, veTests } from "@/lib/tests";
import type { AvisoGimnasio } from "@/lib/gimnasio";
import { marcasDeLineas } from "@/lib/ranking";
import type { Jugador } from "@/lib/types";

// Gimnasio · PR B: registro de una sesión (división + fecha + rutina). El PF registra por jugador lo que hizo
// (series × repeticiones × kg, completado con lo planificado) y el RPE de la sesión. Varias personas a la vez.
// Regla de oro: no se envía nada a los jugadores.

const kg = (n: number) => `${Math.round(n).toLocaleString("es-AR")} kg`;
const fechaLarga = (f: string) =>
  new Date(`${f}T12:00:00`).toLocaleDateString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

export default function SesionGimnasioPage() {
  const sesion = useAuth();
  const perfil =
    sesion.estado === "conSesion" && sesion.perfil !== "cargando"
      ? sesion.perfil
      : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const carga = cargaGimnasio(perfil);
  const ve = veTests(perfil);

  const [params, setParams] = useState<{
    division: string;
    fecha: string;
    rutina: string;
  } | null>(null);
  const [rutina, setRutina] = useState<Rutina | null>(null);
  const [ejercicios, setEjercicios] = useState<Ejercicio[]>([]);
  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [tests, setTests] = useState<Record<string, ResultadosJugador>>({});
  const [doc, setDoc] = useState<SesionGimnasio | null | undefined>(undefined); // undefined = cargando
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null); // jugadorId
  const [duracionTexto, setDuracionTexto] = useState("");
  const [buscar, setBuscar] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setParams({
      division: q.get("division") ?? "",
      fecha: q.get("fecha") ?? "",
      rutina: q.get("rutina") ?? "",
    });
  }, []);

  useEffect(() => {
    if (!ve || !params?.rutina) return;
    let vigente = true;
    Promise.all([
      leerRutina(params.rutina),
      leerEjercicios(),
      getDocs(
        query(
          collection(getDb(), "jugadores"),
          where("divisionActual", "==", params.division),
        ),
      ),
      leerTestsDivision(params.division).catch(() => ({})),
    ])
      .then(([r, propios, js, ts]) => {
        if (!vigente) return;
        if (!r) return setError("No existe la rutina.");
        // Con plan en semanas, lo de la semana de la sesión
        setRutina(rutinaDeSemana(r, params.fecha));
        setEjercicios(catalogo(propios));
        setJugadores(
          js.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
            .filter((j) => j.activo !== false)
            .sort((a, b) =>
              `${a.apellido} ${a.nombre}`.localeCompare(
                `${b.apellido} ${b.nombre}`,
                "es",
              ),
            ),
        );
        setTests(ts);
      })
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [ve, params]);

  const id = params
    ? idSesion(params.division, params.fecha, params.rutina)
    : "";
  useEffect(() => {
    if (!ve || !id || !params?.fecha) return;
    return escucharSesion(id, setDoc, (e) => setError(e.message));
  }, [ve, id, params]);

  // Avisos de los jugadores para esta rutina y fecha (cuentan para los KPIs aunque no se registren acá)
  const [avisos, setAvisos] = useState<AvisoGimnasio[]>([]);
  useEffect(() => {
    if (!ve || !params?.fecha) return;
    let vigente = true;
    leerAvisosDivision(params.division)
      .then(
        (xs) =>
          vigente &&
          setAvisos(
            xs.filter(
              (a) => a.fecha === params.fecha && a.rutinaId === params.rutina,
            ),
          ),
      )
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [ve, params]);

  useEffect(() => {
    if (doc !== undefined)
      setDuracionTexto(doc?.duracion ? String(doc.duracion) : "");
  }, [doc]);

  const registros = useMemo(() => doc?.registros ?? {}, [doc]);
  const lista = useMemo(
    () =>
      jugadores && rutina
        ? jugadoresDeRutina(jugadores, rutina, tipoPuesto)
        : [],
    [jugadores, rutina],
  );
  // Registrados que no están en la lista (cambió de división o de puesto): se muestran igual
  const extra = Object.keys(registros).filter(
    (jid) => !lista.some((j) => j.id === jid),
  );
  const nombre = (jid: string) => {
    const j = jugadores?.find((x) => x.id === jid);
    return j ? `${j.apellido}, ${j.nombre}` : "Jugador de otra división";
  };
  const resumen = resumenSesion({ registros, duracion: doc?.duracion ?? null });
  const datosSesion =
    params && rutina
      ? {
          divisionId: params.division,
          fecha: params.fecha,
          rutinaId: rutina.id,
          rutinaNombre: rutina.nombre,
          uid,
        }
      : null;

  async function cambiarDuracion(d: number | null) {
    const e = validarDuracion(d);
    if (e) return setError(e);
    if (!datosSesion) return;
    setError(null);
    try {
      await guardarDuracion(datosSesion, d);
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
    }
  }

  const rmDe = (jid: string) => (test: "sentadilla" | "banca") => {
    const t = testPorId(test);
    return t
      ? (resumenTest(t, tests[jid]?.[test])?.ultimo.valor ?? null)
      : null;
  };

  function Fila({ jid }: { jid: string }) {
    const r = registros[jid];
    return (
      <li className="border-t border-borde first:border-t-0">
        <button
          type="button"
          onClick={() => setAbierto(jid)}
          disabled={!carga && !r}
          className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:bg-superficie-alta disabled:hover:bg-transparent"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${r ? "bg-acento text-fondo" : "border border-borde text-tenue"}`}
            >
              {r ? "✓" : ""}
            </span>
            <span className="truncate text-texto">{nombre(jid)}</span>
          </span>
          {r ? (
            <span className="shrink-0 text-right text-xs text-suave">
              {r.rpe ? `RPE ${r.rpe}` : "sin RPE"} · {kg(tonelaje(r))}
              {cargaInterna(r.rpe, doc?.duracion) !== null && (
                <span className="block text-tenue">
                  carga interna {cargaInterna(r.rpe, doc?.duracion)}
                </span>
              )}
            </span>
          ) : (
            carga && (
              <span className="shrink-0 text-xs text-acento">Registrar</span>
            )
          )}
        </button>
      </li>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Link
          href={
            params ? `/gimnasio/?division=${params.division}` : "/gimnasio/"
          }
          className="text-sm text-acento hover:underline"
        >
          ← Gimnasio
        </Link>
        {!ve && perfil ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el preparador físico, el staff, los médicos, Capitanía y
            admins.
          </p>
        ) : error && !rutina ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">
            {error}
          </p>
        ) : !rutina || !jugadores || doc === undefined || !params ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <>
            <h1 className="titulo mt-2 text-3xl text-texto">{rutina.nombre}</h1>
            <p className="etiqueta mt-1 text-acento">
              {nombreDivision(params.division)} · {fechaLarga(params.fecha)}
            </p>

            {/* Duración */}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-suave">
              Duración
              {carga ? (
                <>
                  {DURACIONES_GIMNASIO.map((d) => (
                    <Opcion
                      key={d}
                      activo={doc?.duracion === d}
                      onClick={() =>
                        cambiarDuracion(doc?.duracion === d ? null : d)
                      }
                    >
                      {d}&apos;
                    </Opcion>
                  ))}
                  <input
                    aria-label="Duración en minutos"
                    inputMode="numeric"
                    value={duracionTexto}
                    onChange={(e) =>
                      setDuracionTexto(e.target.value.replace(/\D/g, ""))
                    }
                    onBlur={() => {
                      const d = duracionTexto ? Number(duracionTexto) : null;
                      if (d !== (doc?.duracion ?? null)) cambiarDuracion(d);
                    }}
                    placeholder="min"
                    className="w-16 rounded-lg border border-borde bg-superficie px-2 py-1.5 text-center text-sm text-texto"
                  />
                </>
              ) : (
                <span className="text-texto">
                  {doc?.duracion ? `${doc.duracion}'` : "—"}
                </span>
              )}
            </div>

            {/* Resumen */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Registrados", `${resumen.jugadores}/${lista.length}`],
                [
                  "RPE promedio",
                  resumen.rpe !== null
                    ? resumen.rpe.toLocaleString("es-AR", {
                        maximumFractionDigits: 1,
                      })
                    : "—",
                ],
                ["Carga interna", resumen.cargaInterna ?? "—"],
                ["Carga total", kg(resumen.tonelaje)],
              ].map(([t, v]) => (
                <div
                  key={t}
                  className="rounded-xl border border-borde bg-superficie p-2 text-center"
                >
                  <p className="text-xs text-tenue">{t}</p>
                  <p className="titulo text-xl text-texto">{v}</p>
                </div>
              ))}
            </div>
            {error && (
              <p className="mt-3 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">
                {error}
              </p>
            )}
            {avisos.some((a) => !registros[a.jugadorId]) && (
              <p className="mt-3 rounded-xl border border-borde bg-superficie p-2 text-sm text-suave">
                ✋ Avisaron que la hicieron:{" "}
                {avisos
                  .filter((a) => !registros[a.jugadorId])
                  .map(
                    (a) =>
                      `${nombre(a.jugadorId)}${a.rpe ? ` (RPE ${a.rpe}${a.minutos ? ` · ${a.minutos}'` : ""})` : ""}`,
                  )
                  .join(", ")}
                . Ya cuentan para el objetivo; si los registrás acá, cuenta una sola vez.
              </p>
            )}

            <input
              type="search"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar por apellido, nombre o DNI"
              aria-label="Buscar jugador"
              className="mt-4 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
            />
            <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-3">
              {lista
                .filter((j) => coincideJugador(j, buscar))
                .map((j) => (
                  <Fila key={j.id} jid={j.id} />
                ))}
              {extra
                .filter((jid) => {
                  const j = jugadores?.find((x) => x.id === jid);
                  return j
                    ? coincideJugador(j, buscar)
                    : coincideJugador(
                        { id: jid, apellido: "", nombre: "" },
                        buscar,
                      );
                })
                .map((jid) => (
                  <Fila key={jid} jid={jid} />
                ))}
            </ul>
            <p className="mt-3 text-xs text-tenue">
              Se guarda al instante y lo ven los demás. Carga = series ×
              repeticiones × kg. Carga interna = RPE × duración. No se avisa a
              los jugadores.
            </p>
          </>
        )}
      </main>

      {abierto && rutina && datosSesion && (
        <Planilla
          key={abierto}
          nombre={nombre(abierto)}
          registro={registros[abierto] ?? null}
          inicial={
            registros[abierto]?.ejercicios ??
            planificado(rutina, ejercicios, rmDe(abierto))
          }
          ejercicios={ejercicios}
          duracion={doc?.duracion ?? null}
          soloLectura={!carga}
          onCerrar={() => setAbierto(null)}
          onGuardar={async (r) => {
            await guardarRegistro(datosSesion, abierto, r);
            // Ranking: suma las marcas de esta sesión (queda la mejor de la temporada)
            const j = jugadores?.find((x) => x.id === abierto);
            if (r && j) await sumarAlRanking(j, marcasDeLineas(r.ejercicios, datosSesion.fecha));
            setAbierto(null);
          }}
        />
      )}
    </div>
  );
}

// Planilla de un jugador (bottom sheet): ejercicios con series × reps × kg y RPE de la sesión
function Planilla({
  nombre,
  registro,
  inicial,
  ejercicios,
  duracion,
  soloLectura,
  onCerrar,
  onGuardar,
}: {
  nombre: string;
  registro: Registro | null;
  inicial: LineaHecha[];
  ejercicios: Ejercicio[];
  duracion: number | null;
  soloLectura: boolean;
  onCerrar: () => void;
  onGuardar: (r: Registro | null) => Promise<void>;
}) {
  const confirmar = useConfirmar();
  const [filas, setFilas] = useState(() =>
    inicial.map((l) => ({
      ...l,
      s: String(l.series),
      r: String(l.reps),
      k: l.kg !== null ? String(l.kg).replace(".", ",") : "",
    })),
  );
  const [rpe, setRpe] = useState<number | null>(registro?.rpe ?? null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  const num = (t: string) =>
    t.trim() === "" ? NaN : Number(t.trim().replace(",", "."));
  const actual: Registro = {
    rpe,
    ejercicios: filas.map((f) => ({
      ejercicioId: f.ejercicioId,
      series: num(f.s),
      reps: num(f.r),
      kg: f.k.trim() === "" ? null : num(f.k),
    })),
  };
  const valido = !validarRegistro(actual);
  const cambiar = (i: number, c: Partial<(typeof filas)[number]>) =>
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...c } : f)));

  async function guardar(r: Registro | null) {
    if (r) {
      const e = validarRegistro(r);
      if (e) return setError(e);
    }
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(r);
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  const campo =
    "rounded-lg border border-borde bg-superficie px-1 py-1.5 text-center text-sm text-texto disabled:opacity-70";
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={nombre}
    >
      <button
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/60"
      />
      <div className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-y-auto rounded-t-2xl border border-borde bg-panel p-4 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="titulo text-2xl text-texto">{nombre}</h2>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-lg px-2 text-2xl text-suave hover:bg-superficie-alta"
          >
            ×
          </button>
        </div>
        {!registro && !soloLectura && (
          <p className="text-xs text-acento">
            Completado con lo planificado: corregí lo que cambió.
          </p>
        )}

        <ul className="mt-3 space-y-2">
          {filas.map((f, i) => (
            <li
              key={i}
              className="rounded-xl border border-borde bg-superficie p-2"
            >
              <p className="truncate text-sm text-texto">
                {ejercicios.find((e) => e.id === f.ejercicioId)?.nombre ??
                  "Ejercicio borrado"}
              </p>
              <div className="mt-1 flex items-center gap-1.5 text-sm text-suave">
                <input
                  aria-label={`Series ${i + 1}`}
                  inputMode="numeric"
                  disabled={soloLectura}
                  value={f.s}
                  onChange={(e) => cambiar(i, { s: e.target.value })}
                  className={`w-11 ${campo}`}
                />
                ×
                <input
                  aria-label={`Repeticiones ${i + 1}`}
                  inputMode="numeric"
                  disabled={soloLectura}
                  value={f.r}
                  onChange={(e) => cambiar(i, { r: e.target.value })}
                  className={`w-11 ${campo}`}
                />
                ×
                <input
                  aria-label={`Kg ${i + 1}`}
                  inputMode="decimal"
                  disabled={soloLectura}
                  value={f.k}
                  onChange={(e) => cambiar(i, { k: e.target.value })}
                  placeholder="—"
                  className={`w-16 ${campo}`}
                />
                kg
              </div>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-sm text-suave">RPE de la sesión</p>
        <div className="mt-1 grid grid-cols-10 gap-1">
          {RPES.map((n) => (
            <button
              key={n}
              type="button"
              disabled={soloLectura}
              onClick={() => setRpe(rpe === n ? null : n)}
              aria-pressed={rpe === n}
              aria-label={`RPE ${n}`}
              className={`rounded-lg border py-2 text-sm ${rpe === n ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-suave">
          Carga{" "}
          {valido
            ? `${Math.round(tonelaje(actual)).toLocaleString("es-AR")} kg`
            : "—"}
          {cargaInterna(rpe, duracion) !== null &&
            ` · carga interna ${cargaInterna(rpe, duracion)}`}
        </p>

        {error && (
          <p className="mt-3 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">
            {error}
          </p>
        )}
        {!soloLectura && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={() => guardar(actual)}
              disabled={guardando}
              className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-60"
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            {registro && (
              <button
                onClick={async () => {
                  const ok = await confirmar({
                    titulo: "Borrar registro",
                    mensaje: (
                      <p>Se borra lo registrado de {nombre} en esta sesión.</p>
                    ),
                    confirmar: "Borrar",
                    peligro: true,
                  });
                  if (ok) await guardar(null);
                }}
                className="ml-auto text-sm text-red-300 hover:underline"
              >
                Borrar registro
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
