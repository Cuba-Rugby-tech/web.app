// Utilidades puras de gestión de usuarios (testeables sin Firebase).
import type { Rol } from "./types";

export type RolAutorizable = "staff" | "medico" | "preparador" | "coordinacion";

export interface PersonaDirectorio {
  nombre: string;
  email: string;
  foto?: string;
  cargo?: string;
}

export interface Autorizacion {
  email: string;
  nombre: string;
  rol: RolAutorizable;
  divisiones?: string[];
}

export interface UsuarioListado {
  uid: string;
  email: string;
  nombre: string;
  rol: Rol;
  divisiones?: string[];
  jugadorId?: string;
}

// Respuesta de People API: people:searchDirectoryPeople
interface PersonaAPI {
  names?: { displayName?: string }[];
  emailAddresses?: { value?: string }[];
  photos?: { url?: string; default?: boolean }[];
  organizations?: { title?: string; department?: string }[];
}

// Solo personas con email del club: se usa ese email aunque tengan otros (ej.: Gmail personal)
export function mapearPersonas(respuesta: { people?: PersonaAPI[] }, dominio: string): PersonaDirectorio[] {
  const sufijo = `@${dominio.toLowerCase()}`;
  return (respuesta.people ?? []).flatMap((p) => {
    const email = (p.emailAddresses ?? [])
      .map((e) => e.value?.toLowerCase() ?? "")
      .find((e) => e.endsWith(sufijo));
    if (!email) return [];
    const org = p.organizations?.[0];
    const foto = p.photos?.find((f) => !f.default)?.url;
    return [
      {
        nombre: p.names?.[0]?.displayName ?? email,
        email,
        ...(foto ? { foto } : {}),
        ...(org?.title || org?.department ? { cargo: [org.title, org.department].filter(Boolean).join(" · ") } : {}),
      },
    ];
  });
}

// Arma la autorización validando las reglas de negocio (las Security Rules lo vuelven a validar)
export function armarAutorizacion(
  persona: PersonaDirectorio,
  rol: RolAutorizable,
  divisiones: string[],
): Autorizacion | { error: string } {
  if (rol === "staff" && divisiones.length === 0) return { error: "Elegí al menos una división para el staff." };
  return {
    email: persona.email.toLowerCase(),
    nombre: persona.nombre,
    rol,
    ...(rol === "staff" ? { divisiones: [...divisiones].sort() } : {}),
  };
}

// Autorizaciones de personas que todavía no entraron a la app
export function pendientes(autorizaciones: Autorizacion[], usuarios: UsuarioListado[]): Autorizacion[] {
  const conCuenta = new Set(usuarios.map((u) => u.email.toLowerCase()));
  return autorizaciones.filter((a) => !conCuenta.has(a.email.toLowerCase()));
}

const ORDEN_ROL: Record<Rol, number> = { admin: 0, coordinacion: 1, medico: 2, preparador: 3, staff: 4, jugador: 5 };

export function ordenarUsuarios(usuarios: UsuarioListado[]): UsuarioListado[] {
  return [...usuarios].sort(
    (a, b) => ORDEN_ROL[a.rol] - ORDEN_ROL[b.rol] || a.nombre.localeCompare(b.nombre, "es"),
  );
}
