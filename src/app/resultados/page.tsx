"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import { fechaPartido } from "@/components/partidos/ItemPartido";
import { TituloConEscudos } from "@/components/partidos/EscudoRival";
import { escucharResultados } from "@/components/resultados/datos";
import { reloj as textoReloj, TEXTO_EVENTO, tiempoDeJuego } from "@/lib/partidoVivo";
import {
  fasePublica,
  LARGO_TOKEN_RESULTADOS,
  ordenPublico,
  type FasePublica,
  type LinkResultados,
  type PartidoPublico,
} from "@/lib/resultados";

// Resultados en vivo para las familias: entran SIN login con el link que el staff pasó a mano.
// Ven el marcador, el reloj y las anotaciones de los partidos del día de la división, sin nombres de jugadores.
// ⚠️ Regla de oro: la app no envía nada.

const ICONO: Record<string, string> = { tries: "🏉", conversiones: "🎯", penales: "🥅", drops: "🦶" };

export default function ResultadosPage() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [link, setLink] = useState<LinkResultados | null | undefined>(undefined);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    setToken(t && new RegExp(`^[A-Za-z0-9]{${LARGO_TOKEN_RESULTADOS},}$`).test(t) ? t : null);
  }, []);

  useEffect(() => {
    if (!token) return;
    return escucharResultados(token, setLink, () => setLink(null));
  }, [token]);

  const hayJuego = !!link && Object.values(link.partidos).some((p) => fasePublica(p) === "jugando");
  useEffect(() => {
    if (!hayJuego) return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hayJuego]);

  let contenido: React.ReactNode;
  if (token === undefined || (token && link === undefined)) {
    contenido = <p className="mt-6 text-tenue">Cargando…</p>;
  } else if (!token || !link) {
    contenido = <p className="mt-6 text-suave">El link no es válido. Pedile al staff el link de resultados.</p>;
  } else {
    const partidos = ordenPublico(link.partidos);
    contenido = (
      <>
        <p className="etiqueta mt-6 text-acento">{link.division}</p>
        <p className="titulo mt-1 text-2xl text-texto">{fechaPartido(link.fecha)}</p>
        {partidos.length === 0 ? (
          <p className="mt-4 text-sm text-suave">No hay partidos cargados para este día.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {partidos.map(([id, p]) => (
              <li key={id}>
                <Tarjeta p={p} ahora={ahora} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-xs text-tenue">Se actualiza solo mientras el staff carga el partido. No hace falta recargar.</p>
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-fondo px-4 py-8">
      <div className="flex items-center gap-3">
        <Image src="/brand/r360-icono.svg" alt="R-360" width={40} height={40} />
        <h1 className="titulo text-3xl text-texto">Resultados</h1>
      </div>
      {contenido}
    </main>
  );
}

const TEXTO_FASE: Record<FasePublica, string> = {
  porJugar: "Por jugar",
  jugando: "En vivo",
  entretiempo: "Entretiempo",
  final: "Final",
  suspendido: "Suspendido",
};

function Tarjeta({ p, ahora }: { p: PartidoPublico; ahora: number }) {
  const [abierto, setAbierto] = useState(false);
  const fase = fasePublica(p);
  const juego = tiempoDeJuego(p.reloj, ahora);
  const conMarcador = p.favor != null && p.contra != null;
  // El marcador va en el mismo orden que el título: el local primero
  const [izq, der] = p.condicion === "local" ? [p.favor, p.contra] : [p.contra, p.favor];
  const nombreCuba = p.equipo ? `CUBA ${p.equipo}` : "CUBA";

  return (
    <section className="rounded-2xl border border-borde bg-superficie p-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-suave">
          {p.equipo ? `${p.equipo} · ` : ""}
          {p.hora} h{p.torneo ? ` · ${p.torneo}` : ""}
        </span>
        <span
          className={`etiqueta shrink-0 rounded-full px-2 py-0.5 ${
            fase === "jugando" ? "bg-red-500/20 text-red-300" : fase === "final" ? "bg-acento/15 text-acento" : "text-tenue"
          }`}
        >
          {fase === "jugando" ? `● ${juego.periodo}T ${textoReloj(juego.ms)}` : TEXTO_FASE[fase]}
        </span>
      </div>
      <div className="mt-2 text-texto">
        <TituloConEscudos p={p} tam={26} cortar />
      </div>
      {conMarcador && (
        <p className="titulo mt-2 text-center text-4xl text-texto">
          {izq} <span className="text-tenue">–</span> {der}
        </p>
      )}
      {p.anotaciones.length > 0 && (
        <>
          <button onClick={() => setAbierto(!abierto)} className="mt-2 text-xs text-acento hover:underline">
            {abierto ? "Ocultar minuto a minuto" : "Ver minuto a minuto"}
          </button>
          {abierto && (
            <ul className="mt-2 border-t border-borde pt-2 text-sm">
              {[...p.anotaciones].reverse().map((a, i) => (
                <li key={i} className="flex items-center gap-3 py-1">
                  <span className="w-9 shrink-0 text-right text-suave">{a.minuto}&apos;</span>
                  <span className="shrink-0">{ICONO[a.tipo]}</span>
                  <span className={a.equipo === "rival" ? "text-tenue" : "text-texto"}>
                    {TEXTO_EVENTO[a.tipo]} · {a.equipo === "rival" ? p.rival : nombreCuba}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
