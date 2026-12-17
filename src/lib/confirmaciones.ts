// Confirmación de partido por las familias (rugby infantil; sirve para cualquier división).
// El staff genera un link secreto por partido y lo pasa A MANO (la app no envía nada: regla de oro).
// Los padres entran sin login, eligen a su hijo y responden Sí / No / En duda hasta 24 h antes.

export type EstadoConfirmacion = "si" | "no" | "duda";

export const ESTADOS_CONFIRMACION: Record<EstadoConfirmacion, { texto: string; icono: string }> = {
  si: { texto: "Sí, juega", icono: "✅" },
  duda: { texto: "En duda", icono: "❔" },
  no: { texto: "No puede", icono: "❌" },
};

export const MOTIVO_MAX = 100;
export const HORAS_CIERRE = 24;
export const LARGO_TOKEN = 24;

export interface DatosLink {
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:MM
  rival: string;
  rivalId?: string | null; // club de la URBA (para el escudo)
  condicion: "local" | "visitante";
  lugar: string | null;
  mapa?: string | null; // link de Google Maps
  torneo: string | null;
}

// Documento confirmaciones/{token}
export interface LinkConfirmacion {
  partidoId: string;
  divisionId: string;
  temporada: string;
  equipo: string; // nombre para mostrar (equipo o división)
  partido: DatosLink;
  cierre: Date;
  cerrado: boolean; // el staff lo cierra a mano (por ejemplo, si el link se filtró)
  chicos: Record<string, string>; // alias al azar → "Nombre Apellido" (nunca el documento)
}

// Documento confirmaciones/{token}/respuestas/{alias}
export interface RespuestaConfirmacion {
  estado: EstadoConfirmacion;
  motivo: string | null;
  por: "familia" | "staff";
  en: Date | null;
}

// Nombre y apellido completos (con solo la inicial se confundían). Nunca el documento.
export function nombreEnLink(nombre: string, apellido: string): string {
  return `${nombre.trim()} ${apellido.trim()}`.trim().replace(/\s+/g, " ");
}

// Lo que el link debería mostrar hoy: datos del partido y chicos activos de TODA la división
export function esperadoDelLink(
  p: { fecha: string; hora: string; rival: string; rivalId?: string | null; condicion: "local" | "visitante"; lugar?: string | null; mapa?: string | null; torneo?: string | null },
  jugadores: { id: string; nombre: string; apellido: string }[],
  equipo: string,
) {
  return {
    equipo,
    partido: { fecha: p.fecha, hora: p.hora, rival: p.rival, rivalId: p.rivalId ?? null, condicion: p.condicion, lugar: p.lugar ?? null, mapa: p.mapa ?? null, torneo: p.torneo ?? null },
    cierre: cierreDe(p.fecha, p.hora),
    nombres: Object.fromEntries(jugadores.map((j) => [j.id, nombreEnLink(j.nombre, j.apellido)])),
  };
}
export type EsperadoLink = ReturnType<typeof esperadoDelLink>;

// Cierre: 24 h antes del partido (hora de Argentina, UTC-3, sin horario de verano)
export function cierreDe(fecha: string, hora: string): Date {
  const inicio = new Date(`${fecha}T${hora}:00-03:00`);
  return new Date(inicio.getTime() - HORAS_CIERRE * 3600 * 1000);
}

export const abierto = (link: Pick<LinkConfirmacion, "cierre" | "cerrado">, ahora: Date) =>
  !link.cerrado && ahora.getTime() < link.cierre.getTime();

// Texto al azar (base62, sin sesgo)
export function alAzar(largo: number, aleatorio: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let t = "";
  while (t.length < largo) {
    for (const b of aleatorio(largo)) {
      if (b < 248 && t.length < largo) t += abc[b % 62]; // 248 = 4 × 62
    }
  }
  return t;
}

// Token del link: es lo único que lo protege
export const nuevoToken = () => alAzar(LARGO_TOKEN);

// Alias de cada chico dentro del link: el documento (DNI) nunca va en el link público.
// La tabla alias → jugadorId queda en confirmaciones/{token}/privado/mapa (solo staff).
export const LARGO_ALIAS = 10;
export type MapaConfirmacion = Record<string, string>; // alias → jugadorId

export function chicosDelLink(
  nombres: Record<string, string>, // jugadorId → nombre corto
  mapa: MapaConfirmacion,
  nuevoAlias: () => string = () => alAzar(LARGO_ALIAS),
): { chicos: Record<string, string>; mapa: MapaConfirmacion } {
  const aliasDe = Object.fromEntries(Object.entries(mapa).map(([a, j]) => [j, a]));
  const nuevoMapa = { ...mapa }; // se conservan los que se fueron (sus respuestas siguen siendo de ellos)
  const chicos: Record<string, string> = {};
  for (const [jid, n] of Object.entries(nombres)) {
    let a = aliasDe[jid];
    if (!a) {
      do a = nuevoAlias();
      while (nuevoMapa[a]);
      nuevoMapa[a] = jid;
    }
    chicos[a] = n;
  }
  return { chicos, mapa: nuevoMapa };
}

