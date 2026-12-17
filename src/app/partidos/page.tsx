"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BotonLinkFamilias } from "@/components/confirmaciones/BotonLinkFamilias";
import { KpisConfirmacion } from "@/components/confirmaciones/KpisConfirmacion";
import { useEquipos } from "@/components/equipos/useEquipos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerLesionesAbiertas } from "@/components/disponibilidad/datos";
import { borrarPartido, guardarPartido, leerPartidos } from "@/components/partidos/datos";
import { FormPartido } from "@/components/partidos/FormPartido";
import { EscudosPartido } from "@/components/partidos/EscudoRival";
import { ItemPartido, PastillaResultado } from "@/components/partidos/ItemPartido";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { esInfantil } from "@/lib/confirmaciones";
import { DIVISIONES, nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { disponibilidadDe, type EstadoDisponibilidad } from "@/lib/disponibilidad";
import { cargaPartidos, claveEquipo, resumenPorEquipo, tituloPartido, type Partido } from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";
import { porDivision, type Jugador } from "@/lib/types";

// Partidos: fixture, resultados y planilla por equipo. Cargan el staff de la división, coordinación y admin.
// Regla de oro: no se envía nada a los jugadores.

interface Datos {
  partidos: Partido[];
  jugadores: Jugador[];
  estados: Record<string, EstadoDisponibilidad>; // disponibilidad de hoy
}

export default function PartidosPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const carga = cargaPartidos(perfil); // admin, Capitanía, staff y manager
  const puede = carga || perfil?.rol === "at"; // el asistente táctico solo consulta
  const misDivisiones = useMemo(
    () => (porDivision(perfil?.rol) ? DIVISIONES.filter((d) => perfil.divisiones?.includes(d.id)) : DIVISIONES),
    [perfil],
  );
  const { deDivision, nombreEquipo } = useEquipos(puede);
  const confirmar = useConfirmar();

  const [division, setDivision] = useState("");
  const [equipo, setEquipo] = useState(""); // "" = todos
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<Partido | "nuevo" | null>(null);
  const [pedido, setPedido] = useState<string | null>(null); // ?partido=ID
  const div = division || misDivisiones[0]?.id || "";
  const equipos = deDivision(div);
  const hoy = fechaLocal();

  // ?division=X&partido=ID (desde el Inicio)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const d = q.get("division");
    if (d) setDivision(d);
    setPedido(q.get("partido"));
  }, []);

  const cargar = useCallback(async () => {
    if (!div) return;
    setDatos(null);
    setError(null);
    try {
      const [partidos, js, lesiones] = await Promise.all([
        leerPartidos([div]),
        getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "==", div))),
        leerLesionesAbiertas([div]).catch(() => []),
      ]);
      const jugadores = js.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
        .filter((j) => j.activo !== false)
        .sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"));
      setDatos({
        partidos,
        jugadores,
        estados: Object.fromEntries(disponibilidadDe(jugadores, lesiones, fechaLocal()).map((f) => [f.jugadorId, f.estado])),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div]);

  useEffect(() => {
    if (puede) cargar();
  }, [puede, cargar]);

  useEffect(() => {
    if (!pedido || !datos) return;
    const p = datos.partidos.find((x) => x.id === pedido);
    if (p && carga) setAbierto(p);
    setPedido(null);
  }, [pedido, datos, carga]);

  const visibles = (datos?.partidos ?? []).filter((p) => !equipo || claveEquipo(p) === equipo);
  const proximos = visibles.filter((p) => p.estado === "programado" && p.fecha >= hoy).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const pasados = visibles.filter((p) => !proximos.includes(p)).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const claves = equipos.length ? equipos.map((e) => e.id) : [div];
  const resumenes = resumenPorEquipo(equipo ? [equipo] : claves, datos?.partidos ?? [], hoy);
  const nombreClave = (c: string) => nombreEquipo(c) ?? nombreDivision(c);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Partidos</h1>
            {div && <p className="etiqueta mt-1 text-acento">{nombreDivision(div)} · Temporada {TEMPORADA_ACTUAL}</p>}
          </div>
          {carga && datos && (
            <button onClick={() => setAbierto("nuevo")} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              + Nuevo partido
            </button>
          )}
        </div>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puede ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el staff, Capitanía y admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : !div ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Todavía no tenés divisiones asignadas.</p>
        ) : (
          <>
            {misDivisiones.length > 1 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {misDivisiones.map((d) => (
                  <Opcion
                    key={d.id}
                    activo={div === d.id}
                    onClick={() => {
                      setDivision(d.id);
                      setEquipo("");
                    }}
                  >
                    {d.nombre}
                  </Opcion>
                ))}
              </div>
            )}
            {equipos.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Opcion activo={!equipo} onClick={() => setEquipo("")}>
                  Todos
                </Opcion>
                {equipos.map((e) => (
                  <Opcion key={e.id} activo={equipo === e.id} onClick={() => setEquipo(e.id)}>
                    {e.nombreCompleto}
                  </Opcion>
                ))}
              </div>
            )}

            {error ? (
              <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
            ) : !datos ? (
              <p className="mt-6 text-tenue">Cargando…</p>
            ) : (
              <>
                {/* Resumen por equipo */}
                {resumenes.length > 0 && (
                  <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {resumenes.map((r) => (
                      <section key={r.clave} className="rounded-2xl border border-borde bg-superficie p-4">
                        <p className="etiqueta text-tenue">{nombreClave(r.clave)}</p>
                        <p className="titulo mt-1 text-3xl text-texto">
                          {r.g}-{r.e}-{r.p}
                        </p>
                        <p className="text-xs text-suave">
                          G-E-P · {r.pf} a favor, {r.pc} en contra
                          {r.racha && ` · racha ${r.racha}`}
                        </p>
                        {r.ultimos.length > 0 && (
                          <div className="mt-2 flex gap-1">
                            {r.ultimos.map((x, i) => (
                              <PastillaResultado key={i} r={x} />
                            ))}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                )}

                {esInfantil(div) && <KpisConfirmacion divisionId={div} />}

                <h2 className="etiqueta mt-8 text-tenue">Próximos</h2>
                {proximos.length === 0 ? (
                  <p className="mt-2 text-sm text-suave">No hay partidos programados.</p>
                ) : (
                  <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-4">
                    {proximos.map((p) => (
                      <li key={p.id} className="border-t border-borde first:border-t-0">
                        <ItemPartido p={p} equipo={!equipo && equipos.length ? (nombreEquipo(p.equipoId) ?? "Todos") : undefined} onClick={carga ? () => setAbierto(p) : undefined} />
                      </li>
                    ))}
                  </ul>
                )}

                <h2 className="etiqueta mt-8 text-tenue">Jugados</h2>
                {pasados.length === 0 ? (
                  <p className="mt-2 text-sm text-suave">Todavía no hay partidos jugados esta temporada.</p>
                ) : (
                  <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-4">
                    {pasados.map((p) => (
                      <li key={p.id} className="border-t border-borde first:border-t-0">
                        <ItemPartido p={p} equipo={!equipo && equipos.length ? (nombreEquipo(p.equipoId) ?? "Todos") : undefined} onClick={carga ? () => setAbierto(p) : undefined} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </main>

      {abierto && datos && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Partido">
          <button aria-label="Cerrar" onClick={() => setAbierto(null)} className="absolute inset-0 bg-black/60" />
          <aside className="relative h-full w-full max-w-2xl overflow-y-auto bg-panel px-6 pt-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="titulo flex items-center gap-3 text-2xl text-texto">
                  {abierto !== "nuevo" && <EscudosPartido p={abierto} tam={40} />}
                  {abierto === "nuevo" ? "Nuevo partido" : tituloPartido(abierto)}
                </h2>
                <p className="text-sm text-acento">{nombreDivision(div)}</p>
                {abierto !== "nuevo" && (
                  <div className="flex flex-wrap items-start gap-x-3">
                    <Link href={`/partidos/vivo/?id=${abierto.id}`} className="etiqueta corte-angulo mt-3 inline-block bg-acento px-4 py-2 text-fondo hover:bg-acento/90">
                      Día de partido →
                    </Link>
                    {abierto.mapa && (
                      <a
                        href={abierto.mapa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="etiqueta corte-angulo mt-3 inline-block border border-borde px-4 py-2 text-suave hover:bg-superficie-alta"
                      >
                        Cómo llegar 📍
                      </a>
                    )}
                    {abierto.estado === "programado" && (
                      <BotonLinkFamilias
                        partido={abierto}
                        jugadores={datos.jugadores}
                        equipo={nombreEquipo(abierto.equipoId) ?? nombreDivision(div)}
                        uid={uid}
                      />
                    )}
                  </div>
                )}
              </div>
              <button onClick={() => setAbierto(null)} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
                ×
              </button>
            </div>
            <FormPartido
              key={abierto === "nuevo" ? "nuevo" : abierto.id}
              partido={abierto === "nuevo" ? null : abierto}
              divisionId={div}
              partidos={datos.partidos}
              equipos={equipos}
              jugadores={datos.jugadores}
              estados={datos.estados}
              onCancelar={() => setAbierto(null)}
              onGuardar={async (equipoId, d, planilla, formacionDe) => {
                await guardarPartido({ id: abierto === "nuevo" ? null : abierto.id, divisionId: div, equipoId, datos: d, planilla, uid, formacionDe });
                setAbierto(null);
                cargar();
              }}
              onBorrar={
                abierto === "nuevo"
                  ? undefined
                  : async () => {
                      const ok = await confirmar({
                        titulo: "Borrar partido",
                        mensaje: <p>Se borra el partido contra {abierto.rival} con su resultado y planilla.</p>,
                        confirmar: "Borrar",
                        peligro: true,
                      });
                      if (!ok) return;
                      await borrarPartido(abierto.id);
                      setAbierto(null);
                      cargar();
                    }
              }
            />
          </aside>
        </div>
      )}
    </div>
  );
}
