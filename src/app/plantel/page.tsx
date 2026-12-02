"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { FichaJugador } from "@/components/plantel/FichaJugador";
import { DIVISIONES, EQUIPOS_MAYORES } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { contarPorDivision, edad, filtrarJugadores, PRIMERA_LINEA, textoPuesto } from "@/lib/plantel";
import type { Jugador } from "@/lib/types";

const PUESTOS = [
  ...Array.from({ length: 15 }, (_, i) => ({ valor: String(i + 1), texto: String(i + 1) })),
  { valor: PRIMERA_LINEA, texto: "Primera línea (sin número)" },
];

const nombreDivision = (id: string) => DIVISIONES.find((d) => d.id === id)?.nombre ?? id.toUpperCase();
const nombreEquipo = (j: Jugador) =>
  j.divisionActual !== "mayores" ? "" : (EQUIPOS_MAYORES.find((e) => e.id === j.equipoActual)?.nombre ?? "Sin asignar");

export default function PlantelPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const puedeVer = perfil && ["admin", "coordinacion", "staff"].includes(perfil.rol);

  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [error, setError] = useState(false);
  const [division, setDivision] = useState("");
  const [puesto, setPuesto] = useState("");
  const [equipo, setEquipo] = useState("");
  const [texto, setTexto] = useState("");
  const [seleccionado, setSeleccionado] = useState<Jugador | null>(null);
  const cerrarFicha = useCallback(() => setSeleccionado(null), []);

  useEffect(() => {
    if (!perfil || !puedeVer) return;
    const col = collection(getDb(), "jugadores");
    // Staff: solo sus divisiones (las reglas lo exigen en la consulta)
    const q =
      perfil.rol === "staff"
        ? query(col, where("divisionActual", "in", perfil.divisiones?.length ? perfil.divisiones : ["-"]))
        : query(col);
    getDocs(q)
      .then((snap) =>
        setJugadores(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
            .filter((j) => j.activo !== false),
        ),
      )
      .catch(() => setError(true));
  }, [perfil, puedeVer]);

  const conteo = useMemo(() => contarPorDivision(jugadores ?? []), [jugadores]);
  const visibles = useMemo(
    () => filtrarJugadores(jugadores ?? [], { division, puesto, texto, equipo }),
    [jugadores, division, puesto, texto, equipo],
  );
  const divisionesVisibles = DIVISIONES.filter((d) => conteo[d.id]);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-bold text-cuba-azul">Plantel</h1>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-neutral-500">Cargando…</p>
        ) : !puedeVer ? (
          <p className="mt-6 rounded-md bg-amber-50 p-4 text-amber-800">
            El plantel es para staff, coordinación y admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : error ? (
          <p className="mt-6 text-red-600">No se pudo cargar el plantel.</p>
        ) : !jugadores ? (
          <p className="mt-6 text-neutral-500">Cargando jugadores…</p>
        ) : (
          <>
            {/* Resumen por división */}
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                onClick={() => setDivision("")}
                className={`rounded-full border px-4 py-1.5 text-sm ${division === "" ? "border-cuba-azul bg-cuba-azul text-cuba-blanco" : "border-neutral-300 text-neutral-700"}`}
              >
                Todas · {jugadores.length}
              </button>
              {divisionesVisibles.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDivision(division === d.id ? "" : d.id)}
                  className={`rounded-full border px-4 py-1.5 text-sm ${division === d.id ? "border-cuba-azul bg-cuba-azul text-cuba-blanco" : "border-neutral-300 text-neutral-700"}`}
                >
                  {d.nombre} · {conteo[d.id]}
                </button>
              ))}
            </div>

            {/* Filtros */}
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <input
                type="search"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Buscar por apellido o nombre"
                className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
              />
              <select
                value={puesto}
                onChange={(e) => setPuesto(e.target.value)}
                className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
                aria-label="Puesto"
              >
                <option value="">Todos los puestos</option>
                {PUESTOS.map((p) => (
                  <option key={p.valor} value={p.valor}>
                    {p.texto}
                  </option>
                ))}
              </select>
              <select
                value={equipo}
                onChange={(e) => setEquipo(e.target.value)}
                className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
                aria-label="Equipo"
              >
                <option value="">Todos los equipos</option>
                {EQUIPOS_MAYORES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
                <option value="sin-equipo">Mayores sin asignar</option>
              </select>
            </div>

            <p className="mt-4 text-sm text-neutral-500">{visibles.length} jugadores</p>

            {/* Lista: tabla en pantallas grandes, tarjetas en celular */}
            <table className="mt-2 hidden w-full text-left text-sm sm:table">
              <thead className="border-b border-neutral-200 text-neutral-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Apellido y nombre</th>
                  <th className="py-2 pr-3 font-medium">División</th>
                  <th className="py-2 pr-3 font-medium">Equipo</th>
                  <th className="py-2 pr-3 font-medium">Puesto</th>
                  <th className="py-2 font-medium">Edad</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((j) => (
                  <tr
                    key={j.id}
                    onClick={() => setSeleccionado(j)}
                    className="cursor-pointer border-b border-neutral-100 hover:bg-cuba-azul/5"
                  >
                    <td className="py-2 pr-3 font-medium text-cuba-negro">
                      {j.apellido}, {j.nombre}
                    </td>
                    <td className="py-2 pr-3">{nombreDivision(j.divisionActual)}</td>
                    <td className="py-2 pr-3">{nombreEquipo(j) || "—"}</td>
                    <td className="py-2 pr-3">{textoPuesto(j)}</td>
                    <td className="py-2">{edad(j.fechaNac) ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="mt-2 grid gap-2 sm:hidden">
              {visibles.map((j) => (
                <li key={j.id}>
                  <button
                    onClick={() => setSeleccionado(j)}
                    className="w-full rounded-lg border border-neutral-200 p-3 text-left"
                  >
                    <p className="font-semibold text-cuba-negro">
                      {j.apellido}, {j.nombre}
                    </p>
                    <p className="text-sm text-neutral-600">
                      {nombreDivision(j.divisionActual)}
                      {nombreEquipo(j) ? ` · ${nombreEquipo(j)}` : ""} · {textoPuesto(j)} · {edad(j.fechaNac) ?? "—"} años
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      {seleccionado && <FichaJugador jugador={seleccionado} onCerrar={cerrarFicha} />}
    </div>
  );
}
