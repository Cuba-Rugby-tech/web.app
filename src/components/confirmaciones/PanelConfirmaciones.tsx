"use client";

import { useEffect, useMemo, useState } from "react";

import {
  actualizarLink,
  borrarRespuesta,
  buscarLink,
  escucharRespuestas,
  generarLink,
  guardarAsistencia,
  guardarKpisPartido,
  leerAsistencia,
  responder,
  sincronizarLink,
  urlDelLink,
  type Asistencia,
  type LinkDelStaff,
} from "@/components/confirmaciones/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  abierto,
  ESTADOS_CONFIRMACION,
  esInfantil,
  esperadoDelLink,
  kpisConfirmacion,
  linkDesactualizado,
  resumenConfirmaciones,
  resumenPartido,
  type EstadoConfirmacion,
  type RespuestaConfirmacion,
} from "@/lib/confirmaciones";
import { fechaLocal } from "@/lib/presentismo";
import type { Partido } from "@/lib/partidos";
import type { Jugador } from "@/lib/types";

// Día de partido · pestaña "Familias": link para que los padres confirmen si el chico juega.
// ⚠️ Regla de oro: la app NO envía nada. El staff copia el link y lo pasa a mano (por ejemplo, en el grupo de padres).

const fechaHora = (d: Date) =>
  d.toLocaleString("es-AR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" });

const ORDEN: (EstadoConfirmacion | "sin")[] = ["si", "duda", "no", "sin"];

