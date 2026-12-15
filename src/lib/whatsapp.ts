// Link a WhatsApp (wa.me) para el celular del jugador y su contacto de emergencia, desde la ficha.
// Solo abre WhatsApp con el número: no envía nada ni escribe un mensaje (excepción autorizada 12/2026, ver CLAUDE.md).

// Número en formato internacional para wa.me (solo dígitos). Celulares de Argentina: 54 9 + área + número (sin 0 ni
// 15). Un número local de 8 dígitos se toma como de Buenos Aires (11). null si no se puede armar.
export function numeroWhatsApp(telefono: string | null | undefined): string | null {
  const original = (telefono ?? "").trim();
  if (!original) return null;
  let d = original.replace(/\D/g, "");
  const internacional = original.startsWith("+") || d.startsWith("00");
  if (d.startsWith("00")) d = d.slice(2);

  if (d.startsWith("54")) {
    let resto = d.slice(2);
    if (resto.startsWith("9")) resto = resto.slice(1);
    const l = local(resto);
    return l ? `549${l}` : null;
  }
  if (internacional) return d.length >= 8 && d.length <= 15 ? d : null;
  const l = local(d);
  return l ? `549${l}` : null;
}

// Número argentino sin país → 10 dígitos (área + número), sin el 0 ni el 15
function local(d: string): string | null {
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) {
    // área de 2 a 4 dígitos seguida de 15
    for (const a of [2, 3, 4]) {
      if (d.slice(a, a + 2) === "15") return d.slice(0, a) + d.slice(a + 2);
    }
    return null;
  }
  if (d.length === 10 && d.startsWith("15")) return `11${d.slice(2)}`; // 15 + 8 dígitos (Buenos Aires)
  if (d.length === 10) return d;
  if (d.length === 8) return `11${d}`;
  return null;
}

export const linkWhatsApp = (telefono: string | null | undefined): string | null => {
  const n = numeroWhatsApp(telefono);
  return n ? `https://wa.me/${n}` : null;
};
