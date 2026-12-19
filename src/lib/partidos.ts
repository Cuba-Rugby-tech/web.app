// Partidos: tipos y cálculos puros (testeables sin Firebase). Ver docs/roadmap.md.
// Cargan el staff de la división, coordinación y admin. El jugador solo ve sus próximos partidos en el Inicio
// (agendaPartidos, ver src/lib/agenda.ts; ampliación autorizada 12/2026).

export type Condicion = "local" | "visitante";
export type EstadoPartido = "programado" | "jugado" | "suspendido";
export type Resultado = "G" | "E" | "P";

// Cargan partidos (igual que tomaLista() en firestore.rules)
// Título del partido: el local va primero ("CUBA vs. CASI" / "CASI vs. CUBA")
export const tituloPartido = (p: { condicion: "local" | "visitante"; rival: string }) =>
  p.condicion === "local" ? `CUBA vs. ${p.rival}` : `${p.rival} vs. CUBA`;

export const cargaPartidos = (p: { rol: string } | null | undefined) => !!p && ["admin", "coordinacion", "staff", "manager"].includes(p.rol);

export const ESTADOS_PARTIDO: Record<EstadoPartido, string> = {
  programado: "Programado",
  jugado: "Jugado",
  suspendido: "Suspendido",
};

// Puntos de rugby union
export const PUNTOS = { tries: 5, conversiones: 2, penales: 3, drops: 3 } as const;
export type Anotacion = keyof typeof PUNTOS;
export const ANOTACIONES: { id: Anotacion; texto: string; corto: string }[] = [
  { id: "tries", texto: "Tries", corto: "T" },
  { id: "conversiones", texto: "Conversiones", corto: "C" },
  { id: "penales", texto: "Penales", corto: "P" },
  { id: "drops", texto: "Drops", corto: "D" },
];

export const TITULARES = 15;
export const MAX_CAMISETA = 23;
export const MAX_PUNTOS = 300;

// Línea de la planilla de un jugador. Camiseta 1–15 titular, 16–23 suplente (entro = si ingresó).
export interface LineaPlanilla {
  camiseta: number;
  entro?: boolean;
  tries?: number;
  conversiones?: number;
  penales?: number;
  drops?: number;
  amarilla?: number;
  roja?: number;
  minutos?: number; // minutos jugados (los calcula el partido en vivo)
}

export type Planilla = Record<string, LineaPlanilla>; // { jugadorId: línea }

export interface Partido {
  id: string;
  divisionId: string;
  equipoId?: string | null;
  temporada: string;
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:MM
  rival: string;
  rivalId?: string | null; // club de la URBA (src/lib/clubes.ts); null = otro rival
  condicion: Condicion;
  lugar?: string | null;
  mapa?: string | null; // link de Google Maps (opcional)
  torneo?: string | null;
  estado: EstadoPartido;
  puntosFavor?: number | null;
  puntosContra?: number | null;
  planilla?: Planilla;
  reloj?: { duracion: number; marcas: number[] } | null; // partido en vivo
  bonusOfensivo?: boolean | null;
  bonusDefensivo?: boolean | null;
  formacionDe?: string | null; // partido del que se precargó la formación (null = se vació; sin campo = nunca)
}

export const esTitular = (l: LineaPlanilla) => l.camiseta <= TITULARES;
export const jugo = (l: LineaPlanilla) => esTitular(l) || l.entro === true;

export const puntosLinea = (l: LineaPlanilla) => ANOTACIONES.reduce((s, a) => s + (l[a.id] ?? 0) * PUNTOS[a.id], 0);
export const puntosPlanilla = (p: Planilla = {}) => Object.values(p).reduce((s, l) => s + puntosLinea(l), 0);

// Clave del equipo: el equipo si la división tiene equipos; si no, la división
export const claveEquipo = (p: Pick<Partido, "divisionId" | "equipoId">) => p.equipoId || p.divisionId;

export function resultado(p: Partido): Resultado | null {
  if (p.estado !== "jugado" || typeof p.puntosFavor !== "number" || typeof p.puntosContra !== "number") return null;
  return p.puntosFavor > p.puntosContra ? "G" : p.puntosFavor < p.puntosContra ? "P" : "E";
}

const entero = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export interface DatosPartido {
  fecha: string;
  hora: string;
  rival: string;
  rivalId?: string | null; // club de la URBA (src/lib/clubes.ts); null = otro rival
  condicion: Condicion;
  lugar?: string;
  mapa?: string;
  torneo?: string;
  estado: EstadoPartido;
  puntosFavor?: number | null;
  puntosContra?: number | null;
}

// Link de Google Maps (lo que da "Compartir" en Maps o la barra del navegador)
export const esLinkMapa = (u: string) =>
  /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+\/)/.test(u.trim());

