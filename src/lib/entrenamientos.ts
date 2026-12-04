// Módulo Entrenamientos: biblioteca de ejercicios de campo (utilidades puras, testeables sin Firebase).
// Cargan el AT, Capitanía y admin; el staff y el manager consultan. Los jugadores no ven nada (por ahora).
import { normalizarBusqueda } from "./plantel.ts";

export const CATEGORIAS_ENTRENAMIENTO = [
  { id: "entrada", texto: "Entrada en calor" },
  { id: "tecnica", texto: "Técnica individual" },
  { id: "contacto", texto: "Contacto / Defensa" },
  { id: "ataque", texto: "Ataque / Sistemas" },
  { id: "fijas", texto: "Formaciones fijas" },
  { id: "juego", texto: "Juego condicionado" },
  { id: "acondicionamiento", texto: "Acondicionamiento" },
  { id: "calma", texto: "Vuelta a la calma" },
] as const;

export type CategoriaEntrenamiento = (typeof CATEGORIAS_ENTRENAMIENTO)[number]["id"];

export const nombreCategoria = (id: string) => CATEGORIAS_ENTRENAMIENTO.find((c) => c.id === id)?.texto ?? id;

// Documento entrenamientoEjercicios/{id}
export interface EjercicioCampo {
  id: string;
  nombre: string;
  categoria: CategoriaEntrenamiento;
  objetivo: string;
  descripcion: string;
  minutos: number | null; // duración sugerida
  jugadores: string; // ej.: "8 a 12", "Todo el plantel"
  video: string | null; // link de YouTube o Google Drive
}

export type DatosEjercicioCampo = Omit<EjercicioCampo, "id">;

export const LIMITES = { nombre: 60, objetivo: 120, descripcion: 1500, jugadores: 30, video: 300 } as const;

// Solo links de YouTube o Google Drive (se abren en otra pestaña; no se embeben)
export const videoValido = (v: string) =>
  /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be|drive\.google\.com)\/\S*$/.test(v) && v.length <= LIMITES.video;

export function validarEjercicioCampo(d: DatosEjercicioCampo): string | null {
  if (!d.nombre.trim()) return "Escribí el nombre del ejercicio.";
  if (d.nombre.trim().length > LIMITES.nombre) return `El nombre puede tener hasta ${LIMITES.nombre} caracteres.`;
  if (!CATEGORIAS_ENTRENAMIENTO.some((c) => c.id === d.categoria)) return "Elegí la categoría.";
  if (d.objetivo.length > LIMITES.objetivo) return `El objetivo puede tener hasta ${LIMITES.objetivo} caracteres.`;
  if (d.descripcion.length > LIMITES.descripcion) return `La descripción puede tener hasta ${LIMITES.descripcion} caracteres.`;
  if (d.jugadores.length > LIMITES.jugadores) return `Jugadores: hasta ${LIMITES.jugadores} caracteres.`;
  if (d.minutos != null && (!Number.isInteger(d.minutos) || d.minutos < 1 || d.minutos > 120))
    return "Duración: de 1 a 120 minutos.";
  if (d.video && !videoValido(d.video)) return "El video tiene que ser un link de YouTube o de Google Drive (https://…).";
  return null;
}

// Buscador (nombre, objetivo o descripción, sin acentos) y filtro por categoría
export function filtrarEjerciciosCampo(lista: EjercicioCampo[], texto: string, categoria: string): EjercicioCampo[] {
  const t = normalizarBusqueda(texto);
  return lista
    .filter((e) => !categoria || e.categoria === categoria)
    .filter((e) => !t || normalizarBusqueda(`${e.nombre} ${e.objetivo} ${e.descripcion}`).includes(t))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// Permisos (las Security Rules lo vuelven a validar)
type ConRol = { rol: string } | null | undefined;
export const cargaEntrenamientos = (p: ConRol) => !!p && ["admin", "coordinacion", "at"].includes(p.rol);
export const veEntrenamientos = (p: ConRol) => cargaEntrenamientos(p) || (!!p && ["staff", "manager"].includes(p.rol));
