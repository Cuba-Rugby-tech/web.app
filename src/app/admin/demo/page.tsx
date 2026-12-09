"use client";

import { useEffect, useState } from "react";

import { useAuth, useVerComo } from "@/components/auth/AuthProvider";
import { borrarDemo, cargarDemo, demoCargada } from "@/components/demo/datos";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { JUGADORES_DEMO } from "@/lib/demo";

// Demo (solo admins): dos jugadores ficticios de Plantel con datos en todos los módulos, para mostrar la app.
// Todo lo que carga se borra con "Borrar demo". No tienen email ni celular: no se envía nada (regla de oro).

export default function DemoPage() {
  const { perfilReal } = useVerComo();
  const sesion = useAuth();
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const esAdmin = perfilReal?.rol === "admin";
  const confirmar = useConfirmar();
  const [cargada, setCargada] = useState<boolean | null>(null);
  const [paso, setPaso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (esAdmin) demoCargada().then(setCargada).catch((e) => setError((e as Error).message));
  }, [esAdmin]);

  async function ejecutar(accion: "cargar" | "borrar") {
    const ok = await confirmar(
      accion === "cargar"
        ? {
            titulo: "Cargar demo",
            mensaje: "Se crean 2 jugadores demo en Plantel con datos en todos los módulos. Los KPIs de Plantel los incluyen hasta que borres la demo.",
            confirmar: "Cargar",
          }
        : { titulo: "Borrar demo", mensaje: "Se borran los 2 jugadores demo y todo lo que se les cargó.", confirmar: "Borrar", peligro: true },
    );
    if (!ok) return;
    setError(null);
    try {
      await (accion === "cargar" ? cargarDemo : borrarDemo)(uid, setPaso);
      setCargada(accion === "cargar");
    } catch (e) {
      setError(`Se cortó en "${paso ?? "…"}": ${(e as Error).message}. Podés volver a intentar.`);
      setCargada(await demoCargada().catch(() => null));
    } finally {
      setPaso(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Demo</h1>
        {perfilReal && !esAdmin ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es solo para admins.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave">
              Dos jugadores ficticios de Plantel con datos en todos los módulos, para mostrar la app. Todo queda marcado como
              demo y se borra con un botón. No tienen email ni celular: no se envía nada.
            </p>

            <ul className="mt-4 space-y-2">
              {JUGADORES_DEMO.map((j) => (
                <li key={j.id} className="rounded-2xl border border-borde bg-superficie p-3 text-sm">
                  <span className="font-semibold text-texto">
                    {j.apellido}, {j.nombre}
                  </span>
                  <span className="text-suave"> · {j.puestoNombre} · Plantel</span>
                </li>
              ))}
            </ul>

            <h2 className="etiqueta mt-6 text-tenue">Qué se carga</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-suave">
              <li>Presentismo de las últimas 8 semanas, según los horarios de Plantel. Las sesiones que no existían se crean con el lugar marcado {"\"(DEMO)\""}.</li>
              <li>Lesiones: una con alta (Sebastián) y una activa (Diego, tobillo), con notas médicas.</li>
              <li>Apto médico, y peso y altura de los últimos 4 meses.</li>
              <li>Tests físicos: 2 jornadas (Yo-Yo, sprint 10 m, CMJ, sentadilla y banca).</li>
              <li>Gimnasio: una rutina individual para cada uno y 6 sesiones registradas.</li>
              <li>Partidos: 2 partidos jugados contra rivales {"\"DEMO · …\""}, con tries, penales y tarjetas.</li>
            </ul>
            <p className="mt-3 text-sm text-suave">
              Para verlos como jugador: Admin → Ver como → Jugador → buscá {"\"Demo\""}.
            </p>

            {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {cargada === null ? (
                <p className="text-sm text-tenue">Cargando…</p>
              ) : paso ? (
                <p className="text-sm text-acento">Trabajando: {paso}…</p>
              ) : cargada || error ? (
                <>
                  {cargada && <span className="text-sm text-green-300">✓ La demo está cargada</span>}
                  <button onClick={() => ejecutar("borrar")} className="etiqueta rounded-lg border border-red-400/50 px-4 py-2 text-red-300 hover:bg-red-500/10">
                    Borrar demo
                  </button>
                </>
              ) : (
                <button onClick={() => ejecutar("cargar")} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
                  Cargar demo
                </button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
