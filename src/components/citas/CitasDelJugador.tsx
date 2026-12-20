"use client";

import { useCallback, useEffect, useState } from "react";

import { leerCitasDelJugador } from "@/components/citas/datos";
import { FormCita } from "@/components/citas/FormCita";
import { ListaCitas } from "@/components/citas/ListaCitas";
import { proximas, tiposDe, type Cita } from "@/lib/citas";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador, Perfil } from "@/lib/types";

// Ficha: próximas citas del jugador (las suyas y las de su división) de los tipos que gestiona el perfil
export function CitasDelJugador({ perfil, uid, jugador }: { perfil: Perfil; uid: string; jugador: Jugador }) {
  const [citas, setCitas] = useState<Cita[] | null>(null);
  const [error, setError] = useState(false);
  const [nueva, setNueva] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const cs = await leerCitasDelJugador(jugador.id, jugador.divisionActual, tiposDe(perfil.rol), perfil.rol === "admin", perfil.rol === "at");
      setCitas(proximas(cs, fechaLocal()));
    } catch {
      setError(true);
    }
  }, [jugador.id, jugador.divisionActual, perfil.rol]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <section className="mt-6">
      <div className="flex items-center justify-between gap-3 border-b border-borde pb-1">
        <h3 className="text-sm font-semibold text-acento">Próximas citas</h3>
        {!nueva && (
          <button onClick={() => setNueva(true)} className="text-sm text-acento hover:underline">
            + Citar
          </button>
        )}
      </div>
      {nueva && <FormCita perfil={perfil} uid={uid} jugador={jugador} onGuardada={() => (setNueva(false), cargar())} onCancelar={() => setNueva(false)} />}
      {error ? (
        <p className="mt-3 text-sm text-red-400">No se pudieron cargar las citas.</p>
      ) : citas === null ? (
        <p className="mt-3 text-sm text-tenue">Cargando…</p>
      ) : (
        <ListaCitas citas={citas} perfil={perfil} uid={uid} onCambio={cargar} />
      )}
    </section>
  );
}
