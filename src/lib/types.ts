export type Rol = "jugador" | "staff" | "coordinacion" | "admin";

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
  divisionActual: string;
  esReferee: boolean;
  activo: boolean;
  uid?: string;
  equipoActual?: string | null; // solo Mayores: id del equipo en la temporada actual
}