// Chicos del link vistos por jugador (jugadorId → nombre corto)
export const chicosPorJugador = (chicos: Record<string, string>, mapa: MapaConfirmacion) =>
  Object.fromEntries(Object.entries(chicos).map(([a, n]) => [mapa[a] ?? a, n]));

export function limpiarMotivo(m: string | null | undefined): string | null {
  const v = (m ?? "").trim().slice(0, MOTIVO_MAX);
  return v || null;
}

// Resumen para el staff (solo cuenta a los chicos de la lista actual)
export function resumenConfirmaciones(chicos: Record<string, string>, respuestas: Record<string, RespuestaConfirmacion>) {
  const r = { si: 0, no: 0, duda: 0, sinRespuesta: 0, total: 0 };
  for (const id of Object.keys(chicos)) {
    r.total++;
    const e = respuestas[id]?.estado;
    if (e) r[e]++;
    else r.sinRespuesta++;
  }
  return r;
}

// ¿Hay que actualizar el link? (cambió el partido o la lista de chicos)
export function linkDesactualizado(
  actual: Pick<LinkConfirmacion, "partido" | "chicos" | "equipo" | "cierre">,
  mapa: MapaConfirmacion,
  esperado: Pick<LinkConfirmacion, "partido" | "equipo" | "cierre"> & { nombres: Record<string, string> },
): boolean {
  const ordenar = (o: object) => JSON.stringify(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  return (
    ordenar(actual.partido) !== ordenar(esperado.partido) ||
    ordenar(chicosPorJugador(actual.chicos, mapa)) !== ordenar(esperado.nombres) ||
    actual.equipo !== esperado.equipo ||
    actual.cierre.getTime() !== esperado.cierre.getTime()
  );
}

// ---------- Quién vino y KPIs (solo infantiles) ----------

// La columna "¿Vino?" solo aparece en las divisiones infantiles (M14 a M6)
export const esInfantil = (divisionId: string) => /^m([6-9]|1[0-4])$/.test(divisionId);

export interface ResumenConfirmacion {
  total: number; // chicos de la división en el link
  si: number;
  no: number;
  duda: number;
  sinRespuesta: number;
  vinieron: number;
  bajas: number; // dijeron Sí y no vinieron (baja de último momento)
  sinConfirmar: number; // vinieron sin haber dicho Sí
}

export const RESUMEN_VACIO: ResumenConfirmacion = { total: 0, si: 0, no: 0, duda: 0, sinRespuesta: 0, vinieron: 0, bajas: 0, sinConfirmar: 0 };

// Al abrir la asistencia: vienen tildados los que dijeron Sí
export function asistenciaInicial(estados: Record<string, EstadoConfirmacion | undefined>): Record<string, boolean> {
  return Object.fromEntries(Object.entries(estados).map(([jid, e]) => [jid, e === "si"]));
}

// Resumen de un partido. estados: jugadorId → respuesta (undefined = sin respuesta); vino: jugadorId → se presentó
export function resumenPartido(
  estados: Record<string, EstadoConfirmacion | undefined>,
  vino: Record<string, boolean>,
): ResumenConfirmacion {
  const r = { ...RESUMEN_VACIO };
  for (const [jid, e] of Object.entries(estados)) {
    r.total++;
    if (e) r[e]++;
    else r.sinRespuesta++;
    if (vino[jid]) {
      r.vinieron++;
      if (e !== "si") r.sinConfirmar++;
    } else if (e === "si") r.bajas++;
  }
  return r;
}

export function sumarResumenes(rs: ResumenConfirmacion[]): ResumenConfirmacion {
  const t = { ...RESUMEN_VACIO };
  for (const r of rs) for (const k of Object.keys(t) as (keyof ResumenConfirmacion)[]) t[k] += r[k] ?? 0;
  return t;
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);

// KPIs: % confirmados (Sí / total), % respuesta (respondieron / total), bajas de último momento (sobre los Sí)
export const kpisConfirmacion = (r: ResumenConfirmacion) => ({
  confirmados: pct(r.si, r.total),
  respuesta: pct(r.si + r.no + r.duda, r.total),
  bajas: r.bajas,
  pctBajas: pct(r.bajas, r.si),
});

// Documento de totales precalculados: confirmacionesMes/{division}_{AAAA-MM}
export const idConfirmacionesMes = (divisionId: string, fecha: string) => `${divisionId}_${fecha.slice(0, 7)}`;
