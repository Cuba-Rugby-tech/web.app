"use client";

import { useEffect, useMemo, useState } from "react";

import { Opcion } from "@/components/lesiones/FormLesion";
import { leerJugadoresDivision } from "@/components/nutricion/datos";
import { DIVISIONES } from "@/lib/estructura";
import { coincideJugador } from "@/lib/plantel";
import { esStaff, type Jugador, type Perfil } from "@/lib/types";

// Elegir un jugador: división (las propias si es staff o manager) + buscador por nombre o DNI.
export function SelectorJugador({
  perfil,
  elegido,
  onElegir,
}: {
  perfil: Perfil;
  elegido: Jugador | null;
  onElegir: (j: Jugador | null) => void;
}) {
  const misDivisiones = useMemo(
    () => (esStaff(perfil.rol) ? DIVISIONES.filter((d) => perfil.divisiones?.includes(d.id)) : DIVISIONES),
    [perfil],
  );
  const [division, setDivision] = useState(elegido?.divisionActual ?? misDivisiones[0]?.id ?? "");
  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [buscar, setBuscar] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!division) return;
    let vivo = true;
    setJugadores(null);
    setError(null);
    leerJugadoresDivision(division)
      .then((js) => vivo && setJugadores(js))
      .catch((e) => vivo && setError((e as Error).message));
    return () => {
      vivo = false;
    };
  }, [division]);

  if (misDivisiones.length === 0)
    return <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Todavía no tenés divisiones asignadas.</p>;

  if (elegido)
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-acento px-3 py-1.5 text-sm text-texto">
          {elegido.apellido}, {elegido.nombre}
        </span>
        <button onClick={() => onElegir(null)} className="text-sm text-acento hover:underline">
          Cambiar de jugador
        </button>
      </div>
    );

  const lista = (jugadores ?? []).filter((j) => coincideJugador(j, buscar));
  return (
    <div className="mt-4">
      {misDivisiones.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {misDivisiones.map((d) => (
            <Opcion key={d.id} activo={division === d.id} onClick={() => setDivision(d.id)}>
              {d.nombre}
            </Opcion>
          ))}
        </div>
      )}
      <input
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
        placeholder="Buscar por apellido, nombre o DNI"
        aria-label="Buscar jugador"
        className="mt-3 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
      />
      {error ? (
        <p className="mt-3 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
      ) : !jugadores ? (
        <p className="mt-3 text-tenue">Cargando…</p>
      ) : lista.length === 0 ? (
        <p className="mt-3 text-sm text-tenue">No hay jugadores que coincidan.</p>
      ) : (
        <ul className="mt-3 max-h-96 overflow-y-auto rounded-2xl border border-borde bg-superficie px-3">
          {lista.map((j) => (
            <li key={j.id} className="border-t border-borde first:border-t-0">
              <button onClick={() => onElegir(j)} className="flex w-full items-center justify-between gap-2 py-2.5 text-left text-sm hover:text-acento">
                <span className="text-texto">
                  {j.apellido}, {j.nombre}
                </span>
                <span className="text-xs text-tenue">{j.puestoNombre}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
