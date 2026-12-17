// Peso y altura de cada jugador mes a mes (cálculos puros, testeables sin Firebase). Es dato de salud.
// Desde 12/2026 se cargan en Nutrición (controles de antropometría: nutricionista, admin y el jugador en casa).
// Las mediciones mensuales viejas (jugadores/{id}/mediciones, incluida la base de BD.UAR) quedan como historial.

export const PESO_MIN = 30;
export const PESO_MAX = 200;
export const ALTURA_MIN_CM = 120;
export const ALTURA_MAX_CM = 230;
export const CAMBIO_AVISO = 5; // % de cambio de peso contra la medición anterior que pide revisar
export const MESES_EVOLUCION = 12;

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

export const mesDe = (fecha: string) => fecha.slice(0, 7); // AAAA-MM-DD → AAAA-MM

export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export const nombreMes = (mes: string) =>
  `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;
export const nombreMesCorto = (mes: string) =>
  MESES[Number(mes.slice(5, 7)) - 1];

// Texto → número (acepta coma). null si está vacío o es inválido.
export function leerNumero(t: string): number | null {
  const x = t.trim().replace(",", ".");
  if (!x || !/^\d+(\.\d+)?$/.test(x)) return null;
  return Number(x);
}

export function validarMedicion(
  pesoKg: number | null,
  alturaCm: number | null,
): string | null {
  if (pesoKg === null && alturaCm === null) return "Cargá el peso o la altura.";
  if (pesoKg !== null && (pesoKg < PESO_MIN || pesoKg > PESO_MAX))
    return `Peso: de ${PESO_MIN} a ${PESO_MAX} kg.`;
  if (
    alturaCm !== null &&
    (alturaCm < ALTURA_MIN_CM || alturaCm > ALTURA_MAX_CM)
  )
    return `Altura: de ${ALTURA_MIN_CM} a ${ALTURA_MAX_CM} cm.`;
  return null;
}

// Peso con un decimal y altura en metros con dos (como se guarda: pesoKg / estaturaM)
export const redondearPeso = (kg: number) => Math.round(kg * 10) / 10;
export const cmAMetros = (cm: number) => Math.round(cm) / 100;
export const metrosACm = (m: number) => Math.round(m * 100);

// Cambio % de peso (null si no hay anterior)
export const cambioPeso = (
  actual: number | null,
  anterior: number | null | undefined,
) =>
  actual === null || !anterior
    ? null
    : Math.round(((actual - anterior) / anterior) * 1000) / 10;

export const cambioGrande = (c: number | null) =>
  c !== null && Math.abs(c) > CAMBIO_AVISO;

export interface MedicionMes {
  mes: string; // AAAA-MM
  pesoKg: number | null;
  estaturaM: number | null;
}

// Última medición con peso antes de un mes
export function anterior(ms: MedicionMes[], mes: string): MedicionMes | null {
  return (
    [...ms]
      .filter((m) => m.mes < mes && m.pesoKg !== null)
      .sort((a, b) => b.mes.localeCompare(a.mes))[0] ?? null
  );
}

// Evolución de los últimos n meses hasta `hasta` (de la más vieja a la más nueva); null = sin medición
export function evolucion(
  ms: MedicionMes[],
  hasta: string,
  n = MESES_EVOLUCION,
) {
  return Array.from({ length: n }, (_, i) => {
    const mes = sumarMeses(hasta, i - n + 1);
    return { mes, pesoKg: ms.find((m) => m.mes === mes)?.pesoKg ?? null };
  });
}

// Une el historial mensual con los controles de Nutrición: por mes, el último control pisa el peso
// y, si trae estatura, también la estatura.
export function conControles<T extends MedicionMes>(
  ms: T[],
  cs: { fecha: string; pesoKg: number; estaturaM?: number | null }[],
): (MedicionMes | T)[] {
  const porMes = new Map<string, MedicionMes | T>(ms.map((m) => [m.mes, m]));
  for (const c of [...cs].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const mes = mesDe(c.fecha);
    const prev = porMes.get(mes);
    porMes.set(mes, { mes, pesoKg: c.pesoKg, estaturaM: c.estaturaM ?? prev?.estaturaM ?? null });
  }
  return [...porMes.values()];
}
