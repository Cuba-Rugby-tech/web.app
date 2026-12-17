"use client";

import { useEffect, useMemo, useState } from "react";

import {
  actualizarLink,
  borrarRespuesta,
  buscarLink,
  crearLink,
  escucharRespuestas,
  guardarMapa,
  responder,
  type LinkDelStaff,
} from "@/components/confirmaciones/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  abierto,
  chicosDelLink,
  cierreDe,
  ESTADOS_CONFIRMACION,
  linkDesactualizado,
  nombreCorto,
  nuevoToken,
  resumenConfirmaciones,
  type EstadoConfirmacion,
  type RespuestaConfirmacion,
} from "@/lib/confirmaciones";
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

  // Lo que el link debería mostrar hoy (datos del partido y chicos activos de la división)
  const esperado = useMemo(
    () => ({
      equipo,
      partido: {
        fecha: partido.fecha,
        hora: partido.hora,
        rival: partido.rival,
        condicion: partido.condicion,
        lugar: partido.lugar ?? null,
        torneo: partido.torneo ?? null,
      },
      cierre: cierreDe(partido.fecha, partido.hora),
      nombres: Object.fromEntries(jugadores.map((j) => [j.id, nombreCorto(j.nombre, j.apellido)])),
    }),
    [partido, jugadores, equipo],
  );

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
    const { nombres, ...datos } = esperado;
    const { chicos, mapa } = chicosDelLink(nombres, actual.mapa);
    const cambios = { ...datos, chicos };
    // Primero el mapa: así el staff siempre puede ubicar a cada alias
    guardarMapa(actual.token, mapa)
      .then(() => actualizarLink(actual.token, cambios))
      .then(() => setActual({ token: actual.token, link: { ...actual.link, ...cambios }, mapa }))
      .catch((e) => setError(`No se pudo actualizar el link: ${(e as Error).message}`));
  }, [actual, esperado, partido.estado]);

  const token = actual?.token;
  useEffect(() => {
    if (!token) return;
    return escucharRespuestas(token, setRespuestas, (e) => setError(e.message));
  }, [token]);

  const url = token && typeof window !== "undefined" ? `${window.location.origin}/confirmar/?t=${token}` : "";

  async function generar() {
    setOcupado(true);
    setError(null);
    try {
      const t = nuevoToken();
      const { nombres, ...datos } = esperado;
      const { chicos, mapa } = chicosDelLink(nombres, {});
      const link = { partidoId: partido.id, divisionId: partido.divisionId, temporada: partido.temporada, ...datos, chicos };
      await crearLink(t, link, mapa, uid);
      setActual({ token: t, link: { ...link, cerrado: false }, mapa });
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
            <span className="flex gap-1">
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
