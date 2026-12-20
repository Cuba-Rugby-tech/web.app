import type { User } from "firebase/auth";
import { doc, getDoc, increment, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import { mesAR } from "@/lib/ingresos";

// Suma 1 al registro de ingresos del usuario (ingresos/{uid}) cada vez que inicia sesión.
// Nunca bloquea ni rompe el ingreso: si falla, se ignora.
export async function registrarIngreso(user: User): Promise<void> {
  try {
    const email = user.email?.toLowerCase();
    if (!email) return;
    const nombre = (user.displayName ?? email).slice(0, 100);
    const mes = mesAR(new Date());
    const ref = doc(getDb(), "ingresos", user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { nombre, total: increment(1), [`porMes.${mes}`]: increment(1), ultimo: serverTimestamp() });
    } else {
      await setDoc(ref, { email, nombre, total: 1, porMes: { [mes]: 1 }, primero: serverTimestamp(), ultimo: serverTimestamp() });
    }
  } catch {
    // sin registro: el ingreso sigue igual
  }
}
