// Normalización de la exportación "Jugadores" de BD.UAR.
// Funciones puras (sin Firebase ni DOM) para poder testearlas con datos ficticios.
// Ver docs/diseno-jugadores.md.

import { divisionDeCategoriaUAR } from "../estructura.ts";

export type FilaBDUAR = Record<string, unknown>;

export interface JugadorImportado {
  id: string; // documento: DNI numérico o PAS-XXXX
  tipoDocumento: "DNI" | "PAS";
  apellido: string;
  nombre: string;
  fechaNac: string; // AAAA-MM-DD
  puestoNumero: number | null;
  puestoNombre: string;
  divisionActual: string; // división del club
  categoriaUAR: string; // referencia (Mayores, M22…)
  esReferee: boolean;
}

export interface PrivadoImportado {
  email: string;
  celular: string;
  obraSocial: { nombre: string; numero: string };
  union: string;
  club: string;
  ultimoFichajeUAR: string;
}

export interface MedicionImportada {
  pesoKg: number | null;
  estaturaM: number | null;
}

export interface FilaNormalizada {
  fila: number; // número de fila en el Excel (1 = encabezado)
  jugador: JugadorImportado | null;
  privado: PrivadoImportado | null;
  medicion: MedicionImportada | null;
  emailCompartido: boolean; // el email lo usa más de un jugador: no se crea invitación
  errores: string[]; // bloquean la importación de la fila
  advertencias: string[]; // se importa igual, pero conviene revisar
}

const texto = (v: unknown): string => String(v ?? "").replace(/\s+/g, " ").trim();

// ---------- Documento ----------

export function normalizarDocumento(valor: unknown): { id: string; tipo: "DNI" | "PAS" } | null {
  const v = texto(valor).toUpperCase();
  if (!v) return null;

  // DNI: solo dígitos (se aceptan puntos o espacios como separadores)
  const soloDigitos = v.replace(/[.\s]/g, "");
  if (/^\d{6,9}$/.test(soloDigitos)) return { id: soloDigitos, tipo: "DNI" };

  // Pasaporte: letras y números
  const pas = v.replace(/^PAS-?/, "").replace(/[\s.-]/g, "");
  if (/^[A-Z0-9]{5,15}$/.test(pas) && /[A-Z]/.test(pas)) return { id: `PAS-${pas}`, tipo: "PAS" };

  return null;
}

// ---------- Números con formatos variados ----------

