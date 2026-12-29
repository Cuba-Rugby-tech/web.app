"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { marcarLibre, quitarLibre } from "@/components/calendario/datos";
import { HorariosDeDivision } from "@/components/divisiones/HorariosDeDivision";
import { TemporadaDeDivision } from "@/components/divisiones/TemporadaDeDivision";
import { useDivisiones } from "@/components/divisiones/useDivisiones";
import { useEquipos } from "@/components/equipos/useEquipos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerResumenMes } from "@/components/entrenamientos/datos";
import { leerPartidos } from "@/components/partidos/datos";
import { PastillaResultado } from "@/components/partidos/ItemPartido";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { deFecha, enReceso, entrenamientosDeFecha, esLibre, MAX_MOTIVO, semanasDelMes, validarMotivo } from "@/lib/calendario";
import { cargaPlanes, idPlan, totalMinutos, veEntrenamientos, type ResumenPlan } from "@/lib/entrenamientos";
import { DIVISIONES, nombreDivision } from "@/lib/estructura";
import { cargaPartidos, resultado, tituloPartido, type Partido } from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";
import { porDivision } from "@/lib/types";

// Calendario por división: entrenamientos (de los horarios), partidos y días libres.
// Marcan días libres el staff (sus divisiones), coordinación y admin (varias divisiones a la vez).
// Coordinación y admin cargan acá los horarios y el inicio y fin de temporada (único lugar).
// Regla de oro: no se envía nada a los jugadores.

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
// Constantes para no crear un objeto nuevo en cada render (el editor se reinicia si cambia)
const SIN_HORARIOS: never[] = [];
const SIN_TEMPORADAS = {};
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const textoFecha = (f: string) => {
  const t = deFecha(f).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export default function CalendarioPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const carga = cargaPartidos(perfil); // admin, Capitanía, staff y manager
  const puede = carga || perfil?.rol === "at"; // el asistente táctico solo consulta
  const todas = perfil?.rol === "admin" || perfil?.rol === "coordinacion";
  const misDivisiones = useMemo(
    () => (porDivision(perfil?.rol) ? DIVISIONES.filter((d) => perfil.divisiones?.includes(d.id)) : DIVISIONES),
    [perfil],
  );
  const { divisiones, recargar } = useDivisiones(puede);
  const { nombreEquipo } = useEquipos(puede);
  const confirmar = useConfirmar();

  const hoy = fechaLocal();
  const [division, setDivision] = useState("");
  const [mes, setMes] = useState(() => ({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) }));
  const [partidos, setPartidos] = useState<Partido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const div = division || misDivisiones[0]?.id || "";

  const cargarPartidos = useCallback(async () => {
    if (!div) return;
    setPartidos(null);
    try {
      setPartidos(await leerPartidos([div], mes.anio)); // la temporada es el año calendario del mes que se mira
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div, mes.anio]);

  useEffect(() => {
    if (puede) cargarPartidos();
  }, [puede, cargarPartidos]);

  // Planes de entrenamiento del mes (módulo Entrenamientos): qué entrenamientos están planificados
  const vePlanes = veEntrenamientos(perfil);
  const planifica = cargaPlanes(perfil, div);
  const mesClave = `${mes.anio}-${String(mes.mes).padStart(2, "0")}`;
  const [planes, setPlanes] = useState<Record<string, ResumenPlan>>({});
  useEffect(() => {
    setPlanes({});
    if (vePlanes && div) leerResumenMes(div, mesClave).then(setPlanes, () => setPlanes({}));
  }, [vePlanes, div, mesClave]);

  const doc = divisiones?.[div];
  const horarios = doc?.horarios ?? [];
  const libres = doc?.diasLibres ?? {};
  const temporadas = doc?.temporadas; // fuera del inicio–fin es receso: sin entrenamientos
  const semanas = semanasDelMes(mes.anio, mes.mes);
  const partidosDe = (f: string) => (partidos ?? []).filter((p) => p.fecha === f).sort((a, b) => a.hora.localeCompare(b.hora));
  const mover = (n: number) =>
    setMes(({ anio, mes: m }) => {
      const d = new Date(anio, m - 1 + n, 1);
      return { anio: d.getFullYear(), mes: d.getMonth() + 1 };
    });
  const libresDelMes = Object.keys(libres).filter((f) => f.startsWith(`${mes.anio}-${String(mes.mes).padStart(2, "0")}`)).length;
  const diasConAlgo = semanas
    .flat()
    .filter((f): f is string => !!f)
    .filter((f) => esLibre(libres, f) || entrenamientosDeFecha(horarios, libres, f, temporadas).length || partidosDe(f).length);

  // Contenido de un día (grilla y lista)
  function Eventos({ f, compacto }: { f: string; compacto: boolean }) {
    const libre = esLibre(libres, f);
    const ents = entrenamientosDeFecha(horarios, libres, f, temporadas);
    const ps = partidosDe(f);
    return (
      <div className={compacto ? "mt-1 space-y-0.5 text-[11px] leading-tight" : "space-y-1 text-sm"}>
        {libre && <p className="truncate text-green-300">🌴 {libres[f] || "Día libre"}</p>}
        {ents.map((h) => {
          const id = idPlan(div, f, h.hora);
          const plan = planes[id];
          return (
            <div key={h.hora}>
              <p className="truncate text-suave">
                🏉 {h.hora}
                {!compacto && ` · Entrenamiento en ${h.lugar}`}
                {compacto && plan && " 📋"}
              </p>
              {!compacto && vePlanes && (plan || planifica) && (
                <Link href={`/entrenamientos/?division=${div}&sesion=${id}`} className="ml-5 text-xs text-acento hover:underline">
                  {plan ? `📋 Ver plan (${totalMinutos(plan)}′)` : "Planificar →"}
                </Link>
              )}
            </div>
          );
        })}
        {ps.map((p) => {
          const r = resultado(p);
          return (
            <p key={p.id} className={`truncate ${p.estado === "suspendido" ? "text-tenue line-through" : "text-acento"}`}>
              🏆 {compacto ? "" : `${p.hora} · `}
              {nombreEquipo(p.equipoId) ? `${nombreEquipo(p.equipoId)} ` : ""}
              {tituloPartido(p)}
              {r && ` ${p.puntosFavor}–${p.puntosContra}`}
            </p>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Calendario</h1>
        {div && <p className="etiqueta mt-1 text-acento">{nombreDivision(div)}</p>}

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
                  <Opcion key={d.id} activo={div === d.id} onClick={() => setDivision(d.id)}>
                    {d.nombre}
                  </Opcion>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button onClick={() => mover(-1)} aria-label="Mes anterior" className="rounded-lg border border-borde px-3 py-1.5 text-suave hover:bg-superficie-alta">
                ◀
              </button>
              <h2 className="titulo min-w-48 text-center text-2xl text-texto">
                {MESES[mes.mes - 1]} {mes.anio}
              </h2>
              <button onClick={() => mover(1)} aria-label="Mes siguiente" className="rounded-lg border border-borde px-3 py-1.5 text-suave hover:bg-superficie-alta">
                ▶
              </button>
              <button
                onClick={() => setMes({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) })}
                className="text-sm text-acento hover:underline"
              >
                Hoy
              </button>
              <p className="ml-auto text-xs text-tenue">
                🏉 Entrenamiento · 🏆 Partido · 🌴 Día libre{libresDelMes ? ` (${libresDelMes} este mes)` : ""} · ▪ Receso
              </p>
            </div>

            {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudieron cargar los partidos ({error}).</p>}

            {!divisiones || !partidos ? (
              <p className="mt-6 text-tenue">Cargando…</p>
            ) : (
              <>
                {/* Grilla (computadora) */}
                <div className="mt-4 hidden overflow-hidden rounded-2xl border border-borde sm:block">
                  <div className="grid grid-cols-7 bg-panel">
                    {DIAS.map((d) => (
                      <p key={d} className="etiqueta py-2 text-center text-xs text-tenue">
                        {d}
                      </p>
                    ))}
                  </div>
                  {semanas.map((s, i) => (
                    <div key={i} className="grid grid-cols-7">
                      {s.map((f, k) =>
                        f ? (
                          <button
                            key={f}
                            onClick={() => setDia(f)}
                            className={`min-h-24 border-t border-l border-borde p-1.5 text-left first:border-l-0 hover:bg-superficie-alta ${
                              esLibre(libres, f) ? "bg-green-500/10" : enReceso(temporadas, f) ? "bg-fondo" : "bg-superficie"
                            }`}
                          >
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                                f === hoy ? "bg-acento font-bold text-fondo" : "text-suave"
                              }`}
                            >
                              {Number(f.slice(8))}
                            </span>
                            <Eventos f={f} compacto />
                          </button>
                        ) : (
                          <div key={`v${k}`} className="min-h-24 border-t border-l border-borde bg-fondo first:border-l-0" />
                        ),
                      )}
                    </div>
                  ))}
                </div>

                {/* Lista (celular) */}
                <ul className="mt-4 rounded-2xl border border-borde bg-superficie px-4 sm:hidden">
                  {diasConAlgo.length === 0 && <li className="py-3 text-sm text-suave">Nada programado este mes.</li>}
                  {diasConAlgo.map((f) => (
                    <li key={f} className="border-t border-borde first:border-t-0">
                      <button onClick={() => setDia(f)} className="w-full py-2 text-left">
                        <p className={`text-xs font-semibold ${f === hoy ? "text-acento" : "text-tenue"}`}>{textoFecha(f)}</p>
                        <Eventos f={f} compacto={false} />
                      </button>
                    </li>
                  ))}
                </ul>
                {carga && <p className="mt-2 text-xs text-tenue sm:hidden">Tocá un día para marcarlo como día libre.</p>}
                {todas && doc && (
                  <details key={div} className="mt-6 rounded-2xl border border-borde bg-superficie p-5">
                    <summary className="etiqueta cursor-pointer text-suave">Horarios y temporada de {nombreDivision(div)}</summary>
                    <p className="etiqueta mt-4 mb-3 text-tenue">Entrenamientos</p>
                    <HorariosDeDivision divisionId={div} horarios={doc.horarios ?? SIN_HORARIOS} onGuardado={recargar} />
                    <p className="etiqueta mt-6 mb-2 text-tenue">Inicio y fin de temporada</p>
                    <TemporadaDeDivision divisionId={div} temporadas={doc.temporadas ?? SIN_TEMPORADAS} onGuardado={recargar} />
                  </details>
                )}
              </>
            )}
          </>
        )}
      </main>

      {dia && divisiones && (
        <PanelDia
          key={`${div}-${dia}`}
          fecha={dia}
          divisionId={div}
          soloLectura={!carga}
          motivo={esLibre(libres, dia) ? (libres[dia] ?? "") : null}
          otras={todas ? misDivisiones.filter((d) => d.id !== div && !esLibre(divisiones[d.id]?.diasLibres, dia)) : []}
          contenido={
            esLibre(libres, dia) || entrenamientosDeFecha(horarios, libres, dia, temporadas).length || partidosDe(dia).length ? (
              <Eventos f={dia} compacto={false} />
            ) : (
              <p className="text-sm text-tenue">Sin entrenamientos ni partidos.</p>
            )
          }
          partidos={partidosDe(dia)}
          onCerrar={() => setDia(null)}
          onMarcar={async (ids, motivo) => {
            await marcarLibre(ids, dia, motivo);
            await recargar();
            setDia(null);
          }}
          onQuitar={async () => {
            const ok = await confirmar({
              titulo: "Quitar día libre",
              mensaje: <p>El {textoFecha(dia)} vuelve a tener los entrenamientos de {nombreDivision(div)}.</p>,
              confirmar: "Quitar",
            });
            if (!ok) return;
            await quitarLibre(div, dia);
            await recargar();
            setDia(null);
          }}
        />
      )}
    </div>
  );
}

function PanelDia({
  fecha,
  divisionId,
  soloLectura,
  motivo,
  otras,
  contenido,
  partidos,
  onCerrar,
  onMarcar,
  onQuitar,
}: {
  fecha: string;
  divisionId: string;
  soloLectura: boolean; // asistente táctico: ve, no marca días libres
  motivo: string | null; // null = no es día libre
  otras: { id: string; nombre: string }[]; // otras divisiones (coordinación / admin)
  contenido: React.ReactNode;
  partidos: Partido[];
  onCerrar: () => void;
  onMarcar: (divisiones: string[], motivo: string) => Promise<void>;
  onQuitar: () => Promise<void>;
}) {
  const [texto, setTexto] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  async function ejecutar(accion: () => Promise<void>) {
    setError(null);
    setGuardando(true);
    try {
      await accion();
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
      setGuardando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Día del calendario">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-panel p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="titulo text-2xl text-texto">{textoFecha(fecha)}</h2>
            <p className="text-sm text-acento">{nombreDivision(divisionId)}</p>
          </div>
          <button onClick={onCerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
            ×
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-borde bg-superficie p-4">{contenido}</div>
        {partidos.map((p) => {
          const r = resultado(p);
          return (
            <Link
              key={p.id}
              href={`/partidos/?division=${p.divisionId}&partido=${p.id}&temporada=${p.temporada}`}
              className="mt-2 flex items-center justify-between rounded-xl px-1 text-sm text-acento hover:underline"
            >
              Ver {tituloPartido(p)} →{r && <PastillaResultado r={r} />}
            </Link>
          );
        })}

        <div className="mt-6 border-t border-borde pt-4">
          {soloLectura ? (
            motivo !== null && <p className="text-sm text-suave">🌴 Es día libre{motivo ? `: ${motivo}` : ""}.</p>
          ) : motivo !== null ? (
            <>
              <p className="text-sm text-suave">
                🌴 Es día libre{motivo ? `: ${motivo}` : ""}. No cuenta como lista pendiente y no se puede dar el presente por QR.
              </p>
              <button
                onClick={() => ejecutar(onQuitar)}
                disabled={guardando}
                className="mt-4 rounded-xl border border-borde px-4 py-2 text-sm text-texto hover:bg-superficie-alta disabled:opacity-60"
              >
                Quitar día libre
              </button>
            </>
          ) : (
            <>
              <label htmlFor="motivo" className="text-sm font-semibold text-texto">
                Marcar día libre
              </label>
              <input
                id="motivo"
                value={texto}
                maxLength={MAX_MOTIVO}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Motivo (opcional): Feriado, descanso…"
                className="mt-2 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
              />
              {otras.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-tenue">También en:</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {otras.map((d) => (
                      <Opcion
                        key={d.id}
                        activo={extra.includes(d.id)}
                        onClick={() => setExtra(extra.includes(d.id) ? extra.filter((x) => x !== d.id) : [...extra, d.id])}
                      >
                        {d.nombre}
                      </Opcion>
                    ))}
                    <button
                      type="button"
                      onClick={() => setExtra(extra.length === otras.length ? [] : otras.map((d) => d.id))}
                      className="text-xs text-acento hover:underline"
                    >
                      {extra.length === otras.length ? "Ninguna" : "Todas"}
                    </button>
                  </div>
                </div>
              )}
              <button
                onClick={() => {
                  const e = validarMotivo(texto);
                  if (e) return setError(e);
                  ejecutar(() => onMarcar([divisionId, ...extra], texto));
                }}
                disabled={guardando}
                className="etiqueta corte-angulo mt-4 bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-60"
              >
                {guardando ? "Guardando…" : "Marcar día libre"}
              </button>
              <p className="mt-2 text-xs text-tenue">No cuenta como lista pendiente y no se puede dar el presente por QR. No se avisa a nadie.</p>
            </>
          )}
          {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
        </div>
      </aside>
    </div>
  );
}
