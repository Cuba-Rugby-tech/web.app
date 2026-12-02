"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";

import { getClientAuth, getDb } from "@/lib/firebase/client";
import { ADMINS_SEMILLA } from "@/lib/admins";
import type { Perfil } from "@/lib/types";

// perfil:
//  - "cargando": leyendo users/{uid}
//  - null: el usuario entró pero no tiene rol asignado (o no se pudo leer)
type EstadoAuth =
  | { estado: "cargando" }
  | { estado: "sinSesion" }
  | { estado: "conSesion"; user: User; perfil: Perfil | null | "cargando" };

const AuthContext = createContext<EstadoAuth>({ estado: "cargando" });

const TIMEOUT_PERFIL_MS = 8000;

// Si el usuario no tiene perfil, intenta crearlo:
//  - admin inicial (email en ADMINS_SEMILLA)
//  - staff / coordinación con autorización de un admin
//  - jugador con invitación a su email (la invitación no envía mails: regla de oro)
// Las Security Rules validan ambos casos.
async function crearPerfilSiCorresponde(user: User): Promise<Perfil | null> {
  const email = user.email?.toLowerCase();
  if (!email || !user.emailVerified) return null;
  const db = getDb();
  const nombre = user.displayName ?? email;

  if (ADMINS_SEMILLA.includes(email)) {
    const perfil: Perfil = { email, nombre, rol: "admin" };
    await setDoc(doc(db, "users", user.uid), perfil);
    return perfil;
  }

  // La autorización (staff/coordinación) tiene prioridad sobre la invitación de jugador
  const autorizacion = await getDoc(doc(db, "autorizaciones", email));
  if (autorizacion.exists()) {
    const a = autorizacion.data();
    const perfil: Perfil = {
      email,
      nombre,
      rol: a.rol,
      ...(Array.isArray(a.divisiones) ? { divisiones: a.divisiones } : {}),
    };
    await setDoc(doc(db, "users", user.uid), perfil);
    return perfil;
  }

  // Solo invitaciones habilitadas por un admin (la importación las crea sin habilitar)
  const invitacion = await getDoc(doc(db, "invitaciones", email));
  if (!invitacion.exists() || invitacion.data().habilitada !== true) return null;
  const jugadorId = invitacion.data().jugadorId as string;
  const perfil: Perfil = { email, nombre, rol: "jugador", jugadorId };
  await setDoc(doc(db, "users", user.uid), perfil);
  await updateDoc(doc(db, "jugadores", jugadorId), { uid: user.uid });
  return perfil;
}

async function leerPerfil(user: User): Promise<Perfil | null> {
  const lectura = getDoc(doc(getDb(), "users", user.uid)).then((snap) =>
    snap.exists() ? (snap.data() as Perfil) : crearPerfilSiCorresponde(user),
  );
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_PERFIL_MS));
  try {
    return await Promise.race([lectura, timeout]);
  } catch {
    // permission-denied u otro error: sin perfil accesible
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [valor, setValor] = useState<EstadoAuth>({ estado: "cargando" });

  useEffect(() => {
    return onAuthStateChanged(getClientAuth(), async (user) => {
      if (!user) {
        setValor({ estado: "sinSesion" });
        return;
      }
      // Mostrar la sesión enseguida; el perfil se completa después
      setValor({ estado: "conSesion", user, perfil: "cargando" });
      const perfil = await leerPerfil(user);
      setValor((actual) =>
        actual.estado === "conSesion" && actual.user.uid === user.uid
          ? { ...actual, perfil }
          : actual,
      );
    });
  }, []);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
