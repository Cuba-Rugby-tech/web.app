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
