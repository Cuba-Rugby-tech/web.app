"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { getClientAuth, getDb } from "@/lib/firebase/client";
import { ADMINS_SEMILLA } from "@/lib/admins";
import { nombreDivision } from "@/lib/estructura";
import { NOMBRE_ROL, type Perfil, porDivision } from "@/lib/types";

// perfil:
//  - "cargando": leyendo users/{uid}
//  - null: el usuario entró pero no tiene rol asignado (o no se pudo leer)
type EstadoAuth =
  | { estado: "cargando" }
  | { estado: "sinSesion" }
  | { estado: "conSesion"; user: User; perfil: Perfil | null | "cargando" };

const AuthContext = createContext<EstadoAuth>({ estado: "cargando" });

// "Ver como" (solo admins): la app se muestra con el rol y las divisiones de otro perfil.
// Es solo visual: Firestore sigue leyendo y escribiendo con los permisos del admin.
export type VerComo = Pick<Perfil, "rol" | "divisiones" | "jugadorId"> & { jugadorNombre?: string };
const CLAVE_VER_COMO = "r360.verComo";
const VerComoContext = createContext<{
  verComo: VerComo | null;
  perfilReal: Perfil | null;
  cambiar: (v: VerComo | null) => void;
}>({ verComo: null, perfilReal: null, cambiar: () => {} });

function leerVerComo(): VerComo | null {
  try {
    const v = sessionStorage.getItem(CLAVE_VER_COMO);
    return v ? (JSON.parse(v) as VerComo) : null;
  } catch {
    return null;
  }
}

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
  const [verComo, setVerComo] = useState<VerComo | null>(null);
  useEffect(() => setVerComo(leerVerComo()), []);
  const cambiar = useCallback((v: VerComo | null) => {
    setVerComo(v);
    try {
      if (v) sessionStorage.setItem(CLAVE_VER_COMO, JSON.stringify(v));
      else sessionStorage.removeItem(CLAVE_VER_COMO);
    } catch {
      // sin almacenamiento: dura hasta recargar
    }
  }, []);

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

  const perfilReal = valor.estado === "conSesion" && valor.perfil !== "cargando" ? valor.perfil : null;
  const activo = perfilReal?.rol === "admin" && verComo ? verComo : null;
  // Perfil simulado: mismo email y nombre, con el rol, las divisiones y el jugador elegidos
  const visto = useMemo<EstadoAuth>(
    () =>
      activo && valor.estado === "conSesion" && perfilReal
        ? {
            ...valor,
            perfil: {
              email: perfilReal.email,
              nombre: perfilReal.nombre,
              rol: activo.rol,
              ...(activo.divisiones ? { divisiones: activo.divisiones } : {}),
              ...(activo.jugadorId ? { jugadorId: activo.jugadorId } : {}),
            },
          }
        : valor,
    [activo, valor, perfilReal],
  );

  return (
    <AuthContext.Provider value={visto}>
      <VerComoContext.Provider value={{ verComo: activo, perfilReal, cambiar }}>
        {activo && <CartelVerComo v={activo} onSalir={() => cambiar(null)} />}
        {children}
      </VerComoContext.Provider>
    </AuthContext.Provider>
  );
}

function CartelVerComo({ v, onSalir }: { v: VerComo; onSalir: () => void }) {
  const detalle =
    v.rol === "jugador"
      ? (v.jugadorNombre ?? v.jugadorId)
      : porDivision(v.rol)
        ? (v.divisiones ?? []).map(nombreDivision).join(", ")
        : "todas las divisiones";
  return (
    // No fijo (no tapa la barra ni el menú ☰) y en una sola línea
    <div className="flex items-center gap-3 bg-amber-400 px-4 py-1 text-xs text-fondo">
      <span className="min-w-0 flex-1 truncate" title="Es una simulación: lo que guardes se guarda de verdad.">
        👁 <b>{NOMBRE_ROL[v.rol]}</b> · {detalle} — lo que guardes es real
      </span>
      <Link href="/admin/ver-como/" className="shrink-0 underline">
        Cambiar
      </Link>
      <button onClick={onSalir} className="shrink-0 font-semibold underline">
        Salir
      </button>
    </div>
  );
}

export function useVerComo() {
  return useContext(VerComoContext);
}

export function useAuth() {
  return useContext(AuthContext);
}
