// Nutrición: objetivos (kcal, macros, minerales, hidratación), antropometría e hidratación del jugador.
// Cálculos puros, testeables sin Firebase. Ver docs/roadmap.md (silo Rendimiento).
//
// Quién carga y quién ve (igual que en firestore.rules):
//  - Carga objetivos y controles de consultorio: nutricionista y admin.
//  - El jugador registra su agua, el color de la orina y su peso en casa (ampliación autorizada 12/2026).
//  - Ven el Resumen: el jugador (propio), staff y manager de su división, PF, médico / kine, Capitanía,
//    nutricionista y admin. Es dato de salud. Regla de oro: no se envía nada a los jugadores.

export const cargaNutricion = (p: { rol: string } | null | undefined) =>
  !!p && ["nutricionista", "admin"].includes(p.rol);

export const veNutricion = (p: { rol: string } | null | undefined) =>
  !!p && ["admin", "coordinacion", "staff", "manager", "preparador", "medico", "nutricionista"].includes(p.rol);

// ---------- Objetivos ----------

export const MINERALES = [
  { id: "hierro", nombre: "Hierro" },
  { id: "calcio", nombre: "Calcio" },
  { id: "magnesio", nombre: "Magnesio" },
  { id: "zinc", nombre: "Zinc" },
  { id: "sodio", nombre: "Sodio" },
  { id: "potasio", nombre: "Potasio" },
] as const;

export type MineralId = (typeof MINERALES)[number]["id"];

export interface ObjetivosNutricion {
  mtb: number | null; // metabolismo basal (kcal)
  gaf: number | null; // gasto por actividad física (kcal)
  kcal: number | null; // objetivo ajustado a mano; null = MTB + G.A.F.
  hcGkg: number; // hidratos (g por kg de peso)
  protGkg: number; // proteínas (g por kg de peso)
  minerales: Partial<Record<MineralId, number>>; // mg por día
  aguaMlKg: number; // agua base (ml por kg)
  aguaExtraMl: number; // extra en días de entrenamiento (ml)
  aguaIndicaciones: string;
  adiposaMinG: number | null; // rango de masa adiposa ideal (g)
  adiposaMaxG: number | null;
  proximoControl: string | null; // AAAA-MM-DD
  proximoControlNota: string;
  objetivos: string;
  pesoObjetivoKg: number | null; // para el KPI "en peso objetivo" del Inicio de la nutricionista
}

export const OBJETIVOS_POR_DEFECTO: ObjetivosNutricion = {
  mtb: null,
  gaf: null,
  kcal: null,
  hcGkg: 5,
  protGkg: 1.8,
  minerales: {},
  aguaMlKg: 35,
  aguaExtraMl: 700,
  aguaIndicaciones: "",
  adiposaMinG: null,
  adiposaMaxG: null,
  proximoControl: null,
  proximoControlNota: "",
  objetivos: "",
  pesoObjetivoKg: null,
};

// Kcal objetivo: la ajustada a mano o MTB + G.A.F. (null si falta alguno)
export function kcalObjetivo(o: Pick<ObjetivosNutricion, "mtb" | "gaf" | "kcal">): number | null {
  if (o.kcal != null) return o.kcal;
  if (o.mtb == null || o.gaf == null) return null;
  return o.mtb + o.gaf;
}

export interface Macro {
  id: "hidratos" | "proteinas" | "grasas";
  nombre: string;
  g: number;
  gkg: number;
  pct: number; // % de las kcal (0–100)
}

// Hidratos y proteínas por g/kg; las grasas son el resto de las kcal (4 kcal/g hidratos y proteínas, 9 grasas)
export function calcularMacros(pesoKg: number, kcal: number, hcGkg: number, protGkg: number): Macro[] {
  const hc = Math.round(pesoKg * hcGkg);
  const prot = Math.round(pesoKg * protGkg);
  const gr = Math.max(0, Math.round((kcal - hc * 4 - prot * 4) / 9));
  const pct = (k: number) => (kcal > 0 ? Math.round((k / kcal) * 100) : 0);
  const gkg = (g: number) => Math.round((g / pesoKg) * 10) / 10;
  return [
    { id: "hidratos", nombre: "Hidratos", g: hc, gkg: gkg(hc), pct: pct(hc * 4) },
    { id: "proteinas", nombre: "Proteínas", g: prot, gkg: gkg(prot), pct: pct(prot * 4) },
    { id: "grasas", nombre: "Grasas", g: gr, gkg: gkg(gr), pct: pct(gr * 9) },
  ];
}

