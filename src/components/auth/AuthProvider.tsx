"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";

import { getClientAuth, getDb } from "@/lib/firebase/client";
import type { Perfil } from "@/lib/types";

type EstadoAuth =
  | { estado: "cargando" }
  | { estado: "sinSesion" }
  // perfil null = el usuario entró pero no tiene rol asignado (o las reglas no le permiten leerlo)
  | { estado: "conSesion"; user: User; perfil: Perfil | null };

const AuthContext = createContext<EstadoAuth>({ estado: "cargando" });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [valor, setValor] = useState<EstadoAuth>({ estado: "cargando" });

  useEffect(() => {
    return onAuthStateChanged(getClientAuth(), async (user) => {
      if (!user) {
        setValor({ estado: "sinSesion" });
        return;
      }
      let perfil: Perfil | null = null;
      try {
        const snap = await getDoc(doc(getDb(), "users", user.uid));
        perfil = snap.exists() ? (snap.data() as Perfil) : null;
      } catch {
        // permission-denied: sin perfil accesible todavía
        perfil = null;
      }
      setValor({ estado: "conSesion", user, perfil });
    });
  }, []);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
