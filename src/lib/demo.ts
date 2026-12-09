// Datos de demostración (Admin → Demo): dos jugadores ficticios con datos en todos los módulos.
// Funciones puras: generan qué cargar a partir de la fecha de hoy. La escritura está en components/demo/datos.ts.
// ⚠️ Regla de oro: los jugadores demo no tienen email ni celular. No se envía nada.

import { entrenamientosDeFecha } from "./calendario.ts";
import type { DiasLibres } from "./calendario.ts";
import type { Horario } from "./horarios.ts";
import type { LineaRutina } from "./gimnasio.ts";
import type { LineaPlanilla } from "./partidos.ts";
import type { MarcaAsistencia } from "./presentismo.ts";
import type { TestId } from "./tests.ts";

export const DIVISION_DEMO = "plantel";
export const MARCA_DEMO = "(DEMO)"; // va en el lugar de las sesiones que crea la demo
export const RIVAL_DEMO = "DEMO ·"; // prefijo del rival de los partidos demo

export interface JugadorDemo {
  id: string;
  nombre: string;
  apellido: string;
  fechaNac: string;
  puestoNumero: number;
  puestoNombre: string;
  pesoKg: number[]; // de hace 3 meses a este mes
  estaturaM: number;
}

export const JUGADORES_DEMO: JugadorDemo[] = [
  { id: "DEMO0001", nombre: "Sebastián (Demo)", apellido: "Echavarria", fechaNac: "2003-05-14", puestoNumero: 10, puestoNombre: "Apertura", pesoKg: [82.4, 81.9, 81.1, 80.6], estaturaM: 1.8 },
  { id: "DEMO0002", nombre: "Diego (Demo)", apellido: "Camps", fechaNac: "2002-09-02", puestoNumero: 2, puestoNombre: "Hooker", pesoKg: [104.2, 103.5, 103.1, 102.4], estaturaM: 1.84 },
];
export const IDS_DEMO = JUGADORES_DEMO.map((j) => j.id);
export const esDemo = (jugadorId: string) => IDS_DEMO.includes(jugadorId);

// ---------- Fechas ----------

const aFecha = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split("-").map(Number);
  return aFecha(new Date(a, m - 1, d + dias));
}
export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// ---------- Presentismo ----------

const HORARIOS_POR_DEFECTO: Horario[] = [
  { dia: 2, hora: "19:30", lugar: "Núñez" },
  { dia: 4, hora: "19:30", lugar: "Núñez" },
];

// Entrenamientos de las últimas `semanas` semanas (sin hoy), según los horarios de la división
export function sesionesDemo(horarios: Horario[] | undefined, libres: DiasLibres | undefined, hoy: string, semanas = 8) {
  const hs = horarios?.length ? horarios : HORARIOS_POR_DEFECTO;
  const out: { fecha: string; hora: string; lugar: string }[] = [];
  for (let f = sumarDias(hoy, -7 * semanas); f < hoy; f = sumarDias(f, 1))
    for (const h of entrenamientosDeFecha(hs, libres, f)) out.push({ fecha: f, hora: h.hora, lugar: h.lugar });
  return out;
}

// Marca de cada jugador en la sesión i (de n): Sebastián falta 1 de cada 6;
// Diego viene a todo hasta la lesión (los últimos 6 días) y después queda justificado por lesión.
export function marcaDemo(jugadorId: string, i: number, fecha: string, hoy: string): MarcaAsistencia {
  if (jugadorId === "DEMO0001") return i % 6 === 4 ? { estado: "ausente" } : { estado: "presente" };
  if (fecha >= sumarDias(hoy, -6)) return { estado: "justificado", motivo: "Lesión", lesion: true };
  return i % 9 === 7 ? { estado: "justificado", motivo: "Estudio" } : { estado: "presente" };
}

// ---------- Lesiones ----------

