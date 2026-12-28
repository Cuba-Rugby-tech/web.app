// Utilidades puras de gestión de usuarios (testeables sin Firebase).
import { porDivision, type Rol } from "./types.ts";

export type RolAutorizable = "staff" | "manager" | "at" | "medico" | "preparador" | "nutricionista" | "coordinacion";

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

// Personas fuera del directorio del club (ej.: una cuenta @gmail.com): el acceso queda atado a ese email exacto
export const normalizarEmail = (e: string) => e.trim().toLowerCase();
export const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizarEmail(e));

export function personaExterna(
  email: string,
  nombre: string,
  usuarios: Pick<UsuarioListado, "email">[],
  autorizaciones: Pick<Autorizacion, "email">[],
): PersonaDirectorio | { error: string } {
  const e = normalizarEmail(email);
  if (!emailValido(e)) return { error: "El email no es válido." };
  const n = nombre.trim();
  if (!n) return { error: "Escribí el nombre." };
  if (usuarios.some((u) => normalizarEmail(u.email) === e)) return { error: "Ya tiene acceso. Cambiá su rol en la lista de abajo." };
  if (autorizaciones.some((a) => normalizarEmail(a.email) === e)) return { error: "Ya está autorizado y todavía no entró." };
  return { nombre: n, email: e };
}

// Arma la autorización validando las reglas de negocio (las Security Rules lo vuelven a validar)
export function armarAutorizacion(
  persona: PersonaDirectorio,
  rol: RolAutorizable,
  divisiones: string[],
): Autorizacion | { error: string } {
  if (porDivision(rol) && divisiones.length === 0) return { error: "Elegí al menos una división." };
  return {
    email: persona.email.toLowerCase(),
    nombre: persona.nombre,
    rol,
    ...(porDivision(rol) ? { divisiones: [...divisiones].sort() } : {}),
  };
}

// Autorizaciones de personas que todavía no entraron a la app
export function pendientes(autorizaciones: Autorizacion[], usuarios: UsuarioListado[]): Autorizacion[] {
  const conCuenta = new Set(usuarios.map((u) => u.email.toLowerCase()));
  return autorizaciones.filter((a) => !conCuenta.has(a.email.toLowerCase()));
}

const ORDEN_ROL: Record<Rol, number> = { admin: 0, coordinacion: 1, medico: 2, preparador: 3, nutricionista: 4, manager: 5, staff: 6, at: 7, jugador: 8 };

export function ordenarUsuarios(usuarios: UsuarioListado[]): UsuarioListado[] {
  return [...usuarios].sort(
    (a, b) => ORDEN_ROL[a.rol] - ORDEN_ROL[b.rol] || a.nombre.localeCompare(b.nombre, "es"),
  );
}
