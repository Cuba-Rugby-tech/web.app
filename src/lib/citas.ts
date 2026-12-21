// Citas (ampliación autorizada 12/2026): el médico / kine, la nutricionista o el PF citan a un jugador o a toda
// una división (un test, un análisis, un control). El jugador la ve en su Inicio; la app no envía nada (regla de oro).
// Cada tipo lo gestiona (ve, carga, edita y borra) su rol y el admin. Funciones puras: ver firestore.rules (citas).

export type TipoCita = "test" | "medica" | "nutricion" | "video";

export const TIPOS_CITA: { id: TipoCita; texto: string; rol: string; icono: string }[] = [
  { id: "test", texto: "Test físico", rol: "preparador", icono: "⏱️" },
  { id: "medica", texto: "Control médico / análisis", rol: "medico", icono: "🩺" },
  { id: "nutricion", texto: "Control nutricional", rol: "nutricionista", icono: "🥗" },
  { id: "video", texto: "Análisis de video", rol: "at", icono: "🎥" }, // el AT, solo sus divisiones
];

export const MAX_LUGAR = 60;
export const MAX_NOTA = 100;
export const MAX_DEVOLUCION = 300;
export const MAX_NOTA_PRIVADA = 1000; // comentario privado del profesional (citas/{id}/privado/nota)
export const DIAS_DEVOLUCION = 7; // la cita con devolución sigue en el Inicio del jugador estos días después
export const DIAS_PASADAS = 14; // el profesional ve las citas individuales de estos días para escribir la devolución

// Documento citas/{id}. jugadorId null = toda la división.
export interface Cita {
  id: string;
  tipo: TipoCita;
  divisionId: string;
  jugadorId: string | null;
  jugadorNombre: string | null; // "Apellido, Nombre" para listar sin leer la ficha
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:MM
  lugar: string;
  nota: string;
  creadaPorNombre?: string | null; // quién citó (se guarda al crear; el jugador no lee usuarios)
  // Devolución (ampliación 12/2026): texto corto del profesional después de la cita, solo en citas individuales.
  // El jugador la ve al entrar; no se le avisa (regla de oro).
  devolucion?: string | null;
}

export type DatosCita = Omit<Cita, "id">;

export const textoTipo = (t: TipoCita) => TIPOS_CITA.find((x) => x.id === t)?.texto ?? t;
export const rolTipo = (t: TipoCita) => ({ test: "PF", medica: "Médico / kine", nutricion: "Nutricionista", video: "AT" })[t] ?? "";
export const iconoTipo = (t: TipoCita) => TIPOS_CITA.find((x) => x.id === t)?.icono ?? "📌";

// Tipos que gestiona un rol (igual que gestionaCita() en firestore.rules)
export function tiposDe(rol: string | undefined): TipoCita[] {
  if (rol === "admin") return TIPOS_CITA.map((t) => t.id);
  return TIPOS_CITA.filter((t) => t.rol === rol).map((t) => t.id);
}

export const gestionaCitas = (p: { rol: string } | null | undefined) => tiposDe(p?.rol).length > 0;

export function validarCita(c: DatosCita, hoy: string): string | null {
  if (!TIPOS_CITA.some((t) => t.id === c.tipo)) return "Elegí el tipo.";
  if (!c.divisionId) return "Elegí la división.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha)) return "Elegí la fecha.";
  if (c.fecha < hoy) return "La fecha no puede ser pasada.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.hora)) return "Hora inválida (HH:MM).";
  if (!c.lugar.trim()) return "Escribí el lugar.";
  if (c.lugar.trim().length > MAX_LUGAR) return `El lugar puede tener hasta ${MAX_LUGAR} caracteres.`;
  if (c.nota.trim().length > MAX_NOTA) return `La nota puede tener hasta ${MAX_NOTA} caracteres.`;
  return null;
}

// Próximas (desde hoy), por fecha y hora
export const proximas = <T extends Pick<Cita, "fecha" | "hora">>(cs: T[], hoy: string) =>
  cs.filter((c) => c.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));

// Las individuales de los últimos `DIAS_PASADAS` días (para escribir la devolución), la más reciente primero
export function pasadasIndividuales<T extends Pick<Cita, "fecha" | "hora" | "jugadorId">>(cs: T[], hoy: string, desde: string): T[] {
  return cs
    .filter((c) => c.jugadorId != null && c.fecha < hoy && c.fecha >= desde)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hora.localeCompare(a.hora));
}

// Agenda del Inicio del profesional: las individuales de los últimos `DIAS_PASADAS` días que todavía no tienen devolución
export const sinDevolucion = <T extends Pick<Cita, "fecha" | "hora" | "jugadorId" | "devolucion">>(cs: T[], hoy: string, desde: string): T[] =>
  pasadasIndividuales(cs, hoy, desde).filter((c) => !c.devolucion?.trim());

export function validarDevolucion(texto: string): string | null {
  return texto.trim().length > MAX_DEVOLUCION ? `La devolución puede tener hasta ${MAX_DEVOLUCION} caracteres.` : null;
}

export function validarNotaPrivada(texto: string): string | null {
  return texto.trim().length > MAX_NOTA_PRIVADA ? `El comentario puede tener hasta ${MAX_NOTA_PRIVADA} caracteres.` : null;
}
