export type Rol = "jugador" | "staff" | "manager" | "at" | "medico" | "preparador" | "nutricionista" | "coordinacion" | "admin";

// Staff (entrenador) y manager tienen los mismos permisos, salvo las notas médicas de lesiones (el manager no las ve)
export const esStaff = (rol?: Rol | null) => rol === "staff" || rol === "manager";
// Roles por división: staff, manager y asistente táctico (solo consulta)
export const porDivision = (rol?: Rol | null) => esStaff(rol) || rol === "at";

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
  manager: "Manager",
  at: "Asistente táctico",
  medico: "Médico / kine",
  preparador: "Preparador físico",
  nutricionista: "Nutricionista",
  coordinacion: "Capitanía",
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
  divisionActual: string; // división del club (plantel, m22, m19…m15, m14…m6)
  categoriaUAR?: string; // categoría en BD.UAR, solo referencia
  categoriaAnio?: number; // año de esa categoría (la sube el pase de año, src/lib/pase.ts)
  esReferee: boolean;
  activo: boolean;
  uid?: string;
  equipoActual?: string | null; // id del equipo de su división en la temporada actual
  aptoHasta?: string | null; // vencimiento del apto médico anual (AAAA-MM-DD)
}
