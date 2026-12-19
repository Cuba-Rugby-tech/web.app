import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";

import { registrarIngreso } from "@/components/auth/registrarIngreso";
import { getClientAuth } from "@/lib/firebase/client";

// ⚠️ Regla de oro (CLAUDE.md): solo login con Google.
// No usar sendSignInLinkToEmail ni ninguna función que envíe mails.
export async function ingresarConGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(getClientAuth(), provider);
  void registrarIngreso(cred.user); // registro de ingresos (Admin → Ingresos), sin esperar
  return cred;
}

export function salir() {
  return signOut(getClientAuth());
}

// Solo modo emulador (NEXT_PUBLIC_USE_EMULATORS=1): ingreso de prueba sin la ventana de Google,
// para tests automáticos de la interfaz con datos ficticios. No existe en producción.
if (process.env.NEXT_PUBLIC_USE_EMULATORS === "1" && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__ingresarEmulador = async (email: string, nombre: string) => {
    const { signInWithCredential } = await import("firebase/auth");
    const tokenFicticio = JSON.stringify({ sub: email, email, email_verified: true, name: nombre });
    const cred = await signInWithCredential(getClientAuth(), GoogleAuthProvider.credential(tokenFicticio));
    await registrarIngreso(cred.user);
    return cred;
  };
}
