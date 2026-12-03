export type Rol = "jugador" | "staff" | "medico" | "preparador" | "coordinacion" | "admin";

// Documento users/{uid} (ver docs/diseno-jugadores.md)
export interface Perfil {
  email: string;
  nombre: string;
  rol: Rol;
  jugadorId?: string;
  divisiones?: string[];
}

export const NOMBRE_ROL: Record<Rol, string> = {
  jugador: "Jugador",
  staff: "Staff",
  medico: "Médico / kine",
  preparador: "Preparador físico",
  coordinacion: "Coordinación",
  admin: "Admin",
};

// Documento jugadores/{documento} (ver docs/diseno-jugadores.md)
export interface Jugador {
  id: string; // documento (ID del documento en Firestore)
  tipoDocumento: "DNI" | "PAS";
  apellido: string;
  nombre: string;
  fechaNac: string;
  puestoNumero: number | null;
  puestoNombre: string;
  divisionActual: string; // división del club (plantel, m22, m19, m17, m16, m15)
  categoriaUAR?: string; // categoría en BD.UAR, solo referencia
  esReferee: boolean;
  activo: boolean;
  uid?: string;
  equipoActual?: string | null; // id del equipo de su división en la temporada actual
  aptoHasta?: string | null; // vencimiento del apto médico anual (AAAA-MM-DD)
}