// Extrae el número de textos como "85kg", "85,3", "1:85", "1'85", "1 85", "185 cm".
function extraerNumero(valor: unknown): number | null {
  const v = texto(valor).toLowerCase();
  if (!v) return null;
  // Unir dos grupos de dígitos separados por , . : ; ' - o espacio → decimal
  const m = v.match(/(\d+)\s*(?:[,.:;'-]|\s)\s*(\d+)/);
  if (m) return Number(`${m[1]}.${m[2]}`);
  const n = v.match(/\d+/);
  return n ? Number(n[0]) : null;
}

export function normalizarPeso(valor: unknown): { valor: number | null; advertencia?: string } {
  const n = extraerNumero(valor);
  if (n === null) return { valor: null, advertencia: "Peso vacío o ilegible" };
  if (n < 40 || n > 180) return { valor: null, advertencia: `Peso fuera de rango (${texto(valor)})` };
  return { valor: Math.round(n * 10) / 10 };
}

export function normalizarEstatura(valor: unknown): { valor: number | null; advertencia?: string } {
  const n = extraerNumero(valor);
  if (n === null) return { valor: null, advertencia: "Estatura vacía o ilegible" };
  // Menos de 3 → metros; entre 100 y 250 → centímetros
  const metros = n < 3 ? n : n >= 100 && n <= 250 ? n / 100 : null;
  if (metros === null || metros < 1.4 || metros > 2.2) {
    return { valor: null, advertencia: `Estatura fuera de rango (${texto(valor)})` };
  }
  return { valor: Math.round(metros * 100) / 100 };
}

// ---------- Nombres ----------

// Partículas que van en minúscula salvo al inicio (ej.: "Juan de la Fuente")
const PARTICULAS = new Set(["de", "del", "la", "las", "los", "y", "e", "da", "di", "van", "von"]);

// "ACRICH PERALTA alvear" → "Acrich Peralta Alvear"; respeta guiones y apóstrofos (O'Farrell, Pérez-Alvear)
export function capitalizarNombre(valor: unknown): string {
  return texto(valor)
    .toLocaleLowerCase("es")
    .split(" ")
    .map((palabra, i) =>
      i > 0 && PARTICULAS.has(palabra)
        ? palabra
        : palabra.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase("es")),
    )
    .join(" ");
}

// ---------- Otros campos ----------

export function normalizarPuesto(valor: unknown): { numero: number | null; nombre: string } {
  const v = texto(valor);
  const m = v.match(/^(\d{1,2})\s*-\s*(.+)$/);
  let nombre = m ? m[2] : v;
  if (/^primera linea$/i.test(nombre)) nombre = "Primera línea";
  const capitalizado = nombre ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : "";
  return { numero: m ? Number(m[1]) : null, nombre: capitalizado };
}

// Categoría UAR → división del club (Mayores → Plantel; M20–M22 → M22; M18–M19 → M19; M15–M17 igual)
export function divisionDesdeCategoria(valor: unknown): string | null {
  return divisionDeCategoriaUAR(texto(valor));
}

// Nombre prolijo de la categoría UAR ("MAYORES" → "Mayores", "m21" → "M21")
export function nombreCategoriaUAR(valor: unknown): string {
  const v = texto(valor);
  return /^m\d+$/i.test(v) ? v.toUpperCase() : v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
}

export function normalizarFecha(valor: unknown): string | null {
  if (valor instanceof Date && !isNaN(valor.getTime())) return valor.toISOString().slice(0, 10);
  const v = texto(valor);
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); // DD/MM/AAAA
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

export function normalizarObraSocial(valor: unknown): { nombre: string; numero: string } {
  const v = texto(valor);
  const m = v.match(/^(.*?)\s*(\d[\d\s/.-]*)$/);
  if (!m) return { nombre: v.toUpperCase(), numero: "" };
  return { nombre: m[1].toUpperCase(), numero: m[2].replace(/\s+/g, "") };
}

const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// ---------- Fila completa ----------

export function normalizarFila(f: FilaBDUAR, fila: number): FilaNormalizada {
  const errores: string[] = [];
  const advertencias: string[] = [];

  const doc = normalizarDocumento(f["Documento"]);
  if (!doc) errores.push(`Documento inválido (${texto(f["Documento"]) || "vacío"})`);

  const apellido = capitalizarNombre(f["Apellido"]);
  const nombre = capitalizarNombre(f["Nombre"]);
  if (!apellido) errores.push("Falta apellido");
  if (!nombre) errores.push("Falta nombre");

  const division = divisionDesdeCategoria(f["Categoria"]);
  if (!division) errores.push(`Categoría desconocida (${texto(f["Categoria"]) || "vacía"})`);

  const fechaNac = normalizarFecha(f["Fecha Nac."]);
  if (!fechaNac) advertencias.push("Fecha de nacimiento inválida");

  const email = texto(f["Email"]).toLowerCase();
  if (!emailValido(email)) advertencias.push("Email inválido o vacío");

  const peso = normalizarPeso(f["Peso"]);
  if (peso.advertencia) advertencias.push(peso.advertencia);
  const estatura = normalizarEstatura(f["Estatura"]);
  if (estatura.advertencia) advertencias.push(estatura.advertencia);

  if (!texto(f["Tel.Emergencia"])) advertencias.push("Sin teléfono de emergencia");

  if (errores.length > 0 || !doc || !division) {
    return { fila, jugador: null, privado: null, medicion: null, emailCompartido: false, errores, advertencias };
  }

  const puesto = normalizarPuesto(f["Puesto"]);

  return {
    fila,
    jugador: {
      id: doc.id,
      tipoDocumento: doc.tipo,
      apellido,
      nombre,
      fechaNac: fechaNac ?? "",
      puestoNumero: puesto.numero,
      puestoNombre: puesto.nombre,
      divisionActual: division,
      categoriaUAR: nombreCategoriaUAR(f["Categoria"]),
      esReferee: /referee/i.test(texto(f["Jug/Ref"])),
    },
    privado: {
      email: emailValido(email) ? email : "",
      celular: texto(f["Celular"]).replace(/[^\d+]/g, ""),
      obraSocial: normalizarObraSocial(f["O.Social"]),
      union: texto(f["Union"]),
      club: texto(f["Club"]),
      ultimoFichajeUAR: texto(f["Ult.fichaje"]),
    },
    medicion: { pesoKg: peso.valor, estaturaM: estatura.valor },
    emailCompartido: false,
    errores,
    advertencias,
  };
}

// ---------- Archivo completo ----------

export function normalizarFilas(filas: FilaBDUAR[]): FilaNormalizada[] {
  const res = filas.map((f, i) => normalizarFila(f, i + 2));

  // Documentos repetidos en el archivo → error
  const porDoc = new Map<string, number>();
  res.forEach((r) => r.jugador && porDoc.set(r.jugador.id, (porDoc.get(r.jugador.id) ?? 0) + 1));
  // Emails compartidos → advertencia (no se puede crear invitación por email)
  const porEmail = new Map<string, number>();
  res.forEach((r) => r.privado?.email && porEmail.set(r.privado.email, (porEmail.get(r.privado.email) ?? 0) + 1));

  for (const r of res) {
    if (r.jugador && (porDoc.get(r.jugador.id) ?? 0) > 1) {
      r.errores.push("Documento repetido en el archivo");
    }
    if (r.privado?.email && (porEmail.get(r.privado.email) ?? 0) > 1) {
      r.emailCompartido = true;
      r.advertencias.push("Email compartido con otro jugador: no se creará invitación");
    }
  }
  return res;
}

// ---------- Comparación con lo existente ----------

export type EstadoComparacion = "nuevo" | "actualizado" | "sinCambios" | "error";

export interface Existente {
  jugador: Partial<JugadorImportado>;
  // celularPropio: el jugador editó su celular en "Mis datos"
  privado: (Partial<PrivadoImportado> & { celularPropio?: boolean }) | null;
}

// Si el jugador editó su celular en la app, BD.UAR no lo pisa (se conserva el suyo)
export function respetarEdicionesDelJugador(r: FilaNormalizada, existente: Existente | undefined): FilaNormalizada {
  if (!r.privado || existente?.privado?.celularPropio !== true) return r;
  return { ...r, privado: { ...r.privado, celular: existente.privado.celular ?? "" } };
}

function igual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// Devuelve el estado y la lista de campos que cambian (si es actualización)
export function comparar(
  r: FilaNormalizada,
  existente: Existente | undefined,
): { estado: EstadoComparacion; cambios: string[] } {
  if (r.errores.length > 0 || !r.jugador || !r.privado) return { estado: "error", cambios: [] };
  if (!existente) return { estado: "nuevo", cambios: [] };

  const cambios: string[] = [];
  const { id: _id, ...datosJugador } = r.jugador;
  void _id;
  for (const [k, v] of Object.entries(datosJugador)) {
    if (!igual(v, existente.jugador[k as keyof JugadorImportado])) cambios.push(k);
  }
  for (const [k, v] of Object.entries(r.privado)) {
    if (!igual(v, existente.privado?.[k as keyof PrivadoImportado])) cambios.push(k);
  }
  return { estado: cambios.length ? "actualizado" : "sinCambios", cambios };
}
