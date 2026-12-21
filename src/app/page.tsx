"use client";

import Link from "next/link";

import { useAuth } from "@/components/auth/AuthProvider";
import { AgendaCitas } from "@/components/inicio/AgendaCitas";
import { AgendaPF } from "@/components/inicio/AgendaPF";
import { AlertasPF } from "@/components/inicio/AlertasPF";
import { InicioJugador } from "@/components/inicio/InicioJugador";
import { Portada } from "@/components/inicio/Portada";
import { PanelDisponibilidad } from "@/components/disponibilidad/PanelDisponibilidad";
import { Tablero } from "@/components/inicio/Tablero";
import { PanelLesiones } from "@/components/lesiones/PanelLesiones";
import { PanelTests } from "@/components/tests/PanelTests";
import { PanelGimnasio } from "@/components/gimnasio/PanelGimnasio";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { PanelNutricion } from "@/components/nutricion/PanelNutricion";
import { DIVISIONES } from "@/lib/estructura";
import { porDivision } from "@/lib/types";

// Sin sesión: portada pública. Con sesión: Inicio con el resumen de lo que cada uno puede ver
// (admin y coordinación: todas las divisiones; staff: las suyas; jugador: su agenda y sus accesos, ver InicioJugador).
export default function Inicio() {
  const sesion = useAuth();

  if (sesion.estado === "sinSesion") return <Portada />;

  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : undefined;
  const divisiones =
    perfil?.rol === "admin" || perfil?.rol === "coordinacion"
      ? DIVISIONES.map((d) => d.id)
      : porDivision(perfil?.rol)
        ? (perfil.divisiones ?? [])
        : [];

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {perfil === undefined ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : perfil === null ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Tu cuenta todavía no tiene acceso.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : perfil.rol === "jugador" ? (
          <InicioJugador perfil={perfil} />
        ) : perfil.rol === "nutricionista" ? (
          <>
            <h1 className="titulo text-4xl text-texto">Inicio</h1>
            <p className="etiqueta mt-1 text-acento">Hola, {perfil.nombre.split(" ")[0]} · Todas las divisiones</p>
            <PanelNutricion puedeEditar />
            <h2 className="etiqueta mt-8 text-tenue">Agenda</h2>
            <AgendaCitas tipo="nutricion" />
          </>
        ) : perfil.rol === "medico" || perfil.rol === "preparador" ? (
          <>
            <h1 className="titulo text-4xl text-texto">Inicio</h1>
            <p className="etiqueta mt-1 text-acento">Hola, {perfil.nombre.split(" ")[0]} · Todas las divisiones</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {perfil.rol === "medico" ? (
                <Link href="/lesiones/" className="etiqueta corte-angulo bg-acento px-6 py-3 text-fondo hover:bg-acento/90">
                  Lesiones
                </Link>
              ) : (
                <Link href="/tests/" className="etiqueta corte-angulo bg-acento px-6 py-3 text-fondo hover:bg-acento/90">
                  Tests físicos
                </Link>
              )}
              <Link href="/plantel/" className="rounded-xl border border-borde px-5 py-3 text-suave hover:bg-superficie-alta">
                Jugadores
              </Link>
            </div>
            {perfil.rol === "medico" ? (
              <>
                <h2 className="etiqueta mt-8 text-tenue">Disponibilidad</h2>
                <PanelDisponibilidad perfil={perfil} divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Lesiones</h2>
                <PanelLesiones perfil={perfil} divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Tests físicos</h2>
                <PanelTests divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Gimnasio</h2>
                <PanelGimnasio divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Agenda</h2>
                <AgendaCitas tipo="medica" />
              </>
            ) : (
              <>
                <h2 className="etiqueta mt-8 text-tenue">Agenda</h2>
                <AgendaPF />
                <h2 className="etiqueta mt-8 text-tenue">Alertas</h2>
                <AlertasPF />
                <h2 className="etiqueta mt-8 text-tenue">Disponibilidad</h2>
                <PanelDisponibilidad perfil={perfil} divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Tests físicos</h2>
                <PanelTests divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Gimnasio</h2>
                <PanelGimnasio divisiones={DIVISIONES.map((d) => d.id)} />
              </>
            )}
          </>
        ) : divisiones.length === 0 ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Todavía no tenés divisiones asignadas. Pedile a un admin que te las asigne.
          </p>
        ) : (
          <Tablero perfil={perfil} divisiones={divisiones} />
        )}
      </main>
    </div>
  );
}
