"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { AgendaAT } from "@/components/inicio/AgendaAT";
import { Detalle, leerNombres, type FilaDetalle } from "@/components/inicio/Detalle";
import { useResumen } from "@/components/inicio/useResumen";
import { PanelDisponibilidad } from "@/components/disponibilidad/PanelDisponibilidad";
import { PanelLesiones } from "@/components/lesiones/PanelLesiones";
import { PanelPartidos } from "@/components/partidos/PanelPartidos";
import { PanelEntrenamientos } from "@/components/entrenamientos/PanelEntrenamientos";
import { PanelTests } from "@/components/tests/PanelTests";
import { PanelGimnasio } from "@/components/gimnasio/PanelGimnasio";
import { asegurarEquipos } from "@/components/equipos/datos";
import { pasarJugadores } from "@/components/plantel/pase";
import { veEntrenamientos } from "@/lib/entrenamientos";
import { nombreDivision, nombreVista, TEMPORADA_ACTUAL, VISTAS } from "@/lib/estructura";
import { diaISO, nombreDia } from "@/lib/horarios";
import { OBJETIVO_ASISTENCIA, pct, sumar, UMBRAL_RIESGO, type Conteo } from "@/lib/kpis";
import { OPCIONES_ENCUESTA, type EstadoEncuesta } from "@/lib/presentismo";
import type { Perfil } from "@/lib/types";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const RIESGO_VISIBLE = 5;

const fechaCorta = (f: string) => f.split("-").reverse().slice(0, 2).join("/");
const diaDe = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return nombreDia(diaISO(new Date(a, m - 1, d))).toLowerCase();
};