export function validarPartido(d: DatosPartido): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) return "Elegí la fecha.";
  if (!/^\d{2}:\d{2}$/.test(d.hora)) return "Elegí la hora.";
  if (!d.rival.trim()) return "Escribí el rival.";
  if (d.rival.trim().length > 60) return "El rival puede tener hasta 60 caracteres.";
  if ((d.lugar ?? "").length > 80) return "El lugar puede tener hasta 80 caracteres.";
  if ((d.torneo ?? "").length > 60) return "El torneo puede tener hasta 60 caracteres.";
  const mapa = (d.mapa ?? "").trim();
  if (mapa && (mapa.length > 300 || !esLinkMapa(mapa))) return "Pegá un link de Google Maps (maps.app.goo.gl o google.com/maps).";
  if (d.estado === "jugado") {
    if (!entero(d.puntosFavor, 0, MAX_PUNTOS) || !entero(d.puntosContra, 0, MAX_PUNTOS)) return "Cargá el resultado (puntos a favor y en contra).";
  }
  return null;
}

export function validarPlanilla(p: Planilla): string | null {
  const lineas = Object.values(p);
  if (lineas.length > MAX_CAMISETA) return `La planilla puede tener hasta ${MAX_CAMISETA} jugadores.`;
  const camisetas = new Set<number>();
  for (const l of lineas) {
    if (!entero(l.camiseta, 1, MAX_CAMISETA)) return `Las camisetas van del 1 al ${MAX_CAMISETA}.`;
    if (camisetas.has(l.camiseta)) return `La camiseta ${l.camiseta} está repetida.`;
    camisetas.add(l.camiseta);
    for (const c of ["tries", "conversiones", "penales", "drops"] as const) if (l[c] !== undefined && !entero(l[c], 0, 50)) return "Revisá los números de la planilla.";
    if (l.amarilla !== undefined && !entero(l.amarilla, 0, 2)) return "Amarillas: 0 a 2.";
    if (l.roja !== undefined && !entero(l.roja, 0, 1)) return "Roja: 0 o 1.";
    if (l.minutos !== undefined && !entero(l.minutos, 0, 200)) return "Revisá los minutos jugados.";
  }
  return null;
}

// Aviso (no bloquea): los puntos de la planilla no coinciden con el resultado
export function avisoPuntos(p: Pick<Partido, "estado" | "puntosFavor" | "planilla">): string | null {
  if (p.estado !== "jugado" || typeof p.puntosFavor !== "number" || !p.planilla || !Object.keys(p.planilla).length) return null;
  const suma = puntosPlanilla(p.planilla);
  return suma === p.puntosFavor ? null : `La planilla suma ${suma} puntos y el resultado dice ${p.puntosFavor}.`;
}

const orden = (a: Partido, b: Partido) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora);

export interface ResumenEquipo {
  clave: string;
  divisionId: string;
  jugados: number;
  g: number;
  e: number;
  p: number;
  pf: number;
  pc: number;
  racha: string | null; // "3G": resultados iguales consecutivos más recientes
  ultimos: Resultado[]; // los últimos 5, del más viejo al más nuevo
  jugadosLista: Partido[]; // del más nuevo al más viejo
  proximo: Partido | null;
}

export function resumenEquipo(clave: string, partidos: Partido[], hoy: string): ResumenEquipo {
  const ps = partidos.filter((p) => claveEquipo(p) === clave).sort(orden);
  const conResultado = ps.filter((p) => resultado(p));
  const rs = conResultado.map((p) => resultado(p)!);
  let n = 0;
  for (let i = rs.length - 1; i >= 0 && rs[i] === rs[rs.length - 1]; i--) n++;
  return {
    clave,
    divisionId: ps[0]?.divisionId ?? clave,
    jugados: rs.length,
    g: rs.filter((r) => r === "G").length,
    e: rs.filter((r) => r === "E").length,
    p: rs.filter((r) => r === "P").length,
    pf: conResultado.reduce((s, p) => s + (p.puntosFavor ?? 0), 0),
    pc: conResultado.reduce((s, p) => s + (p.puntosContra ?? 0), 0),
    racha: n ? `${n}${rs[rs.length - 1]}` : null,
    ultimos: rs.slice(-5),
    jugadosLista: [...conResultado].reverse(),
    proximo: ps.find((p) => p.estado === "programado" && p.fecha >= hoy) ?? null,
  };
}

// Un resumen por equipo que tenga partidos, en el orden de las claves dadas
export function resumenPorEquipo(claves: string[], partidos: Partido[], hoy: string): ResumenEquipo[] {
  const usadas = new Set(partidos.map(claveEquipo));
  return claves.filter((c) => usadas.has(c)).map((c) => resumenEquipo(c, partidos, hoy));
}

