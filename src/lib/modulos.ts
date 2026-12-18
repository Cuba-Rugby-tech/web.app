// Módulos del jugador por división (12/2026): admin y Capitanía apagan Gimnasio, Nutrición o Tests físicos en una
// división (divisiones/{id}.modulosJugador). Apagar solo OCULTA el módulo al jugador (menú, Inicio y barra de abajo):
// no cambia las reglas ni lo que cargan el staff, el PF o la nutricionista. El presente usa el ajuste de QR que ya
// existe (divisiones/{id}.qr, ver usaQR). Funciones puras.

import { ramaDeDivision } from "./estructura.ts";
import { usaQR } from "./presentismo.ts";

export type ModuloJugador = "gimnasio" | "nutricion" | "tests";

export const MODULOS_JUGADOR: { id: ModuloJugador; texto: string }[] = [
  { id: "gimnasio", texto: "Gimnasio" },
  { id: "nutricion", texto: "Nutrición" },
  { id: "tests", texto: "Tests físicos" },
];

export type ModulosDivision = Partial<Record<ModuloJugador, boolean>>;

// Sin configurar: prendido, salvo en Infantiles (M14 a M6), que arrancan apagados
export const moduloActivo = (divisionId: string, config: ModulosDivision | undefined, m: ModuloJugador) =>
  config?.[m] ?? ramaDeDivision(divisionId)?.id !== "infantiles";

export type Visibilidad = Record<ModuloJugador | "presente", boolean>;

export function visibilidadJugador(divisionId: string, d: { modulosJugador?: ModulosDivision; qr?: boolean } | undefined): Visibilidad {
  return {
    gimnasio: moduloActivo(divisionId, d?.modulosJugador, "gimnasio"),
    nutricion: moduloActivo(divisionId, d?.modulosJugador, "nutricion"),
    tests: moduloActivo(divisionId, d?.modulosJugador, "tests"),
    presente: usaQR(divisionId, d?.qr),
  };
}
