"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BotonLinkResultados } from "@/components/resultados/BotonLinkResultados";
import { actualizarResultadosSiHay } from "@/components/resultados/datos";
import { KpisConfirmacion } from "@/components/confirmaciones/KpisConfirmacion";
import { PanelConvocatoria } from "@/components/confirmaciones/PanelConvocatoria";
import { useEquipos } from "@/components/equipos/useEquipos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerLesionesAbiertas } from "@/components/disponibilidad/datos";
import { borrarPartido, guardarPartido, leerPartidos } from "@/components/partidos/datos";
import { FormPartido } from "@/components/partidos/FormPartido";
import { TituloConEscudos } from "@/components/partidos/EscudoRival";
import { SincronizarAgenda } from "@/components/partidos/SincronizarAgenda";
import { fechaPartido, ItemPartido, PastillaResultado } from "@/components/partidos/ItemPartido";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { esInfantil } from "@/lib/confirmaciones";
import { DIVISIONES, nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { condicionesDe, disponibilidadDe, type EstadoDisponibilidad } from "@/lib/disponibilidad";
import { cargaPartidos, claveEquipo, resumenPorEquipo, type Partido } from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";
import { porDivision, type Jugador } from "@/lib/types";

// Partidos: fixture, resultados y planilla por equipo. Cargan el staff de la división, coordinación y admin.
// Regla de oro: no se envía nada a los jugadores.

// Temporadas que se pueden consultar: la anterior, la actual y la siguiente (fixture cargado de antemano).
// Fuera de la actual solo se ven y editan partidos: crear, convocatorias y Día de partido van por la actual.
const TEMPORADAS = [TEMPORADA_ACTUAL - 1, TEMPORADA_ACTUAL, TEMPORADA_ACTUAL + 1];

interface Datos {
  partidos: Partido[]; // de la temporada elegida
  siguientes: Partido[]; // de la temporada siguiente (solo si se mira la actual): suman a "Próximos"
  jugadores: Jugador[];
  estados: Record<string, EstadoDisponibilidad>; // disponibilidad de hoy
  condiciones: Record<string, string>; // con qué juegan los "tocados" (si se ven las lesiones)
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
  const [solapa, setSolapa] = useState<"partidos" | "convocatorias">("partidos");
  const [convocatoria, setConvocatoria] = useState<string | null>(null); // fecha de la convocatoria abierta
  const [temporada, setTemporada] = useState(TEMPORADA_ACTUAL);
  const esActual = temporada === TEMPORADA_ACTUAL;
  const div = division || misDivisiones[0]?.id || "";
  const equipos = deDivision(div);
  const hoy = fechaLocal();

  // ?division=X&partido=ID (desde el Inicio)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const d = q.get("division");
    if (d) setDivision(d);
    setPedido(q.get("partido"));
    if (q.get("vista") === "convocatorias") setSolapa("convocatorias");
    if (q.get("fecha")) setConvocatoria(q.get("fecha"));
    const t = Number(q.get("temporada"));
    if (TEMPORADAS.includes(t)) setTemporada(t);
  }, []);

  const cargar = useCallback(async () => {
    if (!div) return;
    setDatos(null);
    setError(null);
    try {
      const [partidos, siguientes, js, lesiones] = await Promise.all([
        leerPartidos([div], temporada),
        temporada === TEMPORADA_ACTUAL ? leerPartidos([div], TEMPORADA_ACTUAL + 1) : Promise.resolve([]),
        getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "==", div))),
        leerLesionesAbiertas([div]).catch(() => []),
      ]);
      const jugadores = js.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
        .filter((j) => j.activo !== false)
        .sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"));
      const filas = disponibilidadDe(jugadores, lesiones, fechaLocal());
      setDatos({
        partidos,
        siguientes,
        jugadores,
        estados: Object.fromEntries(filas.map((f) => [f.jugadorId, f.estado])),
        condiciones: condicionesDe(filas),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div, temporada]);

  useEffect(() => {
    if (puede) cargar();
  }, [puede, cargar]);

  useEffect(() => {
    if (!pedido || !datos) return;
    const p = [...datos.partidos, ...datos.siguientes].find((x) => x.id === pedido);
    if (p && carga) setAbierto(p);
    setPedido(null);
  }, [pedido, datos, carga]);

  const delEquipo = (ps: Partido[]) => ps.filter((p) => !equipo || claveEquipo(p) === equipo);
  const visibles = delEquipo(datos?.partidos ?? []);
  const esProximo = (p: Partido) => p.estado === "programado" && p.fecha >= hoy;
  // Próximos: de la temporada elegida y, si es la actual, también los de la siguiente (sin elegir el año)
  const proximos = [...visibles, ...delEquipo(datos?.siguientes ?? [])].filter(esProximo).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const pasados = visibles.filter((p) => !esProximo(p)).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const todos = [...(datos?.partidos ?? []), ...(datos?.siguientes ?? [])];
  const claves = equipos.length ? equipos.map((e) => e.id) : [div];
  const resumenes = resumenPorEquipo(equipo ? [equipo] : claves, todos, hoy);
  const nombreClave = (c: string) => nombreEquipo(c) ?? nombreDivision(c);
  // Convocatorias: una por día con partidos (toda la división citada junta; los suspendidos no cuentan)
  const delDia = (f: string) => (datos?.partidos ?? []).filter((p) => p.fecha === f && p.estado !== "suspendido");
  const fechas = [...new Set((datos?.partidos ?? []).filter((p) => p.estado !== "suspendido").map((p) => p.fecha))];
  const convProximas = fechas.filter((f) => f >= hoy).sort();
  const convPasadas = fechas.filter((f) => f < hoy).sort().reverse();

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Partidos</h1>
            {div && (
              <p className="etiqueta mt-1 flex items-center gap-1 text-acento">
                {nombreDivision(div)} · Temporada
                <select
                  aria-label="Temporada"
                  value={temporada}
                  onChange={(e) => {
                    setTemporada(Number(e.target.value));
                    setSolapa("partidos");
                    setConvocatoria(null);
                  }}
                  className="rounded-md border border-borde bg-panel px-1.5 py-0.5 text-acento"
                >
                  {TEMPORADAS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </p>
            )}
          </div>
          {carga && datos && esActual && (
            <button onClick={() => setAbierto("nuevo")} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              + Nuevo partido
            </button>
          )}
        </div>
        {/* Admin: copia a la agenda de los jugadores los partidos cargados antes de agendaPartidos */}
        {perfil?.rol === "admin" && <SincronizarAgenda />}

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
                      setConvocatoria(null);
                    }}
                  >
                    {d.nombre}
                  </Opcion>
                ))}
              </div>
            )}
            <div className="mt-5 flex gap-1 border-b border-borde">
              {(esActual ? (["partidos", "convocatorias"] as const) : (["partidos"] as const)).map((t) => (
                <button
                  key={t}
                  onClick={() => setSolapa(t)}
                  className={`-mb-px border-b-2 px-4 py-2 text-sm ${solapa === t ? "border-acento text-texto" : "border-transparent text-suave hover:text-texto"}`}
                >
                  {t === "partidos" ? "Partidos" : "Convocatorias"}
                </button>
              ))}
            </div>
            {solapa === "partidos" && equipos.length > 1 && (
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
            ) : solapa === "convocatorias" && esActual ? (
              <>
                {esInfantil(div) && <KpisConfirmacion divisionId={div} />}
                <p className="mt-6 text-sm text-suave">
                  Una convocatoria por día: se cita a toda la división a la misma hora, con un solo link para las familias,
                  aunque jueguen varios equipos.
                </p>
                {[
                  ["Próximas", convProximas, "No hay convocatorias próximas: se arman solas al cargar los partidos."],
                  ["Pasadas", convPasadas, "Todavía no hay convocatorias pasadas."],
                ].map(([titulo, lista, vacio]) => (
                  <div key={titulo as string}>
                    <h2 className="etiqueta mt-8 text-tenue">{titulo as string}</h2>
                    {(lista as string[]).length === 0 ? (
                      <p className="mt-2 text-sm text-suave">{vacio as string}</p>
                    ) : (
                      <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-4">
                        {(lista as string[]).map((f) => {
                          const ps = delDia(f).sort((a, b) => a.hora.localeCompare(b.hora));
                          return (
                            <li key={f} className="border-t border-borde first:border-t-0">
                              <button onClick={() => setConvocatoria(f)} className="flex w-full items-center justify-between gap-3 py-3 text-left">
                                <span className="min-w-0">
                                  <span className="block text-texto">{fechaPartido(f)}</span>
                                  <span className="block truncate text-xs text-tenue">
                                    {ps.length} {ps.length === 1 ? "partido" : "partidos"} ·{" "}
                                    {ps.map((p) => `${nombreEquipo(p.equipoId) ?? nombreDivision(div)} ${p.hora}`).join(" · ")}
                                  </span>
                                </span>
                                <span className="shrink-0 text-sm text-acento">Ver →</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ))}
              </>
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

                <h2 className="etiqueta mt-8 text-tenue">Próximos</h2>
                {proximos.length === 0 ? (
                  <p className="mt-2 text-sm text-suave">No hay partidos programados.</p>
                ) : (
                  <ul className="mt-2 rounded-2xl border border-borde bg-superficie px-4">
                    {proximos.map((p) => (
                      <li key={p.id} className="flex items-center gap-3 border-t border-borde first:border-t-0">
                        <span className="min-w-0 flex-1">
                          <ItemPartido p={p} equipo={!equipo && equipos.length ? (nombreEquipo(p.equipoId) ?? "Sin equipo") : undefined} onClick={carga ? () => setAbierto(p) : undefined} />
                        </span>
                        {/* Partidos de hoy: acceso directo al Día de partido (ya no está en el menú) */}
                        {carga && p.fecha === hoy && (
                          <Link href={`/partidos/vivo/?id=${p.id}`} className="etiqueta corte-angulo shrink-0 bg-acento px-3 py-1.5 text-fondo hover:bg-acento/90">
                            En vivo
                          </Link>
                        )}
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
                        <ItemPartido p={p} equipo={!equipo && equipos.length ? (nombreEquipo(p.equipoId) ?? "Sin equipo") : undefined} onClick={carga ? () => setAbierto(p) : undefined} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </main>

      {convocatoria && datos && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Convocatoria">
          <button aria-label="Cerrar" onClick={() => setConvocatoria(null)} className="absolute inset-0 bg-black/60" />
          <aside className="relative h-full w-full max-w-2xl overflow-y-auto bg-panel px-6 pb-8 pt-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="titulo text-2xl text-texto">Convocatoria · {fechaPartido(convocatoria)}</h2>
                <p className="text-sm text-acento">{nombreDivision(div)} · toda la división</p>
              </div>
              <button onClick={() => setConvocatoria(null)} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
                ×
              </button>
            </div>
            {carga ? (
              <PanelConvocatoria
                key={`${div}_${convocatoria}`}
                divisionId={div}
                division={nombreDivision(div)}
                fecha={convocatoria}
                partidosDelDia={delDia(convocatoria)}
                jugadores={datos.jugadores}
                nombreEquipo={nombreEquipo}
                uid={uid}
              />
            ) : (
              <p className="mt-4 text-sm text-suave">La convocatoria la gestiona el staff de la división.</p>
            )}
          </aside>
        </div>
      )}

      {abierto && datos && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Partido">
          <button aria-label="Cerrar" onClick={() => setAbierto(null)} className="absolute inset-0 bg-black/60" />
          <aside className="relative h-full w-full max-w-2xl overflow-y-auto bg-panel px-6 pt-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="titulo text-2xl text-texto">
                  {abierto === "nuevo" ? "Nuevo partido" : <TituloConEscudos p={abierto} tam={40} />}
                </h2>
                <p className="text-sm text-acento">{nombreDivision(div)}</p>
                {abierto !== "nuevo" && Number(abierto.temporada) >= TEMPORADA_ACTUAL && (
                  <div className="flex flex-wrap items-start gap-x-3">
                    <Link href={`/partidos/vivo/?id=${abierto.id}`} className="etiqueta corte-angulo mt-3 inline-block bg-acento px-4 py-2 text-fondo hover:bg-acento/90">
                      Formación y en vivo →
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
                    <BotonLinkResultados
                      divisionId={div}
                      fecha={abierto.fecha}
                      division={nombreDivision(div)}
                      partidosDelDia={datos.partidos.filter((p) => p.fecha === abierto.fecha)}
                      nombreEquipo={nombreEquipo}
                      uid={uid}
                    />
                    <button
                      onClick={() => {
                        setSolapa("convocatorias");
                        setConvocatoria(abierto.fecha);
                        setAbierto(null);
                      }}
                      className="etiqueta corte-angulo mt-3 inline-block border border-borde px-4 py-2 text-suave hover:bg-superficie-alta"
                    >
                      Convocatoria →
                    </button>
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
              partidos={todos}
              equipos={equipos}
              jugadores={datos.jugadores}
              estados={datos.estados}
              condiciones={datos.condiciones}
              onCancelar={() => setAbierto(null)}
              onGuardar={async (equipoId, d, planilla, formacionDe) => {
                await guardarPartido({ id: abierto === "nuevo" ? null : abierto.id, divisionId: div, equipoId, datos: d, planilla, uid, formacionDe });
                setAbierto(null);
                cargar();
                // Resultados en vivo: si el día (o el día anterior del partido) tiene link para las familias, se actualiza
                const fechas = new Set([d.fecha, ...(abierto === "nuevo" ? [] : [abierto.fecha])]);
                leerPartidos([div])
                  .then((ps) =>
                    Promise.all(
                      [...fechas].map((f) =>
                        actualizarResultadosSiHay(div, f, nombreDivision(div), ps.filter((p) => p.fecha === f), nombreEquipo),
                      ),
                    ),
                  )
                  .catch(() => {}); // no frena el guardado; se actualiza con el botón "Link resultados"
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
                      leerPartidos([div])
                        .then((ps) =>
                          actualizarResultadosSiHay(div, abierto.fecha, nombreDivision(div), ps.filter((p) => p.fecha === abierto.fecha), nombreEquipo),
                        )
                        .catch(() => {});
                    }
              }
            />
          </aside>
        </div>
      )}
    </div>
  );
}