export interface StatsJugador {
  partidos: number;
  titular: number;
  suplente: number; // ingresó desde el banco
  tries: number;
  puntos: number;
  amarillas: number;
  rojas: number;
  minutos: number | null; // null si ningún partido tiene minutos cargados
}

// Estadísticas de un jugador en los partidos jugados
export function statsJugador(partidos: Partido[], jugadorId: string): StatsJugador {
  const s: StatsJugador = { partidos: 0, titular: 0, suplente: 0, tries: 0, puntos: 0, amarillas: 0, rojas: 0, minutos: null };
  for (const p of partidos) {
    const l = p.estado === "jugado" ? p.planilla?.[jugadorId] : undefined;
    if (!l || !jugo(l)) continue;
    s.partidos++;
    if (esTitular(l)) s.titular++;
    else s.suplente++;
    s.tries += l.tries ?? 0;
    s.puntos += puntosLinea(l);
    s.amarillas += l.amarilla ?? 0;
    s.rojas += l.roja ?? 0;
    if (typeof l.minutos === "number") s.minutos = (s.minutos ?? 0) + l.minutos;
  }
  return s;
}

// ---------- Día de partido: formación ----------

export const NOMBRES_POSICION: Record<number, string> = {
  1: "Pilar izq.",
  2: "Hooker",
  3: "Pilar der.",
  4: "2ª línea",
  5: "2ª línea",
  6: "Ala",
  7: "Ala",
  8: "Octavo",
  9: "Medio scrum",
  10: "Apertura",
  11: "Wing",
  12: "Centro",
  13: "Centro",
  14: "Wing",
  15: "Fullback",
};

// Filas de la cancha, de los forwards a los backs (vista desde atrás del equipo)
export const FILAS_CANCHA: number[][] = [[1, 2, 3], [4, 5], [6, 8, 7], [9], [10], [12, 13], [11, 15, 14]];
export const BANCO = [16, 17, 18, 19, 20, 21, 22, 23];

// Pone al jugador con esa camiseta. Si la camiseta tenía otro jugador y el que entra ya tenía una,
// intercambian; si no, el anterior queda afuera. Devuelve la planilla nueva (no modifica la original).
export function asignarCamiseta(p: Planilla, jugadorId: string, camiseta: number): Planilla {
  const nueva: Planilla = { ...p };
  const anterior = Object.keys(p).find((jid) => p[jid].camiseta === camiseta && jid !== jugadorId);
  const suCamiseta = p[jugadorId]?.camiseta;
  if (anterior) {
    if (suCamiseta) nueva[anterior] = { ...p[anterior], camiseta: suCamiseta };
    else delete nueva[anterior];
  }
  nueva[jugadorId] = { ...(p[jugadorId] ?? {}), camiseta };
  return nueva;
}

export function quitarDePlanilla(p: Planilla, jugadorId: string): Planilla {
  const nueva: Planilla = { ...p };
  delete nueva[jugadorId];
  return nueva;
}

export const jugadorEnCamiseta = (p: Planilla = {}, camiseta: number) => Object.keys(p).find((jid) => p[jid].camiseta === camiseta) ?? null;

export function conteoPlanilla(p: Planilla = {}) {
  const ls = Object.values(p);
  return { titulares: ls.filter((l) => l.camiseta <= TITULARES).length, suplentes: ls.filter((l) => l.camiseta > TITULARES).length };
}

// Duración de cada tiempo por defecto: Plantel y M22 40', juveniles 35'
// Formación precargada: la última planilla del mismo equipo antes de este partido.
// Copia solo las camisetas (1–23) de los jugadores que siguen activos en la división.
export function formacionAnterior(
  partidos: Partido[],
  actual: { id?: string; divisionId: string; equipoId?: string | null; fecha: string; hora: string },
  activos: Set<string>,
): { desde: Partido; planilla: Planilla } | null {
  const cuando = (p: { fecha: string; hora: string }) => `${p.fecha} ${p.hora}`;
  const previo = partidos
    .filter(
      (p) =>
        p.id !== actual.id &&
        p.divisionId === actual.divisionId &&
        (p.equipoId ?? null) === (actual.equipoId ?? null) &&
        cuando(p) < cuando(actual) &&
        Object.keys(p.planilla ?? {}).length > 0,
    )
    .sort((a, b) => cuando(b).localeCompare(cuando(a)))[0];
  if (!previo) return null;
  const planilla: Planilla = Object.fromEntries(
    Object.entries(previo.planilla ?? {})
      .filter(([jid, l]) => activos.has(jid) && l.camiseta >= 1 && l.camiseta <= MAX_CAMISETA)
      .map(([jid, l]) => [jid, { camiseta: l.camiseta }]),
  );
  return Object.keys(planilla).length ? { desde: previo, planilla } : null;
}

export const duracionPorDefecto = (divisionId: string) => (["plantel", "m22"].includes(divisionId) ? 40 : 35);
