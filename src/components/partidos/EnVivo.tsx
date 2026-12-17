"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Opcion } from "@/components/lesiones/FormLesion";
import {
  agregarEvento,
  borrarEvento,
  cerrarPartido,
  escucharEventos,
  guardarReloj,
} from "@/components/partidos/datos";
import { publicarPartido } from "@/components/resultados/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  amarillasActivas,
  bonus,
  DURACIONES,
  enCancha,
  estadoReloj,
  marcador,
  MINUTOS_AMARILLA,
  reloj as textoReloj,
  TEXTO_EVENTO,
  tiempoDeJuego,
  TIEMPOS,
  type Evento,
  type Lado,
  type TipoEvento,
} from "@/lib/partidoVivo";
import { duracionPorDefecto, type Partido } from "@/lib/partidos";
import { partidoPublico } from "@/lib/resultados";

// Partido en vivo: reloj, eventos de los dos equipos, tarjetas, cambios y lesión. Al final se cierra el partido
// (resultado, planilla, minutos jugados y bonus URBA). Varias personas pueden cargar a la vez (tiempo real).
// Regla de oro: nada se envía a los jugadores.

const ANOTACIONES: TipoEvento[] = ["tries", "conversiones", "penales", "drops"];
const ICONO: Record<TipoEvento, string> = {
  tries: "🏉",
  conversiones: "🎯",
  penales: "🥅",
  drops: "🦶",
  amarilla: "🟨",
  roja: "🟥",
  cambio: "🔄",
  lesion: "🩹",
};

const CLAVE_RELOJ = "r360-reloj";

interface Pendiente {
  tipo: TipoEvento;
  sale?: string; // cambio: ya se eligió quién sale
}

