/* eslint-disable @next/next/no-img-element -- escudos estáticos chicos (exportación estática, sin optimizar) */
import { clubDelRival, logoClub } from "@/lib/clubes";

// Escudo del club rival (clubes de la URBA). Si el rival no está en la lista, la inicial.
export function EscudoRival({ p, tam = 32 }: { p: { rivalId?: string | null; rival: string }; tam?: number }) {
  const club = clubDelRival(p);
  if (club)
    return (
      <img src={logoClub(club.id)} alt={`Escudo de ${club.nombre}`} width={tam} height={tam} className="shrink-0 object-contain" loading="lazy" />
    );
  return (
    <span
      style={{ width: tam, height: tam }}
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-borde bg-superficie text-xs font-bold text-suave"
      aria-hidden
    >
      {p.rival.trim().charAt(0).toUpperCase()}
    </span>
  );
}
