"use client";

import { useState } from "react";

import { asegurarLink, urlDelLink } from "@/components/confirmaciones/datos";
import { esperadoDelLink } from "@/lib/confirmaciones";
import type { Partido } from "@/lib/partidos";
import type { Jugador } from "@/lib/types";

// Atajo desde el panel del partido: genera (o actualiza) el link de la CONVOCATORIA de ese día (toda la división,
// todos los partidos del día) y lo copia. ⚠️ Regla de oro: la app no envía nada; el staff lo pega a mano.
export function BotonLinkFamilias({
  partido,
  partidosDelDia,
  jugadores,
  nombreEquipo,
  division,
  uid,
}: {
  partido: Partido;
  partidosDelDia: Partido[];
  jugadores: Jugador[];
  nombreEquipo: (id: string | null | undefined) => string | undefined;
  division: string;
  uid: string;
}) {
  const [estado, setEstado] = useState<"listo" | "ocupado" | "copiado" | "error">("listo");
  const [url, setUrl] = useState<string | null>(null);

  async function obtener() {
    setEstado("ocupado");
    try {
      const { token } = await asegurarLink(
        partido.divisionId,
        partido.fecha,
        partidosDelDia,
        esperadoDelLink(partidosDelDia, nombreEquipo, jugadores, division),
        uid,
      );
      const u = urlDelLink(token);
      setUrl(u);
      try {
        await navigator.clipboard.writeText(u);
        setEstado("copiado");
      } catch {
        setEstado("listo"); // se muestra el link para copiarlo a mano
      }
    } catch {
      setEstado("error");
    }
  }

  return (
    <>
      <button
        onClick={obtener}
        disabled={estado === "ocupado"}
        className="etiqueta corte-angulo mt-3 inline-block border border-acento px-4 py-2 text-acento hover:bg-acento/10 disabled:opacity-50"
      >
        {estado === "ocupado" ? "Generando…" : estado === "copiado" ? "Link copiado ✓" : "Link familias"}
      </button>
      {url && <p className="mt-2 basis-full break-all text-xs text-tenue">{url} · pegalo a mano en el grupo de padres</p>}
      {estado === "error" && <p className="mt-2 basis-full text-xs text-red-300">No se pudo generar el link.</p>}
    </>
  );
}
