"use client";

import Link from "next/link";

import { useAuth } from "@/components/auth/AuthProvider";
import { Portada } from "@/components/inicio/Portada";
import { AsistenciaDelJugador } from "@/components/presentismo/AsistenciaDelJugador";
import { PanelDisponibilidad } from "@/components/disponibilidad/PanelDisponibilidad";
import { Tablero } from "@/components/inicio/Tablero";
import { PanelLesiones } from "@/components/lesiones/PanelLesiones";
import { PanelTests } from "@/components/tests/PanelTests";
import { PanelGimnasio } from "@/components/gimnasio/PanelGimnasio";
import { PanelMediciones } from "@/components/mediciones/PanelMediciones";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { DIVISIONES } from "@/lib/estructura";
import { porDivision } from "@/lib/types";

// Sin sesión: portada pública. Con sesión: Inicio con el resumen de lo que cada uno puede ver
// (admin y coordinación: todas las divisiones; staff: las suyas; jugador: acceso a dar el presente).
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
          <>
            <h1 className="titulo text-4xl text-texto">Inicio</h1>
            <p className="etiqueta mt-1 text-acento">Hola, {perfil.nombre.split(" ")[0]}</p>
            <Link
              href="/presentismo/qr/"
              className="etiqueta corte-angulo mt-6 inline-block bg-acento px-6 py-3 text-fondo hover:bg-acento/90"
            >
              Dar el presente
            </Link>
            {perfil.jugadorId && (
              <section className="mt-6 max-w-xl rounded-2xl border border-borde bg-superficie p-5">
                <h2 className="etiqueta text-tenue">Tu asistencia</h2>
                <AsistenciaDelJugador jugadorId={perfil.jugadorId} />
              </section>
            )}
            <section className="mt-3 max-w-xl rounded-2xl border border-borde bg-superficie p-5">
              <h2 className="etiqueta text-tenue">Lesiones</h2>
              <p className="mt-2 text-sm text-suave">¿Te lesionaste? Avisalo en cualquier momento; lo revisa tu staff o el médico.</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Link href="/lesiones/mias/?avisar=1" className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
                  🩹 Avisar una lesión
                </Link>
                <Link href="/lesiones/mias/" className="text-sm text-acento hover:underline">
                  Ver mis lesiones →
                </Link>
              </div>
            </section>
            <section className="mt-3 max-w-xl rounded-2xl border border-borde bg-superficie p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="etiqueta text-tenue">Tus tests físicos</h2>
                <Link href="/tests/mios/" className="text-sm text-acento hover:underline">
                  Ver todos →
                </Link>
              </div>
              <p className="mt-2 text-sm text-suave">Tus resultados, cómo cambiaron y el estándar de tu división.</p>
            </section>
            <section className="mt-3 max-w-xl rounded-2xl border border-borde bg-superficie p-5">
              <h2 className="etiqueta text-tenue">Gimnasio</h2>
              <p className="mt-2 text-sm text-suave">Tus rutinas y el aviso de cada sesión que hacés.</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Link href="/gimnasio/mio/" className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
                  ✓ Avisar una sesión
                </Link>
                <Link href="/gimnasio/mio/" className="text-sm text-acento hover:underline">
                  Ver mis rutinas →
                </Link>
              </div>
            </section>
            <section className="mt-3 max-w-xl rounded-2xl border border-borde bg-superficie p-5">
              <h2 className="etiqueta text-tenue">Nutrición</h2>
              <p className="mt-2 text-sm text-suave">Tu resumen, el agua que tomás y tu peso en casa.</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Link href="/nutricion/registro/" className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
                  💧 Cargar agua
                </Link>
                <Link href="/nutricion/" className="text-sm text-acento hover:underline">
                  Ver mi resumen →
                </Link>
              </div>
            </section>
          </>
        ) : perfil.rol === "nutricionista" ? (
          <>
            <h1 className="titulo text-4xl text-texto">Inicio</h1>
            <p className="etiqueta mt-1 text-acento">Hola, {perfil.nombre.split(" ")[0]} · Todas las divisiones</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/nutricion/ficha/" className="etiqueta corte-angulo bg-acento px-6 py-3 text-fondo hover:bg-acento/90">
                Ficha nutricional
              </Link>
              <Link href="/nutricion/" className="rounded-xl border border-borde px-5 py-3 text-suave hover:bg-superficie-alta">
                Resumen por jugador
              </Link>
            </div>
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
                <PanelDisponibilidad divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Lesiones</h2>
                <PanelLesiones perfil={perfil} divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Tests físicos</h2>
                <PanelTests divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Gimnasio</h2>
                <PanelGimnasio divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Peso y altura</h2>
                <PanelMediciones divisiones={DIVISIONES.map((d) => d.id)} />
              </>
            ) : (
              <>
                <h2 className="etiqueta mt-8 text-tenue">Disponibilidad</h2>
                <PanelDisponibilidad divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Tests físicos</h2>
                <PanelTests divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Gimnasio</h2>
                <PanelGimnasio divisiones={DIVISIONES.map((d) => d.id)} />
                <h2 className="etiqueta mt-8 text-tenue">Peso y altura</h2>
                <PanelMediciones divisiones={DIVISIONES.map((d) => d.id)} />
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
