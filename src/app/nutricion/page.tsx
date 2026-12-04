"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerJugador } from "@/components/nutricion/datos";
import { ResumenNutricion } from "@/components/nutricion/ResumenNutricion";
import { SelectorJugador } from "@/components/nutricion/SelectorJugador";
import { cargaNutricion, veNutricion } from "@/lib/nutricion";
import type { Jugador } from "@/lib/types";

// Nutrición · Resumen: la vista común de todos los perfiles. El jugador ve el suyo; el staff y manager de su
// división, PF, médico / kine, Capitanía, nutricionista y admin eligen un jugador. Es dato de salud.

export default function NutricionPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const cargando = sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando");
  const esJugador = perfil?.rol === "jugador";
  const [jugador, setJugador] = useState<Jugador | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!esJugador || !perfil?.jugadorId) return;
    leerJugador(perfil.jugadorId)
      .then((j) => (j ? setJugador(j) : setError("No encontramos tu ficha.")))
      .catch((e) => setError((e as Error).message));
  }, [esJugador, perfil?.jugadorId]);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Nutrición</h1>
            <p className="etiqueta mt-1 text-acento">Resumen</p>
          </div>
          {perfil && cargaNutricion(perfil) && (
            <Link href="/nutricion/ficha/" className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              Ficha nutricional
            </Link>
          )}
          {esJugador && (
            <Link href="/nutricion/registro/" className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              Cargar agua y peso
            </Link>
          )}
        </div>

        {cargando ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !perfil || (!esJugador && !veNutricion(perfil)) ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el jugador, su staff, PF, médico / kine, nutricionista, Capitanía y admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : esJugador ? (
          error ? (
            <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
          ) : jugador ? (
            <ResumenNutricion jugador={jugador} propio />
          ) : (
            <p className="mt-6 text-tenue">Cargando…</p>
          )
        ) : (
          <>
            <SelectorJugador perfil={perfil} elegido={jugador} onElegir={setJugador} />
            {jugador && <ResumenNutricion jugador={jugador} />}
          </>
        )}
      </main>
    </div>
  );
}