export function PanelConfirmaciones({
  partido,
  jugadores,
  equipo,
  uid,
}: {
  partido: Partido;
  jugadores: Jugador[];
  equipo: string;
  uid: string;
}) {
  const [actual, setActual] = useState<LinkDelStaff | null | undefined>(undefined);
  const [respuestas, setRespuestas] = useState<Record<string, RespuestaConfirmacion>>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const confirmar = useConfirmar();
  // Quién vino: solo infantiles, desde el día del partido
  const conAsistencia = esInfantil(partido.divisionId) && partido.fecha <= fechaLocal();
  const [asistencia, setAsistencia] = useState<Asistencia | null | undefined>(undefined);

  // Lo que el link debería mostrar hoy (datos del partido y chicos activos de la división)
  const esperado = useMemo(() => esperadoDelLink(partido, jugadores, equipo), [partido, jugadores, equipo]);

  useEffect(() => {
    let vigente = true;
    buscarLink(partido.id, partido.divisionId)
      .then((r) => vigente && setActual(r))
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [partido.id, partido.divisionId]);

  // Si cambió el partido o la lista de chicos, se actualiza el link solo (mientras está por jugarse)
  useEffect(() => {
    if (!actual || partido.estado !== "programado" || !linkDesactualizado(actual.link, actual.mapa, esperado)) return;
    sincronizarLink(actual, esperado)
      .then(setActual)
      .catch((e) => setError(`No se pudo actualizar el link: ${(e as Error).message}`));
  }, [actual, esperado, partido.estado]);

  const token = actual?.token;
  useEffect(() => {
    if (!token) return;
    return escucharRespuestas(token, setRespuestas, (e) => setError(e.message));
  }, [token]);

  useEffect(() => {
    if (!token || !conAsistencia) return;
    leerAsistencia(token)
      .then(setAsistencia)
      .catch((e) => setError(e.message));
  }, [token, conAsistencia]);

  const url = token && typeof window !== "undefined" ? urlDelLink(token) : "";

  // jugadorId → respuesta, y quién vino (si nadie marcó todavía: los que dijeron Sí)
  const estadosPorJugador = (): Record<string, EstadoConfirmacion | undefined> =>
    actual ? Object.fromEntries(Object.keys(actual.link.chicos).map((a) => [actual.mapa[a] ?? a, respuestas[a]?.estado])) : {};
  const vinoDe = (jid: string, estado: EstadoConfirmacion | undefined) => asistencia?.vinieron[jid] ?? estado === "si";
  const vinieronAhora = () => {
    const est = estadosPorJugador();
    return Object.fromEntries(Object.entries(est).map(([jid, e]) => [jid, vinoDe(jid, e)]));
  };

  async function alternarVino(jid: string) {
    if (!token) return;
    const vinieron = vinieronAhora();
    const nueva = { vinieron: { ...vinieron, [jid]: !vinieron[jid] }, cerrada: false }; // un cambio reabre la asistencia
    setAsistencia(nueva);
    try {
      await guardarAsistencia(token, nueva);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function cerrarAsistencia() {
    if (!token) return;
    const vinieron = vinieronAhora();
    try {
      await guardarKpisPartido(partido.divisionId, partido.fecha, partido.id, resumenPartido(estadosPorJugador(), vinieron));
      await guardarAsistencia(token, { vinieron, cerrada: true });
      setAsistencia({ vinieron, cerrada: true });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function generar() {
    setOcupado(true);
    setError(null);
    try {
      setActual(await generarLink(partido, esperado, uid));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setAviso("Link copiado. Pegalo a mano en el grupo de padres.");
    } catch {
      setAviso("No se pudo copiar: seleccioná el link y copialo a mano.");
    }
  }

  async function compartir() {
    try {
      await navigator.share({ title: `Confirmar partido · ${equipo}`, url });
    } catch {
      // cancelado
    }
  }

  async function cerrarOReabrir() {
    if (!actual) return;
    const cerrar = !actual.link.cerrado;
    if (
      cerrar &&
      !(await confirmar({
        titulo: "¿Cerrar el link?",
        mensaje: "Las familias ya no van a poder responder. El staff puede seguir cargando respuestas.",
        confirmar: "Cerrar",
      }))
    )
      return;
    try {
      await actualizarLink(actual.token, { cerrado: cerrar });
      setActual({ ...actual, link: { ...actual.link, cerrado: cerrar } });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function marcar(alias: string, e: EstadoConfirmacion | null) {
    if (!token) return;
    try {
      if (e) await responder(token, alias, e, respuestas[alias]?.motivo ?? null, "staff");
      else await borrarRespuesta(token, alias);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (error && actual === undefined) return <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>;
  if (actual === undefined) return <p className="mt-4 text-tenue">Cargando…</p>;

  if (!actual) {
    return (
      <section className="mt-4 rounded-2xl border border-borde bg-superficie p-4 text-sm">
        <p className="text-texto">
          Generá un link para que las familias confirmen si el chico juega (Sí / No / En duda). Entran sin cuenta y
          pueden responder hasta 24 h antes del partido.
        </p>
        <p className="mt-2 text-tenue">La app no envía nada: el link lo pasás vos a mano.</p>
        <button
          onClick={generar}
          disabled={ocupado || partido.estado !== "programado"}
          className="mt-3 rounded-xl bg-acento px-4 py-2 font-semibold text-fondo disabled:opacity-50"
        >
          Generar link
        </button>
        {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-red-300">{error}</p>}
      </section>
    );
  }

  const { link } = actual;
  const r = resumenConfirmaciones(link.chicos, respuestas);
  const estaAbierto = abierto(link, new Date());
  const filas = Object.entries(link.chicos)
    .map(([id, n]) => ({ id, n, resp: respuestas[id] }))
    .sort(
      (a, b) =>
        ORDEN.indexOf(a.resp?.estado ?? "sin") - ORDEN.indexOf(b.resp?.estado ?? "sin") || a.n.localeCompare(b.n, "es"),
    );

  return (
    <>
      <section className="mt-4 rounded-2xl border border-borde bg-superficie p-4 text-sm">
        <p className="etiqueta text-acento">Link para las familias</p>
        <p className="mt-2 break-all rounded-lg bg-panel p-2 font-mono text-xs text-suave">{url}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={copiar} className="rounded-xl bg-acento px-3 py-1.5 font-semibold text-fondo">
            Copiar
          </button>
          {typeof navigator !== "undefined" && "share" in navigator && (
            <button onClick={compartir} className="rounded-xl border border-borde px-3 py-1.5 text-texto hover:bg-superficie-alta">
              Compartir
            </button>
          )}
          <button onClick={cerrarOReabrir} className="rounded-xl border border-borde px-3 py-1.5 text-suave hover:bg-superficie-alta">
            {link.cerrado ? "Reabrir" : "Cerrar link"}
          </button>
        </div>
        <p className={`mt-2 text-xs ${estaAbierto ? "text-tenue" : "text-red-300"}`}>
          {link.cerrado
            ? "Cerrado por el staff: las familias no pueden responder."
            : estaAbierto
              ? `Las familias responden hasta el ${fechaHora(link.cierre)} h.`
              : "Ya cerró (24 h antes del partido)."}{" "}
          La app no envía nada: pasalo a mano.
        </p>
        {aviso && <p className="mt-2 text-xs text-acento">{aviso}</p>}
      </section>

      <section className="mt-4 grid grid-cols-4 gap-2 text-center text-sm">
        {[
          ["✅ Sí", r.si],
          ["❔ En duda", r.duda],
          ["❌ No", r.no],
          ["Sin resp.", r.sinRespuesta],
        ].map(([t, n]) => (
          <div key={t} className="rounded-xl border border-borde bg-superficie p-2">
            <p className="text-xl font-bold text-texto">{n}</p>
            <p className="text-xs text-suave">{t}</p>
          </div>
        ))}
      </section>

      {conAsistencia && asistencia !== undefined && (() => {
        const rp = resumenPartido(estadosPorJugador(), vinieronAhora());
        const k = kpisConfirmacion(rp);
        return (
          <section className="mt-4 rounded-2xl border border-borde bg-superficie p-4 text-sm">
            <p className="etiqueta text-acento">¿Quién vino?</p>
            <p className="mt-2 text-texto">
              <b>{rp.vinieron}</b> vinieron · <b>{rp.bajas}</b> bajas de último momento
              {k.pctBajas !== null ? ` (${k.pctBajas}% de los Sí)` : ""} · <b>{rp.sinConfirmar}</b> vinieron sin confirmar
            </p>
            <p className="mt-1 text-xs text-tenue">
              Vienen tildados los que dijeron Sí: destildá al que faltó y tildá al que vino sin confirmar.
            </p>
            <button onClick={cerrarAsistencia} className="mt-3 rounded-xl bg-acento px-3 py-1.5 font-semibold text-fondo">
              {asistencia?.cerrada ? "Asistencia cerrada ✓ · Actualizar" : "Cerrar asistencia"}
            </button>
          </section>
        );
      })()}

      <ul className="mt-4 divide-y divide-borde rounded-2xl border border-borde bg-superficie text-sm">
        {filas.map(({ id, n, resp }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0">
              <span className="text-texto">{n}</span>
              {resp && (
                <span className="block text-xs text-tenue">
                  {ESTADOS_CONFIRMACION[resp.estado].texto}
                  {resp.motivo ? ` · ${resp.motivo}` : ""}
                  {resp.por === "staff" ? " · cargado por el staff" : ""}
                  {resp.en ? ` · ${fechaHora(resp.en)}` : ""}
                </span>
              )}
            </span>
            <span className="flex items-center gap-1">
              {conAsistencia && asistencia !== undefined && (
                <label className="mr-2 flex cursor-pointer items-center gap-1 text-xs text-suave">
                  <input
                    type="checkbox"
                    checked={vinoDe(actual.mapa[id] ?? id, resp?.estado)}
                    onChange={() => alternarVino(actual.mapa[id] ?? id)}
                    className="h-4 w-4 accent-[var(--color-acento)]"
                  />
                  Vino
                </label>
              )}
              {(["si", "duda", "no"] as const).map((e) => (
                <button
                  key={e}
                  onClick={() => marcar(id, resp?.estado === e ? null : e)}
                  title={ESTADOS_CONFIRMACION[e].texto}
                  className={`h-8 w-8 rounded-lg ${resp?.estado === e ? "bg-acento/25 ring-1 ring-acento" : "border border-borde opacity-60 hover:opacity-100"}`}
                >
                  {ESTADOS_CONFIRMACION[e].icono}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
    </>
  );
}
