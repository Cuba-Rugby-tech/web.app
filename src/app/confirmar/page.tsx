"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import { leerLink, leerRespuesta, responder } from "@/components/confirmaciones/datos";
import { TituloConEscudos } from "@/components/partidos/EscudoRival";
import { fechaPartido } from "@/components/partidos/ItemPartido";
import {
  abierto,
  ESTADOS_CONFIRMACION,
  MOTIVO_MAX,
  type EstadoConfirmacion,
  type LinkConfirmacion,
  type RespuestaConfirmacion,
} from "@/lib/confirmaciones";
import { esLinkMapa } from "@/lib/partidos";
import { normalizarBusqueda } from "@/lib/plantel";

// Confirmación de partido para las familias: entran SIN login con el link que el staff pasó a mano.
// Eligen a su hijo y responden Sí / No / En duda hasta 24 h antes. ⚠️ Regla de oro: no se envía nada.

const CLAVE_CHICO = "r360-confirmar-chico";

const fechaHora = (d: Date) =>
  d.toLocaleString("es-AR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" });

export default function ConfirmarPage() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [link, setLink] = useState<LinkConfirmacion | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [chico, setChico] = useState<string | null>(null);
  const [actual, setActual] = useState<RespuestaConfirmacion | null | undefined>(undefined);
  const [estado, setEstado] = useState<EstadoConfirmacion | null>(null);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    setToken(t && /^[A-Za-z0-9]{24,}$/.test(t) ? t : null);
  }, []);

  useEffect(() => {
    if (!token) return;
    leerLink(token)
      .then((l) => {
        setLink(l);
        try {
          const guardado = localStorage.getItem(CLAVE_CHICO);
          if (l && guardado && l.chicos[guardado]) setChico(guardado);
        } catch {
          // sin almacenamiento: se elige de nuevo
        }
      })
      .catch(() => setLink(null));
  }, [token]);

  useEffect(() => {
    if (!token || !chico) return;
    setActual(undefined);
    setListo(false);
    leerRespuesta(token, chico)
      .then((r) => {
        setActual(r);
        setEstado(r?.estado ?? null);
        setMotivo(r?.motivo ?? "");
      })
      .catch(() => setActual(null));
  }, [token, chico]);

  const lista = useMemo(() => {
    if (!link) return [];
    const q = normalizarBusqueda(busqueda);
    return Object.entries(link.chicos)
      .filter(([, n]) => !q || normalizarBusqueda(n).includes(q))
      .sort(([, a], [, b]) => a.localeCompare(b, "es"));
  }, [link, busqueda]);

  const elegir = (id: string | null) => {
    setChico(id);
    setError(null);
    try {
      if (id) localStorage.setItem(CLAVE_CHICO, id);
      else localStorage.removeItem(CLAVE_CHICO);
    } catch {
      // sin almacenamiento
    }
  };

  async function guardar() {
    if (!token || !chico || !estado) return;
    setGuardando(true);
    setError(null);
    try {
      await responder(token, chico, estado, motivo, "familia");
      setActual({ estado, motivo: estado === "si" ? null : motivo.trim() || null, por: "familia", en: new Date() });
      setListo(true);
    } catch {
      setError("No se pudo guardar. Puede que ya haya cerrado la confirmación: hablá con el staff.");
    } finally {
      setGuardando(false);
    }
  }

  let contenido: React.ReactNode;
  if (token === undefined || (token && link === undefined)) {
    contenido = <p className="mt-6 text-tenue">Cargando…</p>;
  } else if (!token || !link) {
    contenido = <p className="mt-6 text-suave">El link no es válido. Pedile al staff el link de la convocatoria.</p>;
  } else {
    const c = link.citacion;
    const estaAbierto = abierto(link, new Date());
    contenido = (
      <>
        <section className="mt-6 rounded-2xl border border-borde bg-superficie p-4">
          <p className="etiqueta text-acento">Convocatoria {link.division}</p>
          <p className="titulo mt-1 text-2xl text-texto">{fechaPartido(c.fecha)}</p>
          <p className="mt-1 text-texto">
            Citación: <b>{c.hora} h</b>
            {c.lugar ? ` · ${c.lugar}` : ""}
          </p>
          {link.partidos.length > 0 && (
            <ul className="mt-3 space-y-2 border-t border-borde pt-3 text-sm">
              {link.partidos.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 text-texto">
                    <TituloConEscudos p={p} tam={22} cortar />
                  </span>
                  <span className="shrink-0 text-xs text-suave">
                    {p.equipo ? `${p.equipo} · ` : ""}
                    {p.hora}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {c.mapa && esLinkMapa(c.mapa) && (
            <a
              href={c.mapa}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block rounded-xl border border-acento px-3 py-1.5 text-sm text-acento hover:bg-acento/10"
            >
              Cómo llegar 📍
            </a>
          )}
          <p className={`mt-2 text-xs ${estaAbierto ? "text-tenue" : "text-red-300"}`}>
            {estaAbierto
              ? `Podés responder hasta el ${fechaHora(link.cierre)} h.`
              : "La confirmación ya cerró. Si hay un cambio, avisale al staff."}
          </p>
        </section>

        {!chico ? (
          <section className="mt-5">
            <p className="text-sm text-suave">¿Quién es tu hijo/a?</p>
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre"
              className="mt-2 w-full rounded-xl border border-borde bg-panel px-3 py-2 text-texto placeholder:text-tenue"
            />
            <ul className="mt-3 grid gap-2">
              {lista.map(([id, n]) => (
                <li key={id}>
                  <button
                    onClick={() => elegir(id)}
                    className="w-full truncate rounded-xl border border-borde bg-superficie px-3 py-2.5 text-left text-texto hover:bg-superficie-alta"
                  >
                    {n}
                  </button>
                </li>
              ))}
            </ul>
            {lista.length === 0 && <p className="mt-3 text-sm text-tenue">No hay nadie con ese nombre.</p>}
          </section>
        ) : (
          <section className="mt-5 rounded-2xl border border-borde bg-superficie p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="titulo text-xl text-texto">{link.chicos[chico]}</p>
              <button onClick={() => elegir(null)} className="text-sm text-acento hover:underline">
                Cambiar
              </button>
            </div>

            {actual === undefined ? (
              <p className="mt-3 text-tenue">Cargando…</p>
            ) : (
              <>
                {actual && (
                  <p className="mt-2 text-sm text-suave">
                    Respuesta actual: {ESTADOS_CONFIRMACION[actual.estado].icono} {ESTADOS_CONFIRMACION[actual.estado].texto}
                    {actual.motivo ? ` (${actual.motivo})` : ""}
                  </p>
                )}
                {listo ? (
                  <p className="mt-4 rounded-xl bg-acento/15 p-3 text-sm text-texto">¡Gracias! Quedó registrado.</p>
                ) : estaAbierto ? (
                  <>
                    <p className="mt-4 text-sm text-suave">¿Viene a la convocatoria?</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(Object.keys(ESTADOS_CONFIRMACION) as EstadoConfirmacion[]).map((e) => (
                        <button
                          key={e}
                          onClick={() => setEstado(e)}
                          className={`rounded-xl px-2 py-3 text-sm ${estado === e ? "bg-acento text-fondo" : "border border-borde text-texto hover:bg-superficie-alta"}`}
                        >
                          <span className="block text-lg">{ESTADOS_CONFIRMACION[e].icono}</span>
                          {ESTADOS_CONFIRMACION[e].texto}
                        </button>
                      ))}
                    </div>
                    {estado && estado !== "si" && (
                      <input
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value.slice(0, MOTIVO_MAX))}
                        placeholder="Motivo (opcional)"
                        className="mt-3 w-full rounded-xl border border-borde bg-panel px-3 py-2 text-texto placeholder:text-tenue"
                      />
                    )}
                    <button
                      onClick={guardar}
                      disabled={!estado || guardando}
                      className="mt-4 w-full rounded-xl bg-acento py-3 font-semibold text-fondo disabled:opacity-50"
                    >
                      {guardando ? "Guardando…" : "Confirmar"}
                    </button>
                  </>
                ) : null}
              </>
            )}
          </section>
        )}
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-fondo px-4 py-8">
      <div className="flex items-center gap-3">
        <Image src="/brand/r360-icono.svg" alt="R-360" width={40} height={40} />
        <h1 className="titulo text-3xl text-texto">Convocatoria</h1>
      </div>
      {contenido}
      {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
    </main>
  );
}
