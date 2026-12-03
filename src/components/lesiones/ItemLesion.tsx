import { diasDe, ESTADOS, gravedad, textoContexto, textoTipo, textoZona, type EstadoLesion, type Gravedad, type Lesion } from "@/lib/lesiones";

const COLOR_ESTADO: Record<EstadoLesion, string> = {
  avisada: "bg-acento/20 text-acento",
  activa: "bg-red-500/15 text-red-300",
  alta: "bg-green-500/15 text-green-300",
};

const COLOR_GRAVEDAD: Record<Gravedad, string> = {
  leve: "text-suave",
  moderada: "text-amber-300",
  grave: "text-red-300",
};

export const fechaCorta = (f: string) => f.split("-").reverse().join("/");

export function EstadoLesionBadge({ estado }: { estado: EstadoLesion }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${COLOR_ESTADO[estado]}`}>{ESTADOS[estado]}</span>;
}

// Resumen de una lesión (lo usan la ficha, la página de Lesiones y "Mis lesiones")
export function ItemLesion({ lesion, titulo }: { lesion: Lesion; titulo?: React.ReactNode }) {
  const dias = diasDe(lesion);
  const g = dias === null ? null : gravedad(dias);
  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-texto">
          {titulo ?? textoZona(lesion)}
        </p>
        <EstadoLesionBadge estado={lesion.estado} />
      </div>
      <p className="mt-0.5 text-sm text-suave">
        {titulo ? `${textoZona(lesion)} · ` : ""}
        {[textoTipo(lesion.tipo), textoContexto(lesion.contexto)].filter(Boolean).join(" · ")} · {fechaCorta(lesion.fecha)}
        {lesion.estado === "alta" && lesion.fechaAlta && ` → ${fechaCorta(lesion.fechaAlta)}`}
      </p>
      {dias !== null && g && (
        <p className="mt-0.5 text-sm">
          <span className="text-texto">{dias} días</span> <span className={COLOR_GRAVEDAD[g]}>· {g}</span>
        </p>
      )}
      {lesion.comentario && <p className="mt-1 text-sm italic text-tenue">“{lesion.comentario}”</p>}
    </div>
  );
}
