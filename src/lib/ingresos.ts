// Registro de ingresos (Admin → Ingresos): cuántas veces inició sesión cada usuario.
// Funciones puras (testeables sin Firebase). La escritura está en components/auth/registrarIngreso.ts.

export interface Ingreso {
  uid: string;
  email: string;
  nombre: string;
  total: number;
  porMes: Record<string, number>; // { "AAAA-MM": cantidad }
  primero: Date | null;
  ultimo: Date | null;
}

// Mes en hora de Argentina (UTC-3), igual que mesIngreso() en firestore.rules
export function mesAR(fecha: Date): string {
  const t = new Date(fecha.getTime() - 3 * 3600 * 1000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

export interface ResumenIngresos {
  usuarios: number;
  activos7: number; // con último ingreso en los últimos 7 días
  activos30: number;
  ingresosMes: number; // inicios de sesión del mes actual
}

const DIA = 24 * 3600 * 1000;

export function resumirIngresos(ingresos: Ingreso[], ahora: Date): ResumenIngresos {
  const mes = mesAR(ahora);
  const desde = (dias: number) => ingresos.filter((i) => i.ultimo && ahora.getTime() - i.ultimo.getTime() <= dias * DIA).length;
  return {
    usuarios: ingresos.length,
    activos7: desde(7),
    activos30: desde(30),
    ingresosMes: ingresos.reduce((s, i) => s + (i.porMes[mes] ?? 0), 0),
  };
}

// Más reciente primero; sin fecha al final
export const ordenarPorUltimo = <T extends Ingreso>(ingresos: T[]): T[] =>
  [...ingresos].sort((a, b) => (b.ultimo?.getTime() ?? 0) - (a.ultimo?.getTime() ?? 0));
