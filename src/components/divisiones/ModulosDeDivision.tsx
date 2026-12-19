"use client";

import { doc, updateDoc } from "firebase/firestore";
import { useState } from "react";

import { getDb } from "@/lib/firebase/client";
import { MODULOS_JUGADOR, moduloActivo, type ModuloJugador, type ModulosDivision } from "@/lib/modulos";

// Módulos que ve el jugador de la división (admin y Capitanía). Apagar solo los oculta al jugador: el staff, el PF y
// la nutricionista siguen cargando igual. Sin configurar: prendidos, salvo en Infantiles.
export function ModulosDeDivision({ divisionId, modulos }: { divisionId: string; modulos?: ModulosDivision }) {
  const [valores, setValores] = useState<ModulosDivision>(modulos ?? {});
  const [guardando, setGuardando] = useState<ModuloJugador | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cambiar(m: ModuloJugador, activo: boolean) {
    // Se guardan los tres, así el valor por defecto de Infantiles no cambia sin querer
    const nuevos = Object.fromEntries(MODULOS_JUGADOR.map((x) => [x.id, x.id === m ? activo : moduloActivo(divisionId, valores, x.id)]));
    setGuardando(m);
    setError(null);
    try {
      await updateDoc(doc(getDb(), "divisiones", divisionId), { modulosJugador: nuevos });
      setValores(nuevos);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(null);
    }
  }

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        {MODULOS_JUGADOR.map((m) => (
          <li key={m.id}>
            <label className="flex items-center gap-2 text-sm text-texto">
              <input
                type="checkbox"
                checked={moduloActivo(divisionId, valores, m.id)}
                disabled={guardando !== null}
                onChange={(e) => cambiar(m.id, e.target.checked)}
                className="h-4 w-4 accent-acento"
              />
              {m.texto}
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-tenue">Apagado, el jugador no lo ve en el menú ni en el Inicio. El staff, el PF y la nutricionista siguen igual.</p>
      {error && <p className="mt-1 text-sm text-red-300">{error}</p>}
    </div>
  );
}
