// Resumen de los mails de las invitaciones de jugadores por dominio (solo totales, nunca los mails).
// Sirve para decidir el login: cuántos podrían entrar con Google y cuántos necesitarían mail propio.

export const DOMINIOS_GMAIL = ["gmail.com", "googlemail.com"];

// gmail: cuenta de Google segura · workspace: el dominio recibe el correo en Google (Google Workspace) · otro
export type TipoDominio = "gmail" | "workspace" | "otro";

export interface FilaDominio {
  dominio: string;
  cantidad: number;
  tipo: TipoDominio;
}

export interface FilaDivision {
  division: string; // id de la división, o "" si el jugador no se encontró
  total: number;
  gmail: number;
  workspace: number;
}

export interface ResumenMails {
  total: number;
  gmail: number;
  workspace: number;
  otros: number;
  dominios: FilaDominio[]; // de mayor a menor
  divisiones: FilaDivision[];
}

export function dominioDe(email: string): string {
  const e = email.trim().toLowerCase();
  const i = e.lastIndexOf("@");
  return i > 0 && i < e.length - 1 ? e.slice(i + 1) : "(sin dominio)";
}

export const esGmail = (dominio: string) => DOMINIOS_GMAIL.includes(dominio);

export const tipoDominio = (dominio: string, workspace: ReadonlySet<string>): TipoDominio =>
  esGmail(dominio) ? "gmail" : workspace.has(dominio) ? "workspace" : "otro";

// Registros MX (texto "10 aspmx.l.google.com.") → ¿el correo del dominio lo recibe Google?
export function mxEsGoogle(registros: string[]): boolean {
  return registros.some((r) => {
    const host = (r.trim().split(/\s+/).pop() ?? "").toLowerCase().replace(/\.$/, "");
    return host === "google.com" || host.endsWith(".google.com") || host.endsWith(".googlemail.com");
  });
}

// Dominios a verificar por DNS (los Gmail ya se saben)
export const dominiosAVerificar = (dominios: string[]) =>
  [...new Set(dominios)].filter((d) => !esGmail(d) && d !== "(sin dominio)");

// invitaciones: [email, jugadorId]; divisionDe: jugadorId → división (undefined si no existe)
export function resumirMails(
  invitaciones: { email: string; jugadorId?: string }[],
  divisionDe: (jugadorId: string) => string | undefined,
  ordenDivisiones: string[] = [],
  workspace: ReadonlySet<string> = new Set(),
): ResumenMails {
  const porDominio = new Map<string, number>();
  const porDivision = new Map<string, FilaDivision>();
  let gmail = 0;
  let ws = 0;
  for (const inv of invitaciones) {
    const dominio = dominioDe(inv.email);
    porDominio.set(dominio, (porDominio.get(dominio) ?? 0) + 1);
    const tipo = tipoDominio(dominio, workspace);
    const division = (inv.jugadorId && divisionDe(inv.jugadorId)) || "";
    const fila = porDivision.get(division) ?? { division, total: 0, gmail: 0, workspace: 0 };
    fila.total++;
    if (tipo === "gmail") {
      gmail++;
      fila.gmail++;
    } else if (tipo === "workspace") {
      ws++;
      fila.workspace++;
    }
    porDivision.set(division, fila);
  }
  const dominios = [...porDominio.entries()]
    .map(([dominio, cantidad]) => ({ dominio, cantidad, tipo: tipoDominio(dominio, workspace) }))
    .sort((a, b) => b.cantidad - a.cantidad || a.dominio.localeCompare(b.dominio));
  const pos = (d: string) => (d === "" ? Infinity : ordenDivisiones.indexOf(d) === -1 ? ordenDivisiones.length : ordenDivisiones.indexOf(d));
  const divisiones = [...porDivision.values()].sort((a, b) => pos(a.division) - pos(b.division) || a.division.localeCompare(b.division));
  const total = invitaciones.length;
  return { total, gmail, workspace: ws, otros: total - gmail - ws, dominios, divisiones };
}
