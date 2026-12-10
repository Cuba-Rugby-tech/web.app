"use client";

import { useEffect, useState } from "react";

import { leerFoto } from "@/components/perfil/datos";

// Foto (o iniciales) del jugador, solo lectura. Si no hay foto o no hay permiso, muestra las iniciales.
export function FotoJugador({
  jugadorId,
  iniciales,
  tamano = "h-16 w-16",
  foto,
}: {
  jugadorId: string;
  iniciales: string;
  tamano?: string;
  foto?: string | null; // si ya se leyó afuera
}) {
  const [leida, setLeida] = useState<string | null>(null);

  useEffect(() => {
    if (foto !== undefined) return;
    let vigente = true;
    setLeida(null);
    leerFoto(jugadorId)
      .then((f) => vigente && setLeida(f))
      .catch(() => vigente && setLeida(null));
    return () => {
      vigente = false;
    };
  }, [jugadorId, foto]);

  const src = foto !== undefined ? foto : leida;
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- data URL chica guardada en Firestore
    <img
      src={src}
      alt="Foto del jugador"
      className={`${tamano} shrink-0 rounded-full border border-borde object-cover`}
    />
  ) : (
    <div
      aria-hidden
      className={`${tamano} titulo flex shrink-0 items-center justify-center rounded-full border border-borde bg-superficie-alta text-xl text-suave`}
    >
      {iniciales}
    </div>
  );
}