export const GRASAS_MIN_GKG = 0.8; // por debajo, aviso a la nutricionista

export function validarObjetivos(o: ObjetivosNutricion): string | null {
  const ent = (v: number | null, min: number, max: number) => v === null || (Number.isInteger(v) && v >= min && v <= max);
  if (!ent(o.mtb, 800, 4000)) return "Metabolismo basal: de 800 a 4.000 kcal.";
  if (!ent(o.gaf, 0, 4000)) return "G.A.F.: de 0 a 4.000 kcal.";
  if (!ent(o.kcal, 1000, 8000)) return "Kcal objetivo: de 1.000 a 8.000.";
  if (!(o.hcGkg >= 0 && o.hcGkg <= 12)) return "Hidratos: de 0 a 12 g/kg.";
  if (!(o.protGkg >= 0 && o.protGkg <= 4)) return "Proteínas: de 0 a 4 g/kg.";
  if (Object.values(o.minerales).some((v) => v === undefined || !(v >= 0 && v <= 20000))) return "Minerales: de 0 a 20.000 mg.";
  if (!ent(o.aguaMlKg, 20, 80)) return "Agua: de 20 a 80 ml por kg.";
  if (!ent(o.aguaExtraMl, 0, 3000)) return "Agua extra: de 0 a 3.000 ml.";
  if (!ent(o.adiposaMinG, 1000, 60000) || !ent(o.adiposaMaxG, 1000, 60000)) return "Masa adiposa ideal: de 1.000 a 60.000 g.";
  if (o.adiposaMinG !== null && o.adiposaMaxG !== null && o.adiposaMinG > o.adiposaMaxG) return "El rango de masa adiposa está invertido.";
  if (o.pesoObjetivoKg !== null && !(o.pesoObjetivoKg >= 30 && o.pesoObjetivoKg <= 200)) return "Peso objetivo: de 30 a 200 kg.";
  if (o.aguaIndicaciones.length > 500 || o.objetivos.length > 500 || o.proximoControlNota.length > 80) return "Texto demasiado largo.";
  return null;
}

// ---------- Hidratación ----------

export const TIPOS_BEBIDA = ["Agua", "Bebida deportiva", "Bebida casera", "Mate / infusión", "Otra"] as const;
export const MOMENTOS_BEBIDA = ["Durante el día", "Antes de entrenar", "Durante el entrenamiento", "Después de entrenar"] as const;
export const CANTIDADES_ML = [
  { ml: 250, nombre: "Vaso" },
  { ml: 500, nombre: "Botella" },
  { ml: 750, nombre: "Caramañola" },
];
export const MAX_REGISTROS_DIA = 40;
export const DIAS_CARGA_AGUA = 7; // el jugador puede cargar o corregir los últimos 7 días

export interface RegistroAgua {
  hora: string; // HH:MM
  ml: number;
  tipo: (typeof TIPOS_BEBIDA)[number];
  momento: (typeof MOMENTOS_BEBIDA)[number];
}

// Ideal del día: base por kg (redondeado a 50 ml) + extra si entrena
export function aguaIdealMl(pesoKg: number, mlKg: number, extraMl: number, entrena: boolean): number {
  return Math.round((pesoKg * mlKg) / 50) * 50 + (entrena ? extraMl : 0);
}

export const totalAgua = (rs: RegistroAgua[]) => rs.reduce((a, r) => a + r.ml, 0);

export function aguaPorTipo(rs: RegistroAgua[]): { tipo: string; ml: number }[] {
  const m = new Map<string, number>();
  for (const r of rs) m.set(r.tipo, (m.get(r.tipo) ?? 0) + r.ml);
  return [...m.entries()].map(([tipo, ml]) => ({ tipo, ml })).sort((a, b) => b.ml - a.ml);
}

