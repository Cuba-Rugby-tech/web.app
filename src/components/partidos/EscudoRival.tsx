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

// Título con el escudo al lado de cada club, el local primero: [CUBA] CUBA vs. CASI [CASI] / [CASI] CASI vs. CUBA [CUBA].
// El nombre del rival se corta con "…" si no entra; los escudos quedan siempre visibles.
export function TituloConEscudos({
  p,
  tam = 32,
  cortar = false,
}: {
  p: { rivalId?: string | null; rival: string; condicion: "local" | "visitante" };
  tam?: number;
  cortar?: boolean; // lista: el nombre largo se corta con "…"; títulos: pasa a otra línea
}) {
  const largo = "min-w-0 truncate";
  const cuba = { nombre: "CUBA", escudo: <img src="/brand/cuba-escudo.png" alt="Escudo del CUBA" width={tam} height={tam} className="shrink-0 object-contain" style={{ width: tam, height: tam }} /> };
  const rival = { nombre: p.rival, escudo: <EscudoRival p={p} tam={tam} /> };
  const [a, b] = p.condicion === "local" ? [cuba, rival] : [rival, cuba];
  // Títulos: texto corrido, que pasa de línea entre palabras, con los escudos alineados al texto
  if (!cortar)
    return (
      <span>
        <span className="mr-2 inline-block align-middle">{a.escudo}</span>
        {a.nombre} vs. {b.nombre}
        <span className="ml-2 inline-block align-middle">{b.escudo}</span>
      </span>
    );
  return (
    <span className="flex min-w-0 items-center gap-2">
      {a.escudo}
      <span className={a === rival ? largo : "shrink-0"}>{a.nombre}</span>
      <span className="shrink-0">vs.</span>
      <span className={b === rival ? largo : "shrink-0"}>{b.nombre}</span>
      {b.escudo}
    </span>
  );
}
