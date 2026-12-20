"use client";

import { collection, getDocs, type Timestamp } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { mesAR, ordenarPorUltimo, resumirIngresos, type Ingreso } from "@/lib/ingresos";
import { NOMBRE_ROL, type Perfil, type Rol } from "@/lib/types";

// Registro de ingresos (solo admins): cuántas veces inició sesión cada usuario y cuándo fue la última.
// Cuenta cada "Ingresar con Google". El registro empezó a contar cuando se publicó esta sección.

interface Fila extends Ingreso {
  rol: Rol | null;
  division: string; // división del jugador o divisiones del staff
}

const fecha = (d: Date | null) =>
  d ? d.toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

export default function IngresosPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const esAdmin = perfil?.rol === "admin";
  const sinPermiso = sesion.estado === "conSesion" && sesion.perfil !== "cargando" && !esAdmin;
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Rol | "" | "sinPerfil">("");

  useEffect(() => {
    if (!esAdmin) return;
    const db = getDb();
    Promise.all([getDocs(collection(db, "ingresos")), getDocs(collection(db, "users")), getDocs(collection(db, "jugadores"))])
      .then(([ing, usr, jug]) => {
        const perfiles = new Map(usr.docs.map((d) => [d.id, d.data() as Perfil]));
        const divJugador = new Map(jug.docs.map((d) => [d.id, (d.data().divisionActual as string | undefined) ?? ""]));
        setFilas(
          ing.docs.map((d) => {
            const x = d.data();
            const p = perfiles.get(d.id);
            const division = p?.jugadorId
              ? nombreDivision(divJugador.get(p.jugadorId) ?? "")
              : (p?.divisiones ?? []).map(nombreDivision).join(", ");
            return {
              uid: d.id,
              email: (x.email as string) ?? "",
              nombre: (x.nombre as string) ?? "",
              total: (x.total as number) ?? 0,
              porMes: (x.porMes as Record<string, number>) ?? {},
              primero: (x.primero as Timestamp | undefined)?.toDate() ?? null,
              ultimo: (x.ultimo as Timestamp | undefined)?.toDate() ?? null,
              rol: p?.rol ?? null,
              division,
            };
          }),
        );
      })
      .catch((e) => setError((e as Error).message));
  }, [esAdmin]);

  const [ahora] = useState(() => new Date());
  const mes = mesAR(ahora);
  const resumen = useMemo(() => filas && resumirIngresos(filas, ahora), [filas, ahora]);
  const roles = useMemo(() => [...new Set((filas ?? []).map((f) => f.rol).filter((r): r is Rol => !!r))], [filas]);
  const visibles = useMemo(
    () =>
      ordenarPorUltimo(filas ?? []).filter((f) =>
        filtro === "" ? true : filtro === "sinPerfil" ? !f.rol : f.rol === filtro,
      ),
    [filas, filtro],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Ingresos</h1>
        {sesion.estado === "sinSesion" ? (
          <p className="mt-6 text-sm text-suave">
            <Link href="/cuenta/" className="underline">
              Ingresá
            </Link>{" "}
            para ver esta sección.
          </p>
        ) : sinPermiso ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es solo para admins.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave">
              Cuántas veces inició sesión cada persona (cada &quot;Ingresar con Google&quot;). Quien ya tiene la sesión
              guardada y vuelve a abrir la app no suma. El registro cuenta desde que se publicó esta sección.
            </p>
            {error && <p className="mt-6 text-sm text-red-400">No se pudieron leer los datos: {error}</p>}
            {!filas && !error && <p className="mt-6 text-sm text-tenue">Cargando…</p>}
            {filas && resumen && (
              <>
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Usuarios", resumen.usuarios],
                    ["Activos 7 días", resumen.activos7],
                    ["Activos 30 días", resumen.activos30],
                    ["Ingresos del mes", resumen.ingresosMes],
                  ].map(([t, n]) => (
                    <div key={t} className="rounded-2xl border border-borde bg-superficie p-4">
                      <p className="etiqueta text-tenue">{t}</p>
                      <p className="titulo mt-1 text-3xl text-texto">{n}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <label htmlFor="f-rol" className="etiqueta text-tenue">
                    Perfil
                  </label>
                  <select
                    id="f-rol"
                    value={filtro}
                    onChange={(e) => setFiltro(e.target.value as Rol | "" | "sinPerfil")}
                    className="rounded-lg border border-borde bg-panel px-3 py-1.5 text-sm text-texto"
                  >
                    <option value="">Todos</option>
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {NOMBRE_ROL[r]}
                      </option>
                    ))}
                    <option value="sinPerfil">Sin perfil</option>
                  </select>
                  <span className="text-sm text-tenue">{visibles.length} personas</span>
                </div>

                {visibles.length === 0 ? (
                  <p className="mt-4 text-sm text-tenue">Todavía no hay ingresos registrados.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-2xl border border-borde bg-superficie">
                    <table className="w-full text-sm">
                      <thead className="text-left text-tenue">
                        <tr>
                          <th className="px-3 py-2 font-medium">Persona</th>
                          <th className="px-3 py-2 font-medium">Perfil</th>
                          <th className="px-3 py-2 text-right font-medium">Este mes</th>
                          <th className="px-3 py-2 text-right font-medium">Total</th>
                          <th className="px-3 py-2 font-medium">Último</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibles.map((f) => (
                          <tr key={f.uid} className="border-t border-borde text-texto">
                            <td className="px-3 py-2">
                              <p>{f.nombre}</p>
                              <p className="text-xs break-all text-tenue">{f.email}</p>
                            </td>
                            <td className="px-3 py-2">
                              <p>{f.rol ? NOMBRE_ROL[f.rol] : "Sin perfil"}</p>
                              {f.division && <p className="text-xs text-tenue">{f.division}</p>}
                            </td>
                            <td className="px-3 py-2 text-right">{f.porMes[mes] ?? 0}</td>
                            <td className="px-3 py-2 text-right">{f.total}</td>
                            <td className="px-3 py-2 whitespace-nowrap text-suave">{fecha(f.ultimo)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