// Escala de color de orina (1 = muy clara … 8 = muy oscura)
export const COLORES_ORINA = ["#f7f3c4", "#f3ec9a", "#ecdf6e", "#e5cf4a", "#d9b935", "#c9a02a", "#b08424", "#8c6a20"];

export function estadoOrina(n: number | null): { nivel: "bien" | "justa" | "deshidratado"; texto: string } | null {
  if (n == null) return null;
  if (n <= 3) return { nivel: "bien", texto: "Bien hidratado" };
  if (n <= 5) return { nivel: "justa", texto: "Hidratación justa" };
  return { nivel: "deshidratado", texto: "Deshidratado" };
}

export const idHidratacion = (jugadorId: string, fecha: string) => `${jugadorId}_${fecha}`;

// ---------- Antropometría ----------

export type OrigenControl = "consultorio" | "casa";

export interface ControlAntropometrico {
  id: string;
  fecha: string; // AAAA-MM-DD
  origen: OrigenControl;
  pesoKg: number;
  adiposaG: number | null;
  muscularG: number | null;
  estaturaM: number | null; // opcional (absorbe "Peso y altura", 12/2026)
  divisionId: string; // división del jugador en ese momento (para la línea de tiempo por división)
  temporada: number;
}

// id: consultorio = fecha; casa = "casa-" + fecha (uno por día de cada origen)
export const idControl = (origen: OrigenControl, fecha: string) => (origen === "casa" ? `casa-${fecha}` : fecha);

export function validarControl(c: { pesoKg: number | null; adiposaG: number | null; muscularG: number | null; estaturaM?: number | null; origen: OrigenControl }): string | null {
  if (c.pesoKg === null || !(c.pesoKg >= 30 && c.pesoKg <= 200)) return "Peso: de 30 a 200 kg.";
  if (c.estaturaM != null && !(c.estaturaM >= 1.2 && c.estaturaM <= 2.3)) return "Estatura: de 120 a 230 cm.";
  if (c.origen === "casa") return c.adiposaG === null && c.muscularG === null ? null : "Desde casa solo se cargan el peso y la estatura.";
  if (c.adiposaG !== null && !(Number.isInteger(c.adiposaG) && c.adiposaG >= 1000 && c.adiposaG <= 80000)) return "Masa adiposa: de 1.000 a 80.000 g.";
  if (c.muscularG !== null && !(Number.isInteger(c.muscularG) && c.muscularG >= 5000 && c.muscularG <= 100000)) return "Masa muscular: de 5.000 a 100.000 g.";
  return null;
}

export const ordenarControles = (cs: ControlAntropometrico[]) =>
  [...cs].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.origen.localeCompare(b.origen));

type Campo = "pesoKg" | "adiposaG" | "muscularG";

// Variación de un control contra el anterior con ese dato y contra el primero (null si no hay)
export function variaciones(cs: ControlAntropometrico[], c: ControlAntropometrico, campo: Campo) {
  const ord = ordenarControles(cs).filter((x) => x[campo] != null);
  const i = ord.findIndex((x) => x.id === c.id);
  const v = c[campo];
  if (i < 0 || v == null) return { anterior: null, inicio: null };
  const ant = i > 0 ? ord[i - 1][campo]! : null;
  const ini = i > 0 ? ord[0][campo]! : null;
  const r = (n: number) => (campo === "pesoKg" ? Math.round(n * 10) / 10 : Math.round(n));
  return { anterior: ant === null ? null : r(v - ant), inicio: ini === null ? null : r(v - ini) };
}

export function ultimoCon(cs: ControlAntropometrico[], campo: Campo | "estaturaM", origen?: OrigenControl) {
  return [...ordenarControles(cs)].reverse().find((c) => c[campo] != null && (!origen || c.origen === origen)) ?? null;
}

