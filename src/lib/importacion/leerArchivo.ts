import type { FilaBDUAR } from "./bduar";

// Lee la primera hoja del .xls/.xlsx/.csv en el navegador.
// El archivo no se sube a ningún lado: se procesa en memoria.
export async function leerArchivo(archivo: File): Promise<FilaBDUAR[]> {
  const XLSX = await import("xlsx");
  const libro = XLSX.read(await archivo.arrayBuffer(), { cellDates: true });
  const hoja = libro.Sheets[libro.SheetNames[0]];
  if (!hoja) return [];
  return XLSX.utils.sheet_to_json<FilaBDUAR>(hoja, { defval: "" });
}
