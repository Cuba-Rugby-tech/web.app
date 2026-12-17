"use client";

/* eslint-disable @next/next/no-img-element -- escudos estáticos chicos */
import { useState } from "react";

import { buscarClubes, clubPorId, logoClub } from "@/lib/clubes";

// Rival: buscador de clubes de la URBA (con escudo). Si no está, se escribe a mano ("Otro").
export function CampoRival({
  rival,
  rivalId,
  onCambiar,
  clase,
}: {
  rival: string;
  rivalId: string | null;
  onCambiar: (rival: string, rivalId: string | null) => void;
  clase: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const club = clubPorId(rivalId);
  const opciones = abierto && !club ? buscarClubes(rival) : [];

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        {club && <img src={logoClub(club.id)} alt="" width={36} height={36} className="shrink-0 object-contain" />}
        <input
          id="p-rival"
          value={rival}
          maxLength={60}
          autoComplete="off"
          placeholder="Buscar club (CASI, SIC, Hindú…) o escribir el rival"
          onFocus={() => setAbierto(true)}
          onBlur={() => setTimeout(() => setAbierto(false), 150)}
          onChange={(e) => onCambiar(e.target.value, null)} // escribir a mano = otro rival (sin club)
          className={clase}
        />
      </div>
      {club ? (
        <p className="mt-1 text-xs text-tenue">Club de la URBA. Para cambiarlo, editá el nombre.</p>
      ) : (
        rival.trim() && opciones.length === 0 && <p className="mt-1 text-xs text-tenue">Otro rival (no está en la lista de la URBA).</p>
      )}
      {opciones.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-borde bg-panel shadow-xl">
          {opciones.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onCambiar(c.nombre, c.id);
                  setAbierto(false);
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-texto hover:bg-superficie-alta"
              >
                <img src={logoClub(c.id)} alt="" width={28} height={28} className="shrink-0 object-contain" />
                {c.nombre}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
