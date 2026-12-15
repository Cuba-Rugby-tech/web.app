"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerJugador } from "@/components/nutricion/datos";
import { FichaNutricional } from "@/components/nutricion/FichaNutricional";
import { ResumenNutricion } from "@/components/nutricion/ResumenNutricion";
import { SelectorJugador } from "@/components/nutricion/SelectorJugador";
import { Opcion } from "@/components/lesiones/FormLesion";
import { cargaNutricion, veNutricion } from "@/lib/nutricion";
import type { Jugador } from "@/lib/types";

// Nutrición: primero se elige el jugador y después la sección, como en Tests físicos.
//  - Resumen: la vista común de todos los perfiles. El jugador ve el suyo; el staff y manager de su división, PF,
//    médico / kine, Capitanía, nutricionista y admin eligen un jugador. Es dato de salud.
//  - Ficha clínica (nutricionista y admin): objetivos y controles de consultorio.
//  - Generador de plan: próximamente.
// El muro de comidas y las alertas de actualización son de todos los jugadores: van en el Inicio de la nutricionista.

type Vista = "resumen" | "ficha";

export default function NutricionPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const cargando = sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando");
  const esJugador = perfil?.rol === "jugador";
  const [jugador, setJugador] = useState<Jugador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("resumen");
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const carga = !!perfil && cargaNutricion(perfil);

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
            <p className="etiqueta mt-1 text-acento">
              {jugador && !esJugador ? `${jugador.apellido}, ${jugador.nombre} · ` : ""}
              {vista === "ficha" ? "Ficha clínica" : "Resumen"}
            </p>
          </div>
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
            {jugador && carga && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Opcion activo={vista === "resumen"} onClick={() => setVista("resumen")}>
                  Resumen
                </Opcion>
                <Opcion activo={vista === "ficha"} onClick={() => setVista("ficha")}>
                  Ficha clínica
                </Opcion>
                <span className="cursor-default rounded-full border border-borde px-3 py-1.5 text-sm text-tenue" title="Próximamente">
                  Generador de plan · Pronto
                </span>
              </div>
            )}
            {jugador &&
              (carga && vista === "ficha" ? (
                <FichaNutricional key={jugador.id} jugador={jugador} uid={uid} />
              ) : (
                <ResumenNutricion key={jugador.id} jugador={jugador} />
              ))}
          </>
        )}
      </main>
    </div>
  );
}