export function lesionesDemo(hoy: string) {
  return [
    {
      jugadorId: "DEMO0001",
      datos: {
        fecha: sumarDias(hoy, -40), contexto: "partido" as const, zona: "Muslo", lado: "der" as const, tipo: "muscular" as const,
        estado: "alta" as const, fechaAlta: sumarDias(hoy, -26), diasEstimados: 14, etapa: null, comentario: "Molestia en isquiotibial al acelerar (demo).",
      },
      notas: "Desgarro grado I de isquiotibial derecho. Kinesiología 2 semanas y vuelta progresiva (dato de demostración).",
    },
    {
      jugadorId: "DEMO0002",
      datos: {
        fecha: sumarDias(hoy, -6), contexto: "entrenamiento" as const, zona: "Tobillo / pie", lado: "izq" as const, tipo: "ligamentaria" as const,
        estado: "activa" as const, fechaAlta: null, diasEstimados: 21, etapa: "recuperacion" as const, comentario: "Esguince en un ruck (demo).",
      },
      notas: "Esguince grado II de tobillo izquierdo. Bota 1 semana, después propiocepción (dato de demostración).",
    },
  ];
}

// ---------- Tests físicos ----------

// Dos jornadas: hace ~11 semanas y hace 12 días. Valores { test: [antes, ahora] } por jugador.
export const TESTS_DEMO: Record<string, Partial<Record<TestId, [number, number]>>> = {
  DEMO0001: { yoyo: [1640, 1800], sprint10: [1.79, 1.74], cmj: [41.5, 44], sentadilla: [130, 140], banca: [90, 95] },
  DEMO0002: { yoyo: [1240, 1360], sprint10: [1.95, 1.91], cmj: [35, 36.5], sentadilla: [170, 180], banca: [125, 130] },
};
export const fechasTestsDemo = (hoy: string) => [sumarDias(hoy, -75), sumarDias(hoy, -12)];

// ---------- Gimnasio ----------

export const INDIVIDUALES_DEMO: Record<string, { nombre: string; dias: number[]; ejercicios: LineaRutina[] }> = {
  DEMO0001: {
    nombre: "Prevención isquios (DEMO)",
    dias: [1, 3],
    ejercicios: [
      { ejercicioId: "peso-muerto", series: 4, reps: 6, kg: 100 },
      { ejercicioId: "hip-thrust", series: 3, reps: 10, kg: 80 },
      { ejercicioId: "estocadas", series: 3, reps: 8, kg: 20 },
    ],
  },
  DEMO0002: {
    nombre: "Readaptación tobillo (DEMO)",
    dias: [2, 5],
    ejercicios: [
      { ejercicioId: "banca", series: 4, reps: 6, kg: 110 },
      { ejercicioId: "remo", series: 4, reps: 8, kg: 80 },
      { ejercicioId: "plancha", series: 3, reps: 1, kg: null },
    ],
  },
};

// Sesiones de gimnasio: 2 por semana en las últimas 3 semanas (sin hoy)
export function sesionesGimnasioDemo(hoy: string) {
  return [-19, -16, -12, -9, -5, -2].map((d, i) => ({ fecha: sumarDias(hoy, d), rpe: [6, 7, 7, 8, 6, 7][i], duracion: 60 }));
}

// ---------- Partidos ----------

export function partidosDemo(hoy: string) {
  return [
    {
      fecha: sumarDias(hoy, -21), hora: "15:30", rival: `${RIVAL_DEMO} Club Ejemplo`, condicion: "local" as const, puntosFavor: 27, puntosContra: 20,
      planilla: { DEMO0001: { camiseta: 10, tries: 1, conversiones: 2, penales: 2, minutos: 80 }, DEMO0002: { camiseta: 2, tries: 1, minutos: 62 } } as Record<string, LineaPlanilla>,
    },
    {
      fecha: sumarDias(hoy, -14), hora: "15:30", rival: `${RIVAL_DEMO} Rugby Prueba`, condicion: "visitante" as const, puntosFavor: 18, puntosContra: 22,
      planilla: { DEMO0001: { camiseta: 10, conversiones: 1, penales: 2, amarilla: 1, minutos: 70 }, DEMO0002: { camiseta: 2, minutos: 80 } } as Record<string, LineaPlanilla>,
    },
  ];
}
