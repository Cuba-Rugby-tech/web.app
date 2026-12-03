"use client";

import Link from "next/link";
import { useState } from "react";

import { useResumen } from "@/components/inicio/useResumen";
import { PanelLesiones } from "@/components/lesiones/PanelLesiones";
import { nombreDivision, nombreVista, VISTAS } from "@/lib/estructura";
import { diaISO, nombreDia } from "@/lib/horarios";
import { OBJETIVO_ASISTENCIA, pct, sumar, UMBRAL_RIESGO, type Conteo } from "@/lib/kpis";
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

function Kpi({ titulo, valor, color = "text-texto", detalle }: { titulo: string; valor: React.ReactNode; color?: string; detalle: React.ReactNode }) {
  return (
    <Tarjeta titulo={titulo}>
      <p className={`titulo mt-2 text-4xl ${color}`}>{valor}</p>
      <p className="mt-1 text-sm text-suave">{detalle}</p>
    </Tarjeta>
  );
}

const textoPct = (c: Conteo) => (pct(c) === null ? "—" : `${pct(c)}%`);

export function Tablero({ perfil, divisiones }: { perfil: Perfil; divisiones: string[] }) {
  const { resumen, error } = useResumen(divisiones);
  const [verTodos, setVerTodos] = useState(false);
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
                    <li key={d.id} className="grid grid-cols-[64px_1fr_88px] items-center gap-3 text-sm" title={`${d.mes.presentes} presentes en ${d.mes.sesiones} marcas`}>
                      <span className="text-texto">{d.nombre}</span>
                      <span className="relative h-3 rounded bg-superficie-alta">
                        <span className="absolute inset-y-0 left-0 rounded-r bg-acento" style={{ width: `${p ?? 0}%` }} />
                        <span className="absolute -inset-y-1 w-0.5 bg-tenue" style={{ left: `${OBJETIVO_ASISTENCIA}%` }} aria-hidden="true" />
                      </span>
                      <span className="text-right text-suave">
                        {p === null ? "Sin datos" : `${p}%`} <Variacion actual={p} anterior={pct(d.anterior)} />
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-tenue">La línea gris marca el objetivo ({OBJETIVO_ASISTENCIA}%).</p>
            </Tarjeta>

            {/* Encuesta */}
            <Tarjeta titulo={resumen.encuesta ? `Estado del plantel · encuesta del ${diaDe(resumen.encuesta.fecha)} ${fechaCorta(resumen.encuesta.fecha)}` : "Estado del plantel"}>
              {resumen.encuesta ? (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                    <div className="rounded-xl bg-superficie-alta p-3"><b className="titulo block text-2xl text-green-300">{resumen.encuesta.bien}</b>😀 Bien</div>
                    <div className="rounded-xl bg-superficie-alta p-3"><b className="titulo block text-2xl text-amber-300">{resumen.encuesta.tocado}</b>😐 Tocado</div>
                    <div className="rounded-xl bg-superficie-alta p-3"><b className="titulo block text-2xl text-red-300">{resumen.encuesta.noEstoy}</b>😣 No está</div>
                  </div>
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
                          <td className="py-2 text-texto">{r.nombre}</td>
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
                      <Link
                        href={`/presentismo/?fecha=${p.fecha}`}
                        className="etiqueta corte-angulo shrink-0 bg-acento px-3 py-1.5 text-xs text-fondo hover:bg-acento/90"
                      >
                        Tomar lista
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-tenue">Sin lista, la asistencia de ese día no cuenta.</p>
            </Tarjeta>
          </div>

          {/* Lesiones */}
          <h2 className="etiqueta mt-8 text-tenue">Lesiones</h2>
          <PanelLesiones perfil={perfil} divisiones={divisiones} />

          {/* Próximamente */}
          <h2 className="etiqueta mt-8 text-tenue">Próximamente</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Tests físicos", "% con test al día · Bronco"],
              ["Composición", "% medidos en 3 meses"],
              ["Partidos", "G / E / P por equipo"],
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
