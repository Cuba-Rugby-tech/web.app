"use client";

import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { leerCitasDeTipos } from "@/components/citas/datos";
import { FormCita } from "@/components/citas/FormCita";
import { ListaCitas } from "@/components/citas/ListaCitas";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { DIAS_PASADAS, gestionaCitas, pasadasIndividuales, proximas, tiposDe, type Cita } from "@/lib/citas";
import { sumarDias } from "@/lib/gimnasio";
import { fechaLocal } from "@/lib/presentismo";

// Citas (ampliación 12/2026): el médico / kine, la nutricionista y el PF citan a un jugador o a una división.
// Cada uno ve y gestiona las de su tipo; el admin, todas. El jugador las ve en su Inicio (no se envía nada).
export default function CitasPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const [citas, setCitas] = useState<Cita[] | null>(null);
  const [pasadas, setPasadas] = useState<Cita[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);

  const cargar = useCallback(async () => {
    if (!perfil || !gestionaCitas(perfil)) return;
    try {
      const cs = await leerCitasDeTipos(tiposDe(perfil.rol), perfil.rol === "admin", perfil.rol === "at" ? (perfil.divisiones ?? []) : undefined);
      const hoy = fechaLocal();
      setCitas(proximas(cs, hoy));
      setPasadas(pasadasIndividuales(cs, hoy, sumarDias(hoy, -DIAS_PASADAS)));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [perfil]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Citas</h1>
            <p className="etiqueta mt-1 text-acento">Tests, controles y análisis</p>
          </div>
          {perfil && gestionaCitas(perfil) && !nueva && (
            <button onClick={() => setNueva(true)} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              Nueva cita
            </button>
          )}
        </div>

        {!perfil ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !gestionaCitas(perfil) ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es para el médico / kine, la nutricionista y el PF.</p>
        ) : (
          <>
            {nueva && <FormCita perfil={perfil} uid={uid} onGuardada={() => (setNueva(false), cargar())} onCancelar={() => setNueva(false)} />}
            <h2 className="etiqueta mt-8 text-tenue">Próximas</h2>
            {error ? (
              <p className="mt-3 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
            ) : citas === null ? (
              <p className="mt-3 text-tenue">Cargando…</p>
            ) : (
              <>
                <ListaCitas citas={citas} perfil={perfil} uid={uid} onCambio={cargar} />
                <h2 className="etiqueta mt-8 text-tenue">Ya pasaron · devolución (últimos {DIAS_PASADAS} días)</h2>
                <ListaCitas citas={pasadas} perfil={perfil} uid={uid} onCambio={cargar} pasadas />
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
