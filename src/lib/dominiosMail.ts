// Resumen de los mails de las invitaciones de jugadores por dominio (solo totales, nunca los mails).
// Sirve para decidir el login: cuántos podrían entrar con Google y cuántos necesitarían mail propio.

export const DOMINIOS_GOOGLE = ["gmail.com", "googlemail.com"];

export interface FilaDominio {
  dominio: string;
  cantidad: number;
}

export interface FilaDivision {
  division: string; // id de la división, o "" si el jugador no se encontró
  total: number;
  google: number;
}

export interface ResumenMails {
  total: number;
  google: number;
  otros: number;
  dominios: FilaDominio[]; // de mayor a menor
  divisiones: FilaDivision[];
}

export function dominioDe(email: string): string {
  const e = email.trim().toLowerCase();
  const i = e.lastIndexOf("@");
  return i > 0 && i < e.length - 1 ? e.slice(i + 1) : "(sin dominio)";
}

export const esGoogle = (dominio: string) => DOMINIOS_GOOGLE.includes(dominio);

// invitaciones: [email, jugadorId]; divisionDe: jugadorId → división (undefined si no existe o está inactivo)
export function resumirMails(
  invitaciones: { email: string; jugadorId?: string }[],
  divisionDe: (jugadorId: string) => string | undefined,
  ordenDivisiones: string[] = [],
): ResumenMails {
  const porDominio = new Map<string, number>();
  const porDivision = new Map<string, FilaDivision>();
  let google = 0;
  for (const inv of invitaciones) {
    const dominio = dominioDe(inv.email);
    porDominio.set(dominio, (porDominio.get(dominio) ?? 0) + 1);
    const g = esGoogle(dominio);
    if (g) google++;
    const division = (inv.jugadorId && divisionDe(inv.jugadorId)) || "";
    const fila = porDivision.get(division) ?? { division, total: 0, google: 0 };
    fila.total++;
    if (g) fila.google++;
    porDivision.set(division, fila);
  }
  const dominios = [...porDominio.entries()]
    .map(([dominio, cantidad]) => ({ dominio, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || a.dominio.localeCompare(b.dominio));
  const pos = (d: string) => (d === "" ? Infinity : ordenDivisiones.indexOf(d) === -1 ? ordenDivisiones.length : ordenDivisiones.indexOf(d));
  const divisiones = [...porDivision.values()].sort((a, b) => pos(a.division) - pos(b.division) || a.division.localeCompare(b.division));
  return { total: invitaciones.length, google, otros: invitaciones.length - google, dominios, divisiones };
}