function Tarjeta({ titulo, children, className = "" }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-borde bg-superficie p-5 ${className}`}>
      <h2 className="etiqueta text-tenue">{titulo}</h2>
      {children}
    </section>
  );
}

// Diferencia en puntos contra el período anterior (▲ verde / ▼ rojo)
function Variacion({ actual, anterior, sufijo = "" }: { actual: number | null; anterior: number | null; sufijo?: string }) {
  if (actual === null || anterior === null) return null;
  const d = actual - anterior;
  if (d === 0) return <span className="text-suave">= {sufijo}</span>;
  return (
    <span className={d > 0 ? "text-green-300" : "text-red-300"}>
      {d > 0 ? "▲" : "▼"} {Math.abs(d)}
      {sufijo}
    </span>
  );
}

// onVer: al tocar el número se abre el detalle (quiénes son)
function Kpi({ titulo, valor, color = "text-texto", detalle, onVer }: { titulo: string; valor: React.ReactNode; color?: string; detalle: React.ReactNode; onVer?: () => void }) {
  return (
    <Tarjeta titulo={titulo}>
      {onVer ? (
        <button type="button" onClick={onVer} className={`titulo mt-2 block text-4xl hover:underline ${color}`}>
          {valor}
        </button>
      ) : (
        <p className={`titulo mt-2 text-4xl ${color}`}>{valor}</p>
      )}
      <p className="mt-1 text-sm text-suave">{detalle}</p>
      {onVer && (
        <button type="button" onClick={onVer} className="mt-1 text-xs text-acento hover:underline">
          Ver quiénes →
        </button>
      )}
    </Tarjeta>
  );
}

// % en una pastilla: rojo < 50, ámbar < objetivo, verde desde el objetivo
const Pastilla = ({ p, texto }: { p: number; texto: React.ReactNode }) => (
  <span
    className={`rounded-full px-2 py-0.5 ${p < 50 ? "bg-red-500/15 text-red-300" : p < OBJETIVO_ASISTENCIA ? "bg-amber-400/15 text-amber-200" : "bg-green-500/15 text-green-300"}`}
  >
    {texto}
  </span>
);

const ORDEN_ENCUESTA: Record<EstadoEncuesta, number> = { noEstoy: 0, tocado: 1, bien: 2 };

const textoPct = (c: Conteo) => (pct(c) === null ? "—" : `${pct(c)}%`);

export function Tablero({ perfil, divisiones }: { perfil: Perfil; divisiones: string[] }) {
  const { resumen, error } = useResumen(divisiones);
  const [verTodos, setVerTodos] = useState(false);
  const [detalle, setDetalle] = useState<{ titulo: string; subtitulo?: string; filas: FilaDetalle[] } | null>(null);
  const [nombres, setNombres] = useState<Record<string, string> | null>(null);
  const cerrar = useCallback(() => setDetalle(null), []);
  const conDivision = divisiones.length > 1;
  const clave = divisiones.join(",");
  const esAT = perfil.rol === "at"; // asistente táctico: consulta (no toma lista)
  const escribeEquipos = perfil.rol === "admin" || perfil.rol === "coordinacion";

  // Cambio de año: los equipos de la temporada nueva se copian solos del año anterior
  // y (solo el admin) los jugadores pasan de categoría UAR, una vez por año
  const esAdmin = perfil.rol === "admin";
  useEffect(() => {
    if (escribeEquipos) asegurarEquipos(TEMPORADA_ACTUAL).catch(() => {});
    if (esAdmin) pasarJugadores(TEMPORADA_ACTUAL).catch(() => {});
  }, [escribeEquipos, esAdmin]);

  function abrir(titulo: string, filas: FilaDetalle[], subtitulo?: string) {
    setDetalle({ titulo, filas, subtitulo });
    if (!nombres) leerNombres(clave.split(",")).then(setNombres, () => setNombres({}));
  }

  // Asistencia del mes por jugador (de una vista o de todas)
  function verMes(titulo: string, vista?: string[]) {
    const xs = (resumen?.jugadoresMes ?? [])
      .filter((x) => !vista || vista.includes(x.divisionId))
      .sort((a, b) => a.porcentaje - b.porcentaje || b.sesiones - a.sesiones);
    abrir(
      titulo,
      xs.map((x) => ({
        jugadorId: x.jugadorId,
        sub: conDivision ? nombreVista(x.divisionId) : undefined,
        valor: <Pastilla p={x.porcentaje} texto={`${x.porcentaje}% · ${x.presentes}/${x.sesiones}`} />,
      })),
      `${xs.length} ${xs.length === 1 ? "jugador" : "jugadores"} con marcas este mes · del % más bajo al más alto`,
    );
  }

  function verEncuesta(estado?: EstadoEncuesta) {
    const xs = (resumen?.respuestas ?? [])
      .filter((r) => !estado || r.estado === estado)
      .sort((a, b) => ORDEN_ENCUESTA[a.estado] - ORDEN_ENCUESTA[b.estado]);
    const op = (e: EstadoEncuesta) => OPCIONES_ENCUESTA.find((o) => o.estado === e);
    abrir(
      estado ? `${op(estado)?.emoji} ${op(estado)?.texto}` : "Estado del plantel",
      xs.map((r) => ({
        jugadorId: r.jugadorId,
        sub: [r.zona, conDivision ? nombreVista(r.divisionId) : null].filter(Boolean).join(" · ") || undefined,
        valor: `${op(r.estado)?.emoji} ${op(r.estado)?.texto}`,
      })),
      resumen?.encuesta ? `Encuesta del ${diaDe(resumen.encuesta.fecha)} ${fechaCorta(resumen.encuesta.fecha)} · ${xs.length} ${xs.length === 1 ? "respuesta" : "respuestas"}` : undefined,
    );
  }
  const alcance = divisiones.length === 1 ? nombreDivision(divisiones[0]) : "Todas las divisiones";
  // Asistencia por vista: Plantel y M22 en una sola barra (suma de las dos)
  const porVista = VISTAS.map((v) => {
    const ds = (resumen?.divisiones ?? []).filter((d) => v.divisiones.includes(d.id));
    return { id: v.id, nombre: v.nombre, mes: sumar(ds.map((d) => d.mes)), anterior: sumar(ds.map((d) => d.anterior)), hay: ds.length > 0 };
  }).filter((v) => v.hay);
  const [anio, mesNum] = (resumen?.mes ?? "").split("-").map(Number);

  return (
    <>
      <h1 className="titulo text-4xl text-texto">Inicio</h1>
      <p className="etiqueta mt-1 text-acento">
        Hola, {perfil.nombre.split(" ")[0]}
        {resumen && ` · ${MESES[mesNum - 1]} ${anio}`} · {alcance}
      </p>

      {/* AT: su agenda primero (entrenamientos con estado del plan, partidos y citas de video) */}
      {esAT && (
        <>
          <h2 className="etiqueta mt-6 text-tenue">Agenda</h2>
          <AgendaAT divisiones={divisiones} />
        </>
      )}

      {error && <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar el resumen ({error}).</p>}
      {!resumen && !error && <p className="mt-6 text-tenue">Calculando el resumen…</p>}

      {resumen && (
        <>
          {/* Tarjetas principales */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(() => {
              const mes = sumar(resumen.divisiones.map((d) => d.mes));
              const ant = sumar(resumen.divisiones.map((d) => d.anterior));
              return (
                <Kpi
                  titulo="Asistencia del mes"
                  valor={textoPct(mes)}
                  onVer={pct(mes) === null ? undefined : () => verMes(`Asistencia · ${MESES[mesNum - 1]}`)}
                  detalle={
                    pct(mes) === null ? (
                      "Todavía sin listas este mes"
                    ) : pct(ant) === null ? (
                      `${mes.presentes} presentes en ${mes.sesiones} marcas`
                    ) : (
                      <>
                        <Variacion actual={pct(mes)} anterior={pct(ant)} sufijo=" pts" /> vs. {MESES[(mesNum + 10) % 12]}
                      </>
                    )
                  }
                />
              );
            })()}
            <Kpi
              titulo="Jugadores en riesgo"
              valor={resumen.riesgo.length}
              color={resumen.riesgo.length ? "text-amber-300" : "text-green-300"}
              detalle={`< ${UMBRAL_RIESGO}% en las últimas 4 semanas`}
              onVer={
                resumen.riesgo.length
                  ? () =>
                      abrir(
                        "Jugadores en riesgo",
                        resumen.riesgo.map((r) => ({
                          jugadorId: r.jugadorId,
                          sub: `${conDivision ? `${nombreVista(r.divisionId)} · ` : ""}último presente: ${r.ultimoPresente ? fechaCorta(r.ultimoPresente) : "—"}`,
                          valor: <Pastilla p={r.porcentaje} texto={`${r.porcentaje}% · ${r.presentes}/${r.sesiones}`} />,
                        })),
                        `< ${UMBRAL_RIESGO}% en las últimas 4 semanas`,
                      )
                  : undefined
              }
            />
            <Kpi
              titulo="Listas pendientes"
              valor={resumen.pendientes.length}
              color={resumen.pendientes.length ? "text-red-300" : "text-green-300"}
              detalle="Entrenamientos de la última semana sin lista"
            />
            {resumen.qr ? (
              <Kpi
                titulo="Presentes por QR"
                valor={resumen.qr.presentes ? `${Math.round((resumen.qr.porQR / resumen.qr.presentes) * 100)}%` : "—"}
                detalle={`${resumen.qr.porQR} de ${resumen.qr.presentes} presentes, últimos 7 días`}
                onVer={
                  resumen.qrJugadores.length
                    ? () =>
                        abrir(
                          "Presentes por QR",
                          resumen.qrJugadores.map((q) => ({
                            jugadorId: q.jugadorId,
                            sub: conDivision ? nombreVista(q.divisionId) : undefined,
                            valor: <span className="text-suave">{q.porQR} de {q.presentes} por QR</span>,
                          })),
                          "Últimos 7 días · primero los que menos usan el QR",
                        )
                    : undefined
                }
              />
            ) : (
              <Kpi titulo="Presentes por QR" valor="—" detalle="La división toma lista sin QR" />
            )}
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-[1.3fr_1fr]">
            {/* Asistencia por división */}
            <Tarjeta titulo={`Asistencia por división · ${MESES[mesNum - 1]}`}>
              <ul className="mt-3 space-y-3">
                {porVista.map((d) => {
                  const p = pct(d.mes);
                  return (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => verMes(`${d.nombre} · ${MESES[mesNum - 1]}`, VISTAS.find((v) => v.id === d.id)?.divisiones)}
                        disabled={p === null}
                        className="grid w-full grid-cols-[64px_1fr_88px] items-center gap-3 rounded text-left text-sm enabled:hover:bg-superficie-alta"
                        title={`${d.mes.presentes} presentes en ${d.mes.sesiones} marcas · tocá para ver quiénes`}
                      >
                      <span className="text-texto">{d.nombre}</span>
                      <span className="relative h-3 rounded bg-superficie-alta">
                        <span className="absolute inset-y-0 left-0 rounded-r bg-acento" style={{ width: `${p ?? 0}%` }} />
                        <span className="absolute -inset-y-1 w-0.5 bg-tenue" style={{ left: `${OBJETIVO_ASISTENCIA}%` }} aria-hidden="true" />
                      </span>
                      <span className="text-right text-suave">
                        {p === null ? "Sin datos" : `${p}%`} <Variacion actual={p} anterior={pct(d.anterior)} />
                      </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-tenue">La línea gris marca el objetivo ({OBJETIVO_ASISTENCIA}%). Tocá una división para ver quiénes.</p>
            </Tarjeta>

            {/* Encuesta */}
            <Tarjeta titulo={resumen.encuesta ? `Estado del plantel · encuesta del ${diaDe(resumen.encuesta.fecha)} ${fechaCorta(resumen.encuesta.fecha)}` : "Estado del plantel"}>
              {resumen.encuesta ? (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                    {(
                      [
                        ["bien", "text-green-300", "😀 Bien"],
                        ["tocado", "text-amber-300", "😐 Tocado"],
                        ["noEstoy", "text-red-300", "😣 No está"],
                      ] as const
                    ).map(([e, color, texto]) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => verEncuesta(e)}
                        disabled={!resumen.encuesta?.[e]}
                        className="rounded-xl bg-superficie-alta p-3 enabled:hover:ring-1 enabled:hover:ring-acento"
                      >
                        <b className={`titulo block text-2xl ${color}`}>{resumen.encuesta?.[e]}</b>
                        {texto}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => verEncuesta()} className="mt-2 text-xs text-acento hover:underline">
                    Ver quiénes →
                  </button>
                  {resumen.encuesta.zonas.length > 0 && (
                    <p className="mt-4 text-sm text-suave">
                      Zonas más repetidas:
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        {resumen.encuesta.zonas.map((z) => (
                          <span key={z.zona} className="rounded-full border border-borde px-2.5 py-0.5">
                            {z.zona} ×{z.cantidad}
                          </span>
                        ))}
                      </span>
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-suave">
                  Sin respuestas en la última semana. La encuesta la responden los jugadores al dar el presente con el QR.
                </p>
              )}
            </Tarjeta>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-[1.3fr_1fr]">
            {/* Jugadores en riesgo */}
            <Tarjeta titulo="Jugadores en riesgo">
              {resumen.riesgo.length === 0 ? (
                <p className="mt-3 text-sm text-suave">Nadie por debajo del {UMBRAL_RIESGO}% en las últimas 4 semanas. 👏</p>
              ) : (
                <>
                  <table className="mt-2 w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-tenue">
                        <th className="py-2 font-medium">Jugador</th>
                        {divisiones.length > 1 && <th className="py-2 font-medium">División</th>}
                        <th className="py-2 text-right font-medium">4 semanas</th>
                        <th className="py-2 text-right font-medium">Último presente</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(verTodos ? resumen.riesgo : resumen.riesgo.slice(0, RIESGO_VISIBLE)).map((r) => (
                        <tr key={r.jugadorId} className="border-t border-borde">
                          <td className="py-2">
                            <Link href={`/plantel/?jugador=${r.jugadorId}`} className="text-texto hover:underline">
                              {r.nombre}
                            </Link>
                          </td>
                          {divisiones.length > 1 && <td className="py-2 text-suave">{nombreVista(r.divisionId)}</td>}
                          <td className="py-2 text-right">
                            <span className={`rounded-full px-2 py-0.5 text-xs ${r.porcentaje < 50 ? "bg-red-500/15 text-red-300" : "bg-amber-400/15 text-amber-200"}`}>
                              {r.porcentaje}% · {r.presentes}/{r.sesiones}
                            </span>
                          </td>
                          <td className="py-2 text-right text-suave">{r.ultimoPresente ? fechaCorta(r.ultimoPresente) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {resumen.riesgo.length > RIESGO_VISIBLE && (
                    <button onClick={() => setVerTodos(!verTodos)} className="mt-2 text-sm text-acento hover:underline">
                      {verTodos ? "Ver menos" : `Ver los ${resumen.riesgo.length} →`}
                    </button>
                  )}
                </>
              )}
            </Tarjeta>

            {/* Listas pendientes */}
            <Tarjeta titulo="Listas pendientes">
              {resumen.pendientes.length === 0 ? (
                <p className="mt-3 text-sm text-suave">Todas las listas de la última semana están tomadas. ✓</p>
              ) : (
                <ul className="mt-2">
                  {resumen.pendientes.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 border-t border-borde py-2.5 text-sm first:border-t-0">
                      <span className="text-texto">
                        {nombreDivision(p.divisionId)} · {diaDe(p.fecha)} {fechaCorta(p.fecha)} · {p.hora} · {p.lugar}
                      </span>
                      {!esAT && <Link
                        href={`/presentismo/?fecha=${p.fecha}`}
                        className="etiqueta corte-angulo shrink-0 bg-acento px-3 py-1.5 text-xs text-fondo hover:bg-acento/90"
                      >
                        Tomar lista
                      </Link>}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-tenue">Sin lista, la asistencia de ese día no cuenta.</p>
            </Tarjeta>
          </div>

          {detalle && <Detalle {...detalle} nombres={nombres} onCerrar={cerrar} />}

          {/* Disponibilidad y aptitud */}
          <h2 className="etiqueta mt-8 text-tenue">Disponibilidad</h2>
          <PanelDisponibilidad perfil={perfil} divisiones={divisiones} />

          {/* Lesiones (el AT las consulta sin notas) */}
          <h2 className="etiqueta mt-8 text-tenue">Lesiones</h2>
          <PanelLesiones perfil={perfil} divisiones={divisiones} />

          {/* Entrenamientos (planes del mes) */}
          {veEntrenamientos(perfil) && (
            <>
              <h2 className="etiqueta mt-8 text-tenue">Entrenamientos · este mes</h2>
              <PanelEntrenamientos divisiones={divisiones} />
            </>
          )}

          {/* Partidos */}
          <h2 className="etiqueta mt-8 text-tenue">Partidos</h2>
          <PanelPartidos divisiones={divisiones} />

          {/* Tests físicos */}
          <h2 className="etiqueta mt-8 text-tenue">Tests físicos</h2>
          <PanelTests divisiones={divisiones} />

          {/* Gimnasio */}
          <h2 className="etiqueta mt-8 text-tenue">Gimnasio</h2>
          <PanelGimnasio divisiones={divisiones} />

          {/* Próximamente */}
          <h2 className="etiqueta mt-8 text-tenue">Próximamente</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
            {[
              ["Composición", "% medidos en 3 meses"],
              ["GPS", "Carga semanal · picos"],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-dashed border-borde p-4 opacity-60">
                <p className="etiqueta text-suave">{t}</p>
                <p className="mt-1 text-xs text-tenue">{d}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
