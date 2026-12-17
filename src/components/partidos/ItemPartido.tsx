import { EscudosPartido } from "@/components/partidos/EscudoRival";
import { resultado, tituloPartido, type Partido, type Resultado } from "@/lib/partidos";

// Fila de un partido (fixture o resultado) y pastilla G/E/P.

export const fechaPartido = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
};

const COLOR: Record<Resultado, string> = {
  G: "bg-green-500/20 text-green-300",
  E: "bg-superficie-alta text-suave",
  P: "bg-red-500/20 text-red-300",
};

export function PastillaResultado({ r }: { r: Resultado }) {
  return <span className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold ${COLOR[r]}`}>{r}</span>;
}

export function ItemPartido({ p, equipo, onClick }: { p: Partido; equipo?: string; onClick?: () => void }) {
  const r = resultado(p);
  const contenido = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        <EscudosPartido p={p} tam={28} />
        <span className="min-w-0">
          <span className="block truncate text-texto">{tituloPartido(p)}</span>
          <span className="block truncate text-xs text-tenue">
            {fechaPartido(p.fecha)} · {p.hora}
            {equipo ? ` · ${equipo}` : ""}
            {p.torneo ? ` · ${p.torneo}` : ""}
          </span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {r ? (
          <>
            <span className="text-sm text-texto">
              {p.puntosFavor}–{p.puntosContra}
            </span>
            <PastillaResultado r={r} />
          </>
        ) : p.estado === "suspendido" ? (
          <span className="text-xs text-amber-300">Suspendido</span>
        ) : (
          <span className="text-xs text-suave">{p.condicion === "local" ? "Local" : "Visitante"}</span>
        )}
      </span>
    </>
  );
  const clase = "flex w-full items-center justify-between gap-3 py-2 text-left text-sm";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${clase} hover:bg-superficie-alta`}>
      {contenido}
    </button>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}
