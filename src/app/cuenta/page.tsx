"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ingresarConGoogle, salir } from "@/components/auth/acciones";
import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { MiFoto } from "@/components/perfil/MiFoto";
import { NOMBRE_ROL } from "@/lib/types";

const MENSAJES_ERROR: Record<string, string> = {
  "auth/popup-closed-by-user": "Cerraste la ventana de Google antes de terminar.",
  "auth/cancelled-popup-request": "Cerraste la ventana de Google antes de terminar.",
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permití ventanas emergentes para este sitio.",
  "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase (auth/unauthorized-domain).",
  "auth/operation-not-allowed": "El ingreso con Google no está habilitado en Firebase (auth/operation-not-allowed).",
};

export default function CuentaPage() {
  const sesion = useAuth();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function ingresar() {
    setError(null);
    try {
      await ingresarConGoogle();
      // Tras el login, al Inicio: muestra el dashboard de cada perfil.
      router.replace("/");
    } catch (e) {
      const code = (e as { code?: string }).code ?? "desconocido";
      setError(MENSAJES_ERROR[code] ?? `No se pudo ingresar (${code}). Probá de nuevo.`);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-12">
        <h1 className="mt-4 titulo text-4xl text-texto">Mi cuenta</h1>

        <div className="mt-8 rounded-2xl border border-borde p-6 bg-superficie">
          {sesion.estado === "cargando" && <p className="text-tenue">Cargando…</p>}

          {sesion.estado === "sinSesion" && (
            <>
              <p className="text-suave">Ingresá con tu cuenta de Google.</p>
              <button
                onClick={ingresar}
                className="mt-4 w-full rounded-xl bg-acento px-4 py-2.5 font-semibold text-fondo hover:bg-acento/90"
              >
                Ingresar con Google
              </button>
              {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
            </>
          )}

          {sesion.estado === "conSesion" && (
            <>
              <p className="font-semibold text-texto">
                {sesion.user.displayName ?? "Sin nombre"}
              </p>
              <p className="text-sm text-tenue">{sesion.user.email}</p>

              <div className="mt-4">
                {sesion.perfil === "cargando" ? (
                  <p className="text-sm text-tenue">Verificando acceso…</p>
                ) : sesion.perfil ? (
                  <span className="inline-block rounded-full bg-acento px-3 py-1 text-sm font-medium text-fondo">
                    {NOMBRE_ROL[sesion.perfil.rol]}
                  </span>
                ) : (
                  <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200">
                    Tu cuenta todavía no tiene acceso. Pedile a un admin del Departamento de
                    Tecnología que te habilite.
                  </p>
                )}
              </div>

              {sesion.perfil !== "cargando" &&
                sesion.perfil &&
                ["admin", "coordinacion", "staff", "manager"].includes(sesion.perfil.rol) && (
                  <Link
                    href="/plantel/"
                    className="mt-6 block w-full rounded-xl bg-acento px-4 py-2.5 text-center font-semibold text-fondo hover:bg-acento/90"
                  >
                    Ver jugadores
                  </Link>
                )}

              {sesion.perfil !== "cargando" && sesion.perfil?.rol === "jugador" && sesion.perfil.jugadorId && (
                <MiFoto
                  jugadorId={sesion.perfil.jugadorId}
                  iniciales={sesion.perfil.nombre
                    .split(" ")
                    .slice(0, 2)
                    .map((p) => p[0] ?? "")
                    .join("")
                    .toUpperCase()}
                />
              )}

              {sesion.perfil !== "cargando" && sesion.perfil?.rol === "jugador" && (
                <Link
                  href="/presentismo/qr/"
                  className="mt-6 block w-full rounded-xl bg-acento px-4 py-2.5 text-center font-semibold text-fondo hover:bg-acento/90"
                >
                  Dar el presente
                </Link>
              )}

              {sesion.perfil !== "cargando" && sesion.perfil?.rol === "admin" && (
                <Link
                  href="/admin/importar/"
                  className="mt-3 block w-full rounded-xl border border-acento px-4 py-2.5 text-center font-semibold text-acento hover:bg-superficie"
                >
                  Importar jugadores de BD.UAR
                </Link>
              )}

              <button
                onClick={() => salir()}
                className="mt-6 w-full rounded-xl border border-borde px-4 py-2.5 font-medium text-suave hover:bg-superficie bg-superficie"
              >
                Salir
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
