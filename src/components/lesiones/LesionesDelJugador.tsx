"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { leerLesionesDeJugador } from "@/components/lesiones/datos";
import { ItemLesion } from "@/components/lesiones/ItemLesion";
import { diasDe, gestionaLesiones, ordenarLesiones, type Lesion } from "@/lib/lesiones";
import type { Perfil } from "@/lib/types";

// Historial de lesiones en la ficha del jugador (staff, médico, coordinación y admin; el AT, solo lectura)
export function LesionesDelJugador({ perfil, jugadorId }: { perfil: Perfil; jugadorId: string }) {
  const [lesiones, setLesiones] = useState<Lesion[] | null>(null);
  const [error, setError] = useState(false);
  const edita = gestionaLesiones(perfil);

  useEffect(() => {
    let vigente = true;
    setLesiones(null);
    leerLesionesDeJugador(perfil, jugadorId)
      .then((ls) => vigente && setLesiones(ordenarLesiones(ls)))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [perfil, jugadorId]);

  const dias = (lesiones ?? []).reduce((s, l) => s + (diasDe(l) ?? 0), 0);

  return (
    <section className="mt-6">
      <div className="flex items-center justify-between border-b border-borde pb-1">
        <h3 className="text-sm font-semibold text-acento">Lesiones</h3>
        {edita && (
          <Link href={`/lesiones/?jugador=${jugadorId}`} className="text-xs text-acento hover:underline">
            + Registrar
          </Link>
        )}
      </div>
      {error ? (
        <p className="mt-2 text-sm text-red-400">No se pudieron cargar las lesiones.</p>
      ) : !lesiones ? (
        <p className="mt-2 text-sm text-tenue">Cargando…</p>
      ) : lesiones.length === 0 ? (
        <p className="mt-2 text-sm text-suave">Sin lesiones registradas.</p>
      ) : (
        <>
          <p className="mt-2 text-xs text-tenue">
            {lesiones.length} {lesiones.length === 1 ? "lesión" : "lesiones"} · {dias} días de baja en total
          </p>
          <ul className="mt-2 space-y-3">
            {lesiones.map((l) => (
              <li key={l.id}>
                <ItemLesion lesion={l} />
              </li>
            ))}
          </ul>
          {edita && (
            <Link href="/lesiones/" className="mt-2 inline-block text-xs text-acento hover:underline">
              Editar en Lesiones →
            </Link>
          )}
        </>
      )}
    </section>
  );
}
