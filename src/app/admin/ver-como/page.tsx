"use client";

import { collection, getDocs } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useVerComo, type VerComo } from "@/components/auth/AuthProvider";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { DIVISIONES } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { coincideJugador } from "@/lib/plantel";
import { NOMBRE_ROL, porDivision, type Jugador, type Rol } from "@/lib/types";

// "Ver como" (solo admins): elegir un perfil y ver la app como la vería esa persona.
// Es solo visual: Firestore sigue con los permisos del admin. No crea cuentas ni envía nada (regla de oro).

const ROLES: Rol[] = ["staff", "manager", "at", "medico", "preparador", "nutricionista", "coordinacion", "jugador"];

export default function VerComoPage() {
  const { perfilReal, verComo, cambiar } = useVerComo();
  const router = useRouter();
  const [rol, setRol] = useState<Rol>(verComo?.rol ?? "staff");
  const [divisiones, setDivisiones] = useState<string[]>(verComo?.divisiones ?? []);
  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [buscar, setBuscar] = useState("");
  const [jugador, setJugador] = useState<Jugador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const esAdmin = perfilReal?.rol === "admin";

  useEffect(() => {
    if (!esAdmin || rol !== "jugador" || jugadores) return;
    getDocs(collection(getDb(), "jugadores"))
      .then((s) =>
        setJugadores(
          s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
            .filter((j) => j.activo !== false)
            .sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es")),
        ),
      )
      .catch((e) => setError((e as Error).message));
  }, [esAdmin, rol, jugadores]);

  const listo = porDivision(rol) ? divisiones.length > 0 : rol === "jugador" ? !!jugador : true;

  function entrar() {
    if (!listo) return;
    const v: VerComo =
      porDivision(rol)
        ? { rol, divisiones }
        : rol === "jugador" && jugador
          ? { rol, jugadorId: jugador.id, jugadorNombre: `${jugador.apellido}, ${jugador.nombre}` }
          : { rol };
    cambiar(v);
    router.push("/");
  }

  const encontrados = buscar.trim() ? (jugadores ?? []).filter((j) => coincideJugador(j, buscar)).slice(0, 20) : [];

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Ver como</h1>
        {perfilReal && !esAdmin ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es solo para admins.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave">
              Elegí un perfil y mirá la app como la vería esa persona: menú, Inicio, fichas y pantallas. Es una simulación
              visual: los datos se leen con tus permisos de admin y lo que guardes se guarda de verdad. Los permisos reales
              están en la tabla de accesos (docs/accesos.md).
            </p>

            <h2 className="etiqueta mt-6 text-tenue">Perfil</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {ROLES.map((r) => (
                <Opcion key={r} activo={rol === r} onClick={() => setRol(r)}>
                  {NOMBRE_ROL[r]}
                </Opcion>
              ))}
            </div>

            {porDivision(rol) && (
              <>
                <h2 className="etiqueta mt-6 text-tenue">Divisiones</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DIVISIONES.map((d) => (
                    <Opcion
                      key={d.id}
                      activo={divisiones.includes(d.id)}
                      onClick={() =>
                        setDivisiones(divisiones.includes(d.id) ? divisiones.filter((x) => x !== d.id) : [...divisiones, d.id])
                      }
                    >
                      {d.nombre}
                    </Opcion>
                  ))}
                </div>
              </>
            )}

            {rol === "jugador" && (
              <>
                <h2 className="etiqueta mt-6 text-tenue">Jugador</h2>
                {jugador ? (
                  <p className="mt-2 text-sm text-texto">
                    {jugador.apellido}, {jugador.nombre}{" "}
                    <button onClick={() => setJugador(null)} className="ml-2 text-acento hover:underline">
                      Cambiar
                    </button>
                  </p>
                ) : (
                  <>
                    <input
                      type="search"
                      value={buscar}
                      onChange={(e) => setBuscar(e.target.value)}
                      placeholder="Buscar por apellido, nombre o DNI"
                      aria-label="Buscar jugador"
                      className="mt-2 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
                    />
                    {!jugadores && !error && <p className="mt-2 text-sm text-tenue">Cargando jugadores…</p>}
                    <ul className="mt-2">
                      {encontrados.map((j) => (
                        <li key={j.id}>
                          <button
                            onClick={() => setJugador(j)}
                            className="w-full rounded-lg px-2 py-1.5 text-left text-sm text-texto hover:bg-superficie-alta"
                          >
                            {j.apellido}, {j.nombre}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}

            {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={entrar}
                disabled={!listo}
                className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
              >
                Ver como {NOMBRE_ROL[rol]}
              </button>
              {verComo && (
                <button onClick={() => cambiar(null)} className="text-sm text-suave hover:underline">
                  Salir de la simulación
                </button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
