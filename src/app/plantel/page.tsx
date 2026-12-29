"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useEquipos } from "@/components/equipos/useEquipos";
import { FichaJugador } from "@/components/plantel/FichaJugador";
import { DIVISIONES, nombreDivision, RAMAS, VISTAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { leerDisponibilidad } from "@/components/disponibilidad/datos";
import { Semaforo } from "@/components/disponibilidad/Semaforo";
import { disponibilidadDe, ESTADOS_DISPONIBILIDAD, textoDetalle, ORDEN_DISPONIBILIDAD, type EstadoDisponibilidad } from "@/lib/disponibilidad";
import { veDisponibilidad, type Lesion } from "@/lib/lesiones";
import { FotoJugador } from "@/components/perfil/FotoJugador";
import { fechaLocal } from "@/lib/presentismo";
import { contarPorDivision, edad, filtrarJugadores, iniciales, PRIMERA_LINEA, textoPuesto } from "@/lib/plantel";
import { porDivision, type Jugador } from "@/lib/types";

const PUESTOS = [
  ...Array.from({ length: 15 }, (_, i) => ({ valor: String(i + 1), texto: String(i + 1) })),
  { valor: PRIMERA_LINEA, texto: "Primera línea (sin número)" },
];

export default function PlantelPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const puedeVer = perfil && ["admin", "coordinacion", "medico", "preparador", "staff", "manager", "at"].includes(perfil.rol);

  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [error, setError] = useState(false);
  const [division, setDivision] = useState("");
  const [puesto, setPuesto] = useState("");
  const [equipo, setEquipo] = useState("");
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<EstadoDisponibilidad | "">("");
  const [lesiones, setLesiones] = useState<Lesion[] | null>(null);
  const veDispo = veDisponibilidad(perfil);
  const [seleccionado, setSeleccionado] = useState<Jugador | null>(null);
  const cerrarFicha = useCallback(() => setSeleccionado(null), []);
  const { deDivision, nombreEquipo: nombreDeEquipo } = useEquipos(!!puedeVer);
  // Equipo del jugador ("" si su división no tiene equipos)
  const nombreEquipo = (j: Jugador) =>
    deDivision(j.divisionActual).length ? (nombreDeEquipo(j.equipoActual) ?? "Sin asignar") : "";
  const equiposDivision = division ? (VISTAS.find((v) => v.id === division)?.divisiones ?? [division]).flatMap((d) => deDivision(d)) : [];

  useEffect(() => {
    if (!perfil || !puedeVer) return;
    const col = collection(getDb(), "jugadores");
    // Staff: solo sus divisiones (las reglas lo exigen en la consulta)
    const q =
      porDivision(perfil.rol)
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

  // Lesiones abiertas para el semáforo de disponibilidad (solo quienes gestionan lesiones)
  useEffect(() => {
    if (!perfil || !veDispo) return;
    const ids = porDivision(perfil.rol) ? (perfil.divisiones ?? []) : DIVISIONES.map((d) => d.id);
    leerDisponibilidad(perfil, ids)
      .then(setLesiones)
      .catch(() => setLesiones([]));
  }, [perfil, veDispo]);

  const [dispo, detalles] = useMemo(() => {
    const filas = disponibilidadDe(jugadores ?? [], lesiones ?? [], fechaLocal());
    // Tooltip del semáforo: lo básico de la lesión (el PF, desde el resumen) y la condición si está tocado
    const detalles = Object.fromEntries(filas.flatMap((f) => (textoDetalle(f) ? [[f.jugadorId, textoDetalle(f)!]] : [])));
    return [new Map(filas.map((f) => [f.jugadorId, f.estado])), detalles] as const;
  }, [jugadores, lesiones]);

  // ?jugador=ID (desde el Inicio): abre su ficha
  const deLaUrl = useRef(false);
  useEffect(() => {
    if (!jugadores || deLaUrl.current) return;
    deLaUrl.current = true;
    const j = jugadores.find((x) => x.id === new URLSearchParams(window.location.search).get("jugador"));
    if (j) setSeleccionado(j);
  }, [jugadores]);

  const conteo = useMemo(() => contarPorDivision(jugadores ?? []), [jugadores]);
  const visibles = useMemo(
    () => filtrarJugadores(jugadores ?? [], { division, puesto, texto, equipo }).filter((j) => !estado || dispo.get(j.id) === estado),
    [jugadores, division, puesto, texto, equipo, estado, dispo],
  );
  const vistasVisibles = VISTAS.filter((v) => conteo[v.id]); // Plantel incluye M22

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Jugadores</h1>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puedeVer ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            La lista de jugadores es para staff, médicos, preparadores físicos, Capitanía y admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : error ? (
          <p className="mt-6 text-red-400">No se pudo cargar el plantel.</p>
        ) : !jugadores ? (
          <p className="mt-6 text-tenue">Cargando jugadores…</p>
        ) : (
          <>
            {/* Resumen por división */}
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setDivision("");
                  setEquipo("");
                }}
                className={`rounded-full border px-4 py-1.5 text-sm ${division === "" ? "border-acento bg-acento text-fondo" : "border-borde text-suave"}`}
              >
                Todas · {jugadores.length}
              </button>
              {RAMAS.map((rama) => {
                const ds = vistasVisibles.filter((v) => v.divisiones.some((d) => rama.divisiones.includes(d)));
                if (ds.length === 0) return null;
                return (
                  <span key={rama.id} className="flex flex-wrap items-center gap-2">
                    <span className="etiqueta ml-2 text-tenue">{rama.nombre}</span>
                    {ds.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => {
                          setDivision(division === d.id ? "" : d.id);
                          setEquipo("");
                        }}
                        className={`rounded-full border px-4 py-1.5 text-sm ${division === d.id ? "border-acento bg-acento text-fondo" : "border-borde text-suave"}`}
                      >
                        {d.nombre} · {conteo[d.id]}
                      </button>
                    ))}
                  </span>
                );
              })}
            </div>

            {/* Filtros */}
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <input
                type="search"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Buscar por apellido, nombre o DNI"
                aria-label="Buscar jugador"
                className="rounded-xl border border-borde px-3 py-2 text-sm bg-superficie"
              />
              <select
                value={puesto}
                onChange={(e) => setPuesto(e.target.value)}
                className="rounded-xl border border-borde px-3 py-2 text-sm bg-superficie"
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
                disabled={equiposDivision.length === 0}
                title={equiposDivision.length === 0 ? "Elegí una división con equipos" : undefined}
                className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm disabled:opacity-50"
                aria-label="Equipo"
              >
                <option value="">Todos los equipos</option>
                {equiposDivision.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombreCompleto}
                  </option>
                ))}
                {equiposDivision.length > 0 && <option value="sin-equipo">Sin equipo asignado</option>}
              </select>
              {veDispo && lesiones && (
                <select
                  value={estado}
                  onChange={(e) => setEstado(e.target.value as EstadoDisponibilidad | "")}
                  className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm"
                  aria-label="Disponibilidad"
                >
                  <option value="">Toda la disponibilidad</option>
                  {ORDEN_DISPONIBILIDAD.map((e) => (
                    <option key={e} value={e}>
                      {ESTADOS_DISPONIBILIDAD[e].emoji} {ESTADOS_DISPONIBILIDAD[e].texto}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <p className="mt-4 text-sm text-tenue">{visibles.length} jugadores</p>

            {/* Lista: tabla en pantallas grandes, tarjetas en celular */}
            <table className="mt-2 hidden w-full text-left text-sm sm:table">
              <thead className="border-b border-borde text-tenue">
                <tr>
                  <th className="py-2 pr-3 font-medium">Apellido y nombre</th>
                  <th className="py-2 pr-3 font-medium">División</th>
                  <th className="py-2 pr-3 font-medium">Equipo</th>
                  <th className="py-2 pr-3 font-medium">Puesto</th>
                  <th className="py-2 pr-3 font-medium">Edad</th>
                  {veDispo && <th className="py-2 font-medium">Disponibilidad</th>}
                </tr>
              </thead>
              <tbody>
                {visibles.map((j) => (
                  <tr
                    key={j.id}
                    onClick={() => setSeleccionado(j)}
                    className="cursor-pointer border-b border-borde hover:bg-superficie"
                  >
                    <td className="py-2 pr-3 font-medium text-texto">
                      <span className="flex items-center gap-2">
                        <FotoJugador jugadorId={j.id} iniciales={iniciales(j)} tamano="h-8 w-8 text-xs" diferida />
                        {j.apellido}, {j.nombre}
                      </span>
                    </td>
                    <td className="py-2 pr-3">{nombreDivision(j.divisionActual)}</td>
                    <td className="py-2 pr-3">{nombreEquipo(j) || "—"}</td>
                    <td className="py-2 pr-3">{textoPuesto(j)}</td>
                    <td className="py-2 pr-3">{edad(j.fechaNac) ?? "—"}</td>
                    {veDispo && <td className="py-2">{dispo.get(j.id) && lesiones ? <Semaforo estado={dispo.get(j.id)!} conTexto detalle={detalles[j.id]} /> : null}</td>}
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="mt-2 grid gap-2 sm:hidden">
              {visibles.map((j) => (
                <li key={j.id}>
                  <button
                    onClick={() => setSeleccionado(j)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-borde p-3 text-left bg-superficie"
                  >
                    <FotoJugador jugadorId={j.id} iniciales={iniciales(j)} tamano="h-11 w-11 text-sm" diferida />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold text-texto">
                        {veDispo && lesiones && dispo.get(j.id) && <Semaforo estado={dispo.get(j.id)!} detalle={detalles[j.id]} />}
                        {j.apellido}, {j.nombre}
                      </span>
                      <span className="block text-sm text-tenue">
                        {nombreDivision(j.divisionActual)}
                        {nombreEquipo(j) ? ` · ${nombreEquipo(j)}` : ""} · {textoPuesto(j)} · {edad(j.fechaNac) ?? "—"} años
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      {seleccionado && (
        <FichaJugador
          jugador={seleccionado}
          onCerrar={cerrarFicha}
          onApto={(aptoHasta) => {
            setJugadores((js) => js?.map((j) => (j.id === seleccionado.id ? { ...j, aptoHasta } : j)) ?? null);
            setSeleccionado((s) => s && { ...s, aptoHasta });
          }}
          onEditado={(editado) => {
            setJugadores((js) => js?.map((j) => (j.id === editado.id ? editado : j)) ?? null);
            setSeleccionado(editado);
          }}
        />
      )}
    </div>
  );
}