export function EnVivo({
  partido,
  nombre,
  nombrePropio,
  nombreEquipo,
  uid,
}: {
  partido: Partido;
  nombre: (jugadorId: string) => string;
  nombrePropio: string;
  nombreEquipo: (id: string | null | undefined) => string | undefined;
  uid: string;
}) {
  const confirmar = useConfirmar();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [duracion, setDuracion] = useState(
    partido.reloj?.duracion ?? duracionPorDefecto(partido.divisionId),
  );
  const [error, setError] = useState<string | null>(null);
  const [verVa, setVerVa] = useState(true); // reloj grande: lo que va (true) o lo que falta
  const [lesion, setLesion] = useState<string | null>(null); // jugador con lesión recién marcada

  useEffect(
    () =>
      escucharEventos(
        partido.id,
        partido.divisionId,
        (es) => {
          setEventos(es);
          setCargoEventos(true);
        },
        (e) => setError(e.message),
      ),
    [partido.id, partido.divisionId],
  );

  // Resultados en vivo para las familias: si la división generó el link del día, se publica la copia sin nombres
  const [cargoEventos, setCargoEventos] = useState(false);
  useEffect(() => setCargoEventos(false), [partido.id]);
  useEffect(() => {
    if (!cargoEventos) return;
    publicarPartido(partido.divisionId, partido.fecha, partido.id, partidoPublico(partido, nombreEquipo, eventos)).catch(
      () => {}, // no frena la carga del partido; el link se actualiza en el próximo cambio
    );
  }, [cargoEventos, eventos, partido, nombreEquipo]);

  const r = partido.reloj ?? null;
  const { estado, periodo } = estadoReloj(r);
  useEffect(() => {
    try {
      if (localStorage.getItem(CLAVE_RELOJ) === "falta") setVerVa(false);
    } catch {}
  }, []);
  useEffect(() => {
    if (estado !== "jugando") return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [estado]);

  const juego = tiempoDeJuego(r, ahora);
  const m = marcador(eventos);
  const planilla = partido.planilla ?? {};
  const cancha = enCancha(planilla, eventos);
  const amarillas = amarillasActivas(eventos, juego.minuto);
  const cerrado = partido.estado === "jugado";
  // Reloj doble: lo que va y lo que falta. Tocándolo se elige cuál se ve grande (lo recuerda cada celular).
  const totalMs = (r?.duracion ?? duracion) * 60000;
  const pasado = estado !== "previa" && juego.ms > totalMs;
  const va = estado === "previa" ? "--:--" : textoReloj(juego.ms);
  const falta = pasado
    ? `+${textoReloj(juego.ms - totalMs)}`
    : `faltan ${textoReloj(totalMs - juego.ms)}`;
  const grande = pasado || verVa ? va : textoReloj(totalMs - juego.ms);
  const chico = pasado ? falta : verVa ? falta : `va ${va}`;
  function invertirReloj() {
    setVerVa(!verVa);
    try {
      localStorage.setItem(CLAVE_RELOJ, verVa ? "falta" : "va");
    } catch {}
  }

  async function hacer(f: () => Promise<unknown>) {
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
    }
  }

  const registrar = (
    tipo: TipoEvento,
    equipo: Lado,
    jugadorId?: string,
    entraId?: string,
  ) => {
    const t = tiempoDeJuego(r, Date.now());
    return hacer(() =>
      agregarEvento(
        partido,
        {
          tipo,
          equipo,
          jugadorId,
          entraId,
          periodo: t.periodo,
          minuto: t.minuto,
        },
        uid,
      ),
    );
  };

  async function marcarReloj() {
    const marcas = [...(r?.marcas ?? [])];
    if (estado === "jugando" && periodo === TIEMPOS) {
      const ok = await confirmar({
        titulo: "Fin del partido",
        mensaje: <p>Se detiene el reloj. Después podés cerrar el partido.</p>,
        confirmar: "Terminar",
      });
      if (!ok) return;
    }
    marcas.push(Date.now());
    await hacer(() =>
      guardarReloj(partido.id, { duracion: r?.duracion ?? duracion, marcas }),
    );
  }

  async function deshacerReloj() {
    if (!r?.marcas.length) return;
    const ok = await confirmar({
      titulo: "Deshacer",
      mensaje: <p>Se borra la última marca del reloj.</p>,
      confirmar: "Deshacer",
    });
    if (ok)
      await hacer(() =>
        guardarReloj(partido.id, {
          duracion: r.duracion,
          marcas: r.marcas.slice(0, -1),
        }),
      );
  }

  async function cerrar() {
    const b = bonus(m);
    const ok = await confirmar({
      titulo: "Cerrar partido",
      mensaje: (
        <p>
          Resultado {m.propio}–{m.rival}
          {b.ofensivo ? " · bonus ofensivo" : ""}
          {b.defensivo ? " · bonus defensivo" : ""}. Se completa la planilla
          (tries, puntos, tarjetas, quién entró y minutos jugados) y el partido
          queda como jugado.
        </p>
      ),
      confirmar: "Cerrar partido",
    });
    if (ok) await hacer(() => cerrarPartido(partido, eventos));
  }

  async function borrar(e: Evento) {
    const ok = await confirmar({
      titulo: "Borrar evento",
      mensaje: (
        <p>
          {TEXTO_EVENTO[e.tipo]}{" "}
          {e.equipo === "rival"
            ? "del rival"
            : e.jugadorId
              ? `de ${nombre(e.jugadorId)}`
              : ""}{" "}
          ({e.minuto}&apos;).
        </p>
      ),
      confirmar: "Borrar",
      peligro: true,
    });
    if (ok) await hacer(() => borrarEvento(partido.id, e.id));
  }

  // Candidatos para el evento pendiente
  const candidatos = !pendiente
    ? []
    : pendiente.tipo === "cambio" && pendiente.sale
      ? Object.keys(planilla).filter(
          (jid) =>
            !cancha.has(jid) &&
            !eventos.some((e) => e.tipo === "roja" && e.jugadorId === jid),
        )
      : [...cancha];
  candidatos.sort(
    (a, b) => (planilla[a]?.camiseta ?? 99) - (planilla[b]?.camiseta ?? 99),
  );

  async function elegir(jid: string) {
    if (!pendiente) return;
    if (pendiente.tipo === "cambio" && !pendiente.sale)
      return setPendiente({ ...pendiente, sale: jid });
    const p = pendiente;
    setPendiente(null);
    if (p.tipo === "cambio") await registrar("cambio", "propio", p.sale, jid);
    else await registrar(p.tipo, "propio", jid);
    if (p.tipo === "lesion") setLesion(jid);
  }

  const etiquetaPeriodo =
    estado === "previa"
      ? "Sin empezar"
      : estado === "entretiempo"
        ? "Entretiempo"
        : estado === "terminado"
          ? "Final"
          : `${periodo}T`;
  const textoBoton =
    estado === "previa"
      ? "Empezar 1T"
      : estado === "entretiempo"
        ? `Empezar ${periodo + 1}T`
        : estado === "jugando"
          ? periodo === TIEMPOS
            ? "Fin del partido"
            : `Fin del ${periodo}T`
          : null;

  return (
    <div className="mt-4">
      {/* Marcador y reloj */}
      <section className="rounded-2xl border border-borde bg-superficie p-4 text-center">
        <div className="flex items-center justify-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-tenue">{nombrePropio}</p>
            <p className="titulo text-5xl text-texto">{m.propio}</p>
          </div>
          <button
            type="button"
            onClick={invertirReloj}
            aria-label="Cambiar reloj"
            title="Tocá para ver grande lo que va o lo que falta"
            className="rounded-xl px-2 py-1 hover:bg-superficie-alta"
          >
            <p
              className={`titulo text-3xl ${pasado ? "text-amber-300" : "text-acento"}`}
            >
              {grande}
            </p>
            <p
              className={`text-xs ${pasado ? "text-amber-300" : "text-suave"}`}
            >
              {chico}
            </p>
            <p className="etiqueta text-xs text-tenue">{etiquetaPeriodo}</p>
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-tenue">{partido.rival}</p>
            <p className="titulo text-5xl text-texto">{m.rival}</p>
          </div>
        </div>
        <p className="mt-1 text-xs text-suave">
          Tries {m.triesPropio}–{m.triesRival}
          {bonus(m).ofensivo && " · bonus ofensivo"}
          {bonus(m).defensivo && " · bonus defensivo"}
        </p>

        {!cerrado && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {estado === "previa" && (
              <span className="flex flex-wrap items-center gap-1">
                {DURACIONES.map((d) => (
                  <Opcion
                    key={d}
                    activo={duracion === d}
                    onClick={() => setDuracion(d)}
                  >
                    {d}&apos;
                  </Opcion>
                ))}
              </span>
            )}
            {textoBoton && (
              <button
                onClick={marcarReloj}
                className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90"
              >
                {textoBoton}
              </button>
            )}
            {estado === "terminado" && (
              <button
                onClick={cerrar}
                className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90"
              >
                Cerrar partido
              </button>
            )}
            {!!r?.marcas.length && (
              <button
                onClick={deshacerReloj}
                className="text-xs text-suave hover:underline"
              >
                Deshacer reloj
              </button>
            )}
          </div>
        )}
        {cerrado && (
          <p className="mt-3 text-sm text-green-300">
            ✓ Partido cerrado: resultado y planilla guardados.
          </p>
        )}
      </section>

      {error && (
        <p className="mt-3 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">
          {error}
        </p>
      )}
      {amarillas.length > 0 && (
        <p className="mt-3 rounded-xl bg-amber-400/10 p-2 text-sm text-amber-200">
          🟨 Afuera:{" "}
          {amarillas
            .map((a) => `${nombre(a.jugadorId)} (vuelve al ${a.vuelve}')`)
            .join(", ")}{" "}
          · {MINUTOS_AMARILLA}&apos; por amarilla
        </p>
      )}
      {lesion && (
        <p className="mt-3 rounded-xl bg-superficie p-2 text-sm text-suave">
          🩹 Lesión de {nombre(lesion)}:{" "}
          <Link
            href={`/lesiones/?jugador=${lesion}&contexto=partido`}
            target="_blank"
            className="text-acento hover:underline"
          >
            registrarla →
          </Link>{" "}
          <button
            onClick={() => setLesion(null)}
            className="text-tenue hover:underline"
          >
            (ocultar)
          </button>
        </p>
      )}

      {/* Botones de eventos */}
      {!cerrado && (
        <>
          <h3 className="etiqueta mt-4 text-tenue">{nombrePropio}</h3>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {ANOTACIONES.map((t) => (
              <Boton
                key={t}
                onClick={() => setPendiente({ tipo: t })}
                icono={ICONO[t]}
                texto={TEXTO_EVENTO[t]}
              />
            ))}
            {(["amarilla", "roja", "cambio", "lesion"] as TipoEvento[]).map(
              (t) => (
                <Boton
                  key={t}
                  onClick={() => setPendiente({ tipo: t })}
                  icono={ICONO[t]}
                  texto={TEXTO_EVENTO[t]}
                />
              ),
            )}
          </div>
          <h3 className="etiqueta mt-4 text-tenue">{partido.rival}</h3>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {ANOTACIONES.map((t) => (
              <Boton
                key={t}
                onClick={() => registrar(t, "rival")}
                icono={ICONO[t]}
                texto={TEXTO_EVENTO[t]}
                rival
              />
            ))}
          </div>
        </>
      )}

      {/* Minuto a minuto */}
      <h3 className="etiqueta mt-6 text-tenue">Minuto a minuto</h3>
      {eventos.length === 0 ? (
        <p className="mt-2 text-sm text-suave">Todavía no hay eventos.</p>
      ) : (
        <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-3">
          {[...eventos]
            .sort(
              (a, b) =>
                b.minuto - a.minuto || (b.momento ?? 0) - (a.momento ?? 0),
            )
            .map((e) => (
              <li
                key={e.id}
                className="flex items-center gap-3 border-t border-borde py-2 text-sm first:border-t-0"
              >
                <span className="w-9 shrink-0 text-right text-suave">
                  {e.minuto}&apos;
                </span>
                <span className="shrink-0">{ICONO[e.tipo]}</span>
                <span
                  className={`min-w-0 flex-1 truncate ${e.equipo === "rival" ? "text-tenue" : "text-texto"}`}
                >
                  {TEXTO_EVENTO[e.tipo]}
                  {e.equipo === "rival"
                    ? ` · ${partido.rival}`
                    : e.tipo === "cambio"
                      ? ` · sale ${e.jugadorId ? nombre(e.jugadorId) : "?"}, entra ${e.entraId ? nombre(e.entraId) : "?"}`
                      : e.jugadorId
                        ? ` · ${nombre(e.jugadorId)}`
                        : ""}
                </span>
                {!cerrado && (
                  <button
                    onClick={() => borrar(e)}
                    aria-label="Borrar evento"
                    className="shrink-0 px-1 text-tenue hover:text-red-300"
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
        </ul>
      )}

      {/* Elegir jugador */}
      {pendiente && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={TEXTO_EVENTO[pendiente.tipo]}
        >
          <button
            aria-label="Cerrar"
            onClick={() => setPendiente(null)}
            className="absolute inset-0 bg-black/60"
          />
          <div className="relative max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-borde bg-panel p-4 sm:rounded-2xl">
            <div className="flex items-start justify-between">
              <h2 className="titulo text-2xl text-texto">
                {ICONO[pendiente.tipo]} {TEXTO_EVENTO[pendiente.tipo]}
              </h2>
              <button
                onClick={() => setPendiente(null)}
                aria-label="Cerrar"
                className="rounded-lg px-2 text-2xl text-suave hover:bg-superficie-alta"
              >
                ×
              </button>
            </div>
            <p className="text-sm text-acento">
              {pendiente.tipo === "cambio"
                ? pendiente.sale
                  ? `Sale ${nombre(pendiente.sale)} · ¿quién entra?`
                  : "¿Quién sale?"
                : "¿Quién?"}{" "}
              · {juego.minuto}&apos;
            </p>
            {candidatos.length === 0 ? (
              <p className="mt-3 text-sm text-suave">
                No hay jugadores para elegir. Armá la planilla en Formación.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {candidatos.map((jid) => (
                  <button
                    key={jid}
                    onClick={() => elegir(jid)}
                    className="flex flex-col items-center gap-1 rounded-xl border border-borde bg-superficie p-2 hover:bg-superficie-alta"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-acento text-sm font-bold text-fondo">
                      {planilla[jid]?.camiseta}
                    </span>
                    <span className="w-full truncate text-center text-xs text-texto">
                      {nombre(jid)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Boton({
  onClick,
  icono,
  texto,
  rival = false,
}: {
  onClick: () => void;
  icono: string;
  texto: string;
  rival?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 rounded-xl border py-3 text-xs ${
        rival
          ? "border-borde text-suave hover:bg-superficie-alta"
          : "border-acento/40 bg-acento/10 text-texto hover:bg-acento/20"
      }`}
    >
      <span className="text-xl">{icono}</span>
      {texto}
    </button>
  );
}
