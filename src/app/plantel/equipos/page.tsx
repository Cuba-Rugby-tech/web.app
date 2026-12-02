"use client";

import { collection, doc, getDocs, query, where, writeBatch } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { FichaJugador } from "@/components/plantel/FichaJugador";
import { agruparPorEquipo, registrarCambio, resumenPuestos, SIN_EQUIPO } from "@/lib/equipos";
import { EQUIPOS_MAYORES, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { filtrarJugadores, PRIMERA_LINEA, textoPuesto } from "@/lib/plantel";
import type { Jugador } from "@/lib/types";

const COLUMNAS = [...EQUIPOS_MAYORES.map((e) => ({ id: e.id, nombre: e.nombre })), { id: SIN_EQUIPO, nombre: "Sin asignar" }];
const MAX_POR_LOTE = 100;

export default function EquiposPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const puedeEditar =
    !!perfil &&
    (perfil.rol === "admin" ||
      perfil.rol === "coordinacion" ||
      (perfil.rol === "staff" && (perfil.divisiones ?? []).includes("mayores")));

  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [cambios, setCambios] = useState<Map<string, string | null>>(new Map());
  const [texto, setTexto] = useState("");
  const [puesto, setPuesto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [seleccionado, setSeleccionado] = useState<Jugador | null>(null);
  const cerrarFicha = useCallback(() => setSeleccionado(null), []);

  const cargar = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "in", ["mayores"])));
      setJugadores(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) })).filter((j) => j.activo !== false),
      );
    } catch (e) {
      setMensaje({ tipo: "error", texto: `No se pudo cargar el plantel: ${(e as Error).message}` });
    }
  }, []);

  useEffect(() => {
    if (puedeEditar) cargar();
  }, [puedeEditar, cargar]);

  // Avisar si se intenta salir con cambios sin guardar
  useEffect(() => {
    if (cambios.size === 0) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [cambios.size]);

  const filtrados = useMemo(
    () => filtrarJugadores(jugadores ?? [], { division: "", puesto, texto }),
    [jugadores, puesto, texto],
  );
  const grupos = useMemo(
    () => agruparPorEquipo(filtrados, EQUIPOS_MAYORES.map((e) => e.id), cambios),
    [filtrados, cambios],
  );

  function mover(j: Jugador, destino: string) {
    setMensaje(null);
    setCambios((c) => registrarCambio(c, j, destino === SIN_EQUIPO ? null : destino));
  }

  async function guardar() {
    setGuardando(true);
    setMensaje(null);
    try {
      const db = getDb();
      const temporada = String(TEMPORADA_ACTUAL);
      const lista = [...cambios.entries()];
      for (let i = 0; i < lista.length; i += MAX_POR_LOTE / 2) {
        const lote = writeBatch(db);
        for (const [id, equipo] of lista.slice(i, i + MAX_POR_LOTE / 2)) {
          lote.update(doc(db, "jugadores", id), { equipoActual: equipo });
          lote.update(doc(db, "jugadores", id, "temporadas", temporada), { equipoId: equipo });
        }
        await lote.commit();
      }
      setMensaje({ tipo: "ok", texto: `Guardado: ${lista.length} cambios de equipo.` });
      setCambios(new Map());
      await cargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: `No se pudo guardar: ${(e as Error).message}` });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Equipos de Mayores</h1>
            <p className="etiqueta mt-1 text-acento">Temporada {TEMPORADA_ACTUAL}</p>
          </div>
          {puedeEditar && jugadores && (
            <div className="flex items-center gap-2">
              {cambios.size > 0 && (
                <button
                  onClick={() => setCambios(new Map())}
                  disabled={guardando}
                  className="rounded-xl border border-borde px-3 py-2 text-sm text-suave hover:bg-superficie"
                >
                  Descartar
                </button>
              )}
              <button
                onClick={guardar}
                disabled={cambios.size === 0 || guardando}
                className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
              >
                {guardando ? "Guardando…" : `Guardar cambios (${cambios.size})`}
              </button>
            </div>
          )}
        </div>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puedeEditar ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Los equipos de Mayores los arman admins, coordinación y el staff de Mayores.{" "}
            <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
          </p>
        ) : !jugadores ? (
          <p className="mt-6 text-tenue">Cargando jugadores…</p>
        ) : (
          <>
            {mensaje && (
              <p className={`mt-4 rounded-xl p-3 text-sm ${mensaje.tipo === "ok" ? "bg-green-500/15 text-green-200" : "bg-red-500/15 text-red-300"}`}>
                {mensaje.texto}
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                type="search"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Buscar por apellido o nombre"
                className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm"
              />
              <select
                value={puesto}
                onChange={(e) => setPuesto(e.target.value)}
                className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm"
                aria-label="Puesto"
              >
                <option value="">Todos los puestos</option>
                {Array.from({ length: 15 }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>
                    {i + 1}
                  </option>
                ))}
                <option value={PRIMERA_LINEA}>Primera línea (sin número)</option>
              </select>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {COLUMNAS.map((col) => {
                const lista = grupos[col.id] ?? [];
                const r = resumenPuestos(lista);
                return (
                  <section key={col.id} className="flex flex-col overflow-hidden rounded-2xl border border-borde bg-superficie">
                    <header className={`border-b-2 px-3 py-2 ${col.id === SIN_EQUIPO ? "border-borde bg-superficie-alta" : "border-acento bg-cuba-azul"}`}>
                      <p className="titulo text-texto">
                        {col.nombre} · {lista.length}
                      </p>
                      <p className="text-xs text-suave">
                        {r.forwards} forwards · {r.backs} backs{r.sinPuesto ? ` · ${r.sinPuesto} s/puesto` : ""}
                      </p>
                    </header>
                    <ul className="flex-1 space-y-2 p-2">
                      {lista.map((j) => {
                        const cambiado = cambios.has(j.id);
                        return (
                          <li
                            key={j.id}
                            className={`rounded-xl border bg-panel p-2 ${cambiado ? "border-amber-400 ring-1 ring-amber-300/60" : "border-borde"}`}
                          >
                            <button onClick={() => setSeleccionado(j)} className="block w-full text-left">
                              <span className="block text-sm font-medium text-texto">
                                {j.apellido}, {j.nombre}
                              </span>
                              <span className="block text-xs text-tenue">{textoPuesto(j)}</span>
                            </button>
                            <select
                              value={col.id}
                              onChange={(e) => mover(j, e.target.value)}
                              className="mt-1 w-full rounded-lg border border-borde px-1 py-0.5 text-xs"
                              aria-label={`Equipo de ${j.apellido}`}
                            >
                              {COLUMNAS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.nombre}
                                </option>
                              ))}
                            </select>
                          </li>
                        );
                      })}
                      {lista.length === 0 && <li className="p-2 text-center text-xs text-tenue">Sin jugadores</li>}
                    </ul>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </main>
      {seleccionado && <FichaJugador jugador={seleccionado} onCerrar={cerrarFicha} />}
    </div>
  );
}
