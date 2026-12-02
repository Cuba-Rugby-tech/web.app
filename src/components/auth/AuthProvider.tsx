"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";

import { getClientAuth, getDb } from "@/lib/firebase/client";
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

async function leerPerfil(uid: string): Promise<Perfil | null> {
  const lectura = getDoc(doc(getDb(), "users", uid)).then((snap) =>
    snap.exists() ? (snap.data() as Perfil) : null,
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
      const perfil = await leerPerfil(user.uid);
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
