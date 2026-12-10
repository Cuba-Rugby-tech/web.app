"use client";

import { useEffect, useRef, useState } from "react";

import { leerFoto } from "@/components/perfil/datos";

// Foto (o iniciales) del jugador, solo lectura. Si no hay foto o no hay permiso, muestra las iniciales.
// Con `diferida`, la foto se lee recién cuando aparece en pantalla (listas largas: menos lecturas).
export function FotoJugador({
  jugadorId,
  iniciales,
  tamano = "h-16 w-16 text-xl",
  foto,
  diferida = false,
}: {
  jugadorId: string;
  iniciales: string;
  tamano?: string; // alto, ancho y tamaño de las iniciales
  foto?: string | null; // si ya se leyó afuera
  diferida?: boolean;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!diferida);
  const [leida, setLeida] = useState<string | null>(null);

  // Lista: espera a que la fila esté por entrar en pantalla (las filas ocultas nunca se leen)
  useEffect(() => {
    if (visible || !caja.current) return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    obs.observe(caja.current);
    return () => obs.disconnect();
  }, [visible]);

  useEffect(() => {
    if (foto !== undefined || !visible) return;
    let vigente = true;
    setLeida(null);
    leerFoto(jugadorId)
      .then((f) => vigente && setLeida(f))
      .catch(() => vigente && setLeida(null));
    return () => {
      vigente = false;
    };
  }, [jugadorId, foto, visible]);

  const src = foto !== undefined ? foto : leida;
  return (
    <div
      ref={caja}
      className={`${tamano} titulo flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-borde bg-superficie-alta text-suave`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL chica guardada en Firestore
        <img src={src} alt="Foto del jugador" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden>{iniciales}</span>
      )}
    </div>
  );
}
