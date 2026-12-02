import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";

import { getClientAuth } from "@/lib/firebase/client";

// ⚠️ Regla de oro (CLAUDE.md): solo login con Google.
// No usar sendSignInLinkToEmail ni ninguna función que envíe mails.
export function ingresarConGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(getClientAuth(), provider);
}

export function salir() {
  return signOut(getClientAuth());
}
