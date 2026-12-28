import { GoogleAuthProvider, reauthenticateWithPopup } from "firebase/auth";

import { DOMINIO_CLUB } from "@/lib/estructura";
import { getClientAuth } from "@/lib/firebase/client";
import { mapearPersonas, type PersonaDirectorio } from "@/lib/usuarios";

// Búsqueda en el directorio de Google Workspace (cuba.org.ar) desde el navegador,
// con el permiso de SOLO LECTURA del propio admin. No envía nada a nadie (regla de oro).
const SCOPE = "https://www.googleapis.com/auth/directory.readonly";

let token: { valor: string; vence: number } | null = null;

export function directorioConectado(): boolean {
  return !!token && token.vence > Date.now();
}

// Pide a Google el permiso de lectura del directorio (abre una ventana la primera vez)
export async function conectarDirectorio(): Promise<void> {
  const auth = getClientAuth();
  if (!auth.currentUser) throw new Error("Sin sesión");
  // Solo modo emulador (datos ficticios): sin la ventana de Google; la búsqueda se simula en el test
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === "1") {
    token = { valor: "token-ficticio", vence: Date.now() + 50 * 60 * 1000 };
    return;
  }
  const provider = new GoogleAuthProvider();
  provider.addScope(SCOPE);
  provider.setCustomParameters({ login_hint: auth.currentUser.email ?? "" });
  const resultado = await reauthenticateWithPopup(auth.currentUser, provider);
  const accessToken = GoogleAuthProvider.credentialFromResult(resultado)?.accessToken;
  if (!accessToken) throw new Error("Google no devolvió el permiso del directorio");
  token = { valor: accessToken, vence: Date.now() + 50 * 60 * 1000 }; // dura ~1 h
}

export async function buscarEnDirectorio(consulta: string): Promise<PersonaDirectorio[]> {
  if (!token || token.vence <= Date.now()) throw new Error("directorio-desconectado");
  const params = new URLSearchParams({
    query: consulta,
    readMask: "names,emailAddresses,photos,organizations",
    sources: "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE",
    pageSize: "20",
  });
  const r = await fetch(`https://people.googleapis.com/v1/people:searchDirectoryPeople?${params}`, {
    headers: { Authorization: `Bearer ${token.valor}` },
  });
  if (r.status === 401) {
    token = null;
    throw new Error("directorio-desconectado");
  }
  if (!r.ok) {
    const detalle = await r.json().catch(() => ({}));
    throw new Error(detalle?.error?.message ?? `Error ${r.status} al buscar en el directorio`);
  }
  return mapearPersonas(await r.json(), DOMINIO_CLUB);
}
