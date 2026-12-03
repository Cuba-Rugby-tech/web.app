import { ESTADOS_DISPONIBILIDAD, type EstadoApto, type EstadoDisponibilidad } from "@/lib/disponibilidad";

// Semáforo de disponibilidad (🟢 🟡 🔴 ⚪ ⛔). Dato de salud: solo para quienes gestionan lesiones.

const COLOR: Record<EstadoDisponibilidad, string> = {
  disponible: "bg-green-500/15 text-green-300",
  recuperacion: "bg-amber-400/15 text-amber-200",
  lesionado: "bg-red-500/15 text-red-300",
  revisar: "bg-superficie-alta text-suave",
  noApto: "bg-red-500/15 text-red-300",
};

export function Semaforo({ estado, conTexto = false }: { estado: EstadoDisponibilidad; conTexto?: boolean }) {
  const e = ESTADOS_DISPONIBILIDAD[estado];
  if (!conTexto)
    return (
      <span title={`${e.texto}: ${e.ayuda}`} aria-label={e.texto} className="shrink-0 text-xs">
        {e.emoji}
      </span>
    );
  return (
    <span title={e.ayuda} className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${COLOR[estado]}`}>
      {e.emoji} {e.texto}
    </span>
  );
}

export const TEXTO_APTO: Record<EstadoApto, string> = {
  vigente: "Vigente",
  porVencer: "Vence pronto",
  vencido: "Vencido",
  sinCargar: "Sin cargar",
};

export const COLOR_APTO: Record<EstadoApto, string> = {
  vigente: "text-green-300",
  porVencer: "text-amber-300",
  vencido: "text-red-300",
  sinCargar: "text-tenue",
};