export function sumarDias(fecha: string, n: number): string {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const sumarMesesFecha = (fecha: string, n: number) => {
  const [a, m, d] = fecha.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${Math.floor(t / 12)}-${p((t % 12) + 1)}-${p(d)}`;
};

// Cómo estaba (primer control de consultorio de la temporada), cómo venía (~3 meses antes del último) y cómo está
export function estadoPeriodo(cs: ControlAntropometrico[], temporada: number) {
  const cons = ordenarControles(cs).filter((c) => c.origen === "consultorio");
  const hoy = cons[cons.length - 1] ?? null;
  if (!hoy) return { inicio: null, venia: null, hoy: null };
  const inicio = cons.find((c) => c.temporada === temporada) ?? cons[0];
  const limite = sumarMesesFecha(hoy.fecha, -3);
  const previos = cons.filter((c) => c.id !== hoy.id);
  const venia = [...previos].reverse().find((c) => c.fecha <= limite) ?? previos[previos.length - 1] ?? null;
  return { inicio: inicio.id === hoy.id ? null : inicio, venia: venia && venia.id !== inicio.id ? venia : null, hoy };
}

// Línea de tiempo por división: una serie por temporada (enero a diciembre), con la división de ese año
export interface SerieTemporada {
  temporada: number;
  divisionId: string;
  puntos: { mes: number; fecha: string; valor: number }[]; // mes 1–12 con decimales según el día
}

export function seriesPorTemporada(cs: ControlAntropometrico[], campo: Campo): SerieTemporada[] {
  const porAnio = new Map<number, ControlAntropometrico[]>();
  for (const c of ordenarControles(cs)) {
    if (c.origen !== "consultorio" || c[campo] == null) continue;
    const a = Number(c.fecha.slice(0, 4));
    porAnio.set(a, [...(porAnio.get(a) ?? []), c]);
  }
  return [...porAnio.entries()]
    .sort((x, y) => x[0] - y[0])
    .map(([temporada, xs]) => ({
      temporada,
      // la división en la que más controles tuvo ese año (la última si empatan)
      divisionId: divisionMasFrecuente(xs.map((x) => x.divisionId)),
      puntos: xs.map((x) => ({
        mes: Number(x.fecha.slice(5, 7)) + (Number(x.fecha.slice(8, 10)) - 1) / 31,
        fecha: x.fecha,
        valor: x[campo]!,
      })),
    }));
}

function divisionMasFrecuente(ds: string[]): string {
  const n = new Map<string, number>();
  ds.forEach((d) => n.set(d, (n.get(d) ?? 0) + 1));
  let mejor = ds[ds.length - 1];
  for (const [d, k] of n) if (k > (n.get(mejor) ?? 0)) mejor = d;
  return mejor;
}

// Texto → número (acepta coma y punto de miles en enteros como "17.900"). null si está vacío o es inválido.
export function leerDecimal(t: string): number | null {
  const x = t.trim().replace(",", ".");
  if (!x || !/^\d+(\.\d+)?$/.test(x)) return null;
  return Number(x);
}

export function leerEntero(t: string): number | null {
  const x = t.trim().replace(/\./g, "");
  if (!x || !/^\d+$/.test(x)) return null;
  return Number(x);
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const MESES_CORTOS = MESES;
export const fechaCorta = (f: string) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(2, 4)}`;

// ---------- KPIs del Inicio de la nutricionista ----------
// Se precalculan en nutricionKpi/{año} al guardar cada control o los objetivos (ver datos.ts y firestore.rules):
//  - controles: { jugadorId: [{ f, kg }] } controles de consultorio del año
//  - casa: { jugadorId: [{ f, kg }] } pesos cargados en casa por el jugador en el año
//  - objetivos: { jugadorId: kg } peso objetivo
//  - inicio, limite, meta: objetivo de mediciones (meta null = todos los jugadores activos)

export interface PesoFecha {
  f: string; // AAAA-MM-DD
  kg: number;
}

export interface KpiNutricion {
  inicio: string;
  limite: string | null;
  meta: number | null;
  controles: Record<string, PesoFecha[]>;
  casa: Record<string, PesoFecha[]>;
  objetivos: Record<string, number>;
}

export const inicioPorDefecto = (anio: number) => `${anio}-02-01`;
export const MARGEN_OBJETIVO_KG = 1; // "en peso objetivo" si el último peso de medición está a ±1 kg
export const LEJOS_OBJETIVO_KG = 3;

// Semanas desde el inicio del objetivo hasta hoy: fecha de comienzo de cada una (de 7 días)
export function semanasDesde(inicio: string, hasta: string): string[] {
  const out: string[] = [];
  for (let f = inicio; f <= hasta && out.length < 60; f = sumarDias(f, 7)) out.push(f);
  return out;
}

const finSemana = (s: string) => sumarDias(s, 6);

// Jugadores con al menos un control de consultorio desde el inicio, acumulado al final de cada semana
export function medidosPorSemana(controles: KpiNutricion["controles"], inicio: string, semanas: string[]): number[] {
  const primeros = Object.values(controles)
    .map((cs) => cs.filter((c) => c.f >= inicio).map((c) => c.f).sort()[0])
    .filter((f): f is string => !!f);
  return semanas.map((s) => primeros.filter((f) => f <= finSemana(s)).length);
}

// Plan lineal: de 0 en el inicio a la meta en la fecha límite (sin límite: la meta desde el principio)
export function planPorSemana(meta: number, inicio: string, limite: string | null, semanas: string[]): number[] {
  const dias = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
  const total = limite ? Math.max(1, dias(inicio, limite)) : 0;
  return semanas.map((s) => (total ? Math.min(meta, Math.round((meta * (dias(inicio, s) + 7)) / total)) : meta));
}

// Cuántos jugadores cargaron al menos un peso en casa en cada semana
export function pesanEnCasaPorSemana(casa: KpiNutricion["casa"], semanas: string[]): number[] {
  return semanas.map((s) => Object.values(casa).filter((ps) => ps.some((p) => p.f >= s && p.f <= finSemana(s))).length);
}

export interface DistanciaSemana {
  en: number; // a ±1 kg
  cerca: number; // de 1 a 3 kg
  lejos: number; // más de 3 kg
  promedioKg: number | null; // distancia promedio al objetivo
}

// Último peso de medición (desde el inicio, hasta el fin de cada semana) contra el peso objetivo
export function distanciaObjetivoPorSemana(k: Pick<KpiNutricion, "controles" | "objetivos" | "inicio">, semanas: string[]): DistanciaSemana[] {
  return semanas.map((s) => {
    const fin = finSemana(s);
    const ds: number[] = [];
    for (const [id, obj] of Object.entries(k.objetivos)) {
      const ult = (k.controles[id] ?? []).filter((c) => c.f >= k.inicio && c.f <= fin).sort((a, b) => a.f.localeCompare(b.f)).pop();
      if (ult) ds.push(Math.abs(ult.kg - obj));
    }
    const en = ds.filter((d) => d <= MARGEN_OBJETIVO_KG).length;
    const lejos = ds.filter((d) => d > LEJOS_OBJETIVO_KG).length;
    return {
      en,
      lejos,
      cerca: ds.length - en - lejos,
      promedioKg: ds.length ? Math.round((ds.reduce((a, d) => a + d, 0) / ds.length) * 10) / 10 : null,
    };
  });
}

// Pesos cargados en casa en los últimos días (para las alertas de actualización), más nuevos primero
export function pesosRecientesEnCasa(casa: KpiNutricion["casa"], desde: string): { jugadorId: string; f: string; kg: number; anteriorKg: number | null }[] {
  const out: { jugadorId: string; f: string; kg: number; anteriorKg: number | null }[] = [];
  for (const [jugadorId, ps] of Object.entries(casa)) {
    const ord = [...ps].sort((a, b) => a.f.localeCompare(b.f));
    const i = ord.length - 1;
    if (i >= 0 && ord[i].f >= desde) out.push({ jugadorId, f: ord[i].f, kg: ord[i].kg, anteriorKg: i > 0 ? ord[i - 1].kg : null });
  }
  return out.sort((a, b) => b.f.localeCompare(a.f));
}
