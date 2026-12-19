"use client";

import { useEffect, useState } from "react";

import {
  leerControles,
  leerHidratacion,
  leerHorarios,
  leerObjetivos,
  type DiaAgua,
} from "@/components/nutricion/datos";
import {
  BarraMacros,
  GraficoAgua,
  GraficoEvolucion,
  GraficoTemporadas,
  LeyendaEvolucion,
  NOMBRE_CAMPO,
  puntoMacro,
  type CampoGrafico,
} from "@/components/nutricion/Graficos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { entrenamientosDelDia, type Horario } from "@/lib/horarios";
import {
  aguaIdealMl,
  aguaPorTipo,
  calcularMacros,
  COLORES_ORINA,
  estadoOrina,
  estadoPeriodo,
  fechaCorta,
  kcalObjetivo,
  MINERALES,
  seriesPorTemporada,
  sumarDias,
  ultimoCon,
  variaciones,
  type ControlAntropometrico,
  type ObjetivosNutricion,
} from "@/lib/nutricion";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador } from "@/lib/types";

// Resumen de nutrición de un jugador: la vista común de todos los perfiles (jugador, staff, PF, médico / kine,
// Capitanía, nutricionista y admin). Muestra cómo estaba, cómo venía y cómo está; no el detalle de las comidas.

interface Datos {
  objetivos: ObjetivosNutricion;
  cargados: boolean;
  controles: ControlAntropometrico[];
  horarios: Horario[];
  agua: DiaAgua[]; // últimos 7 días (el último es hoy)
}

const fmt1 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
const fmt0 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
const DIAS_AGUA = 7;

const entrena = (hs: Horario[], fecha: string) => entrenamientosDelDia(hs, new Date(`${fecha}T12:00:00`)).length > 0;

export function ResumenNutricion({ jugador, propio = false }: { jugador: Jugador; propio?: boolean }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [campo, setCampo] = useState<CampoGrafico>("pesoKg");
  const hoy = fechaLocal();

  useEffect(() => {
    let vivo = true;
    setDatos(null);
    setError(null);
    const fechas = Array.from({ length: DIAS_AGUA }, (_, i) => sumarDias(hoy, i - DIAS_AGUA + 1));
    Promise.all([leerObjetivos(jugador.id), leerControles(jugador.id), leerHorarios(jugador.divisionActual), leerHidratacion(jugador.id, fechas)])
      .then(([o, controles, horarios, agua]) => vivo && setDatos({ ...o, controles, horarios, agua }))
      .catch((e) => vivo && setError((e as Error).message));
    return () => {
      vivo = false;
    };
  }, [jugador, hoy]);

  if (error) return <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>;
  if (!datos) return <p className="mt-6 text-tenue">Cargando…</p>;

  const { objetivos: o, controles, horarios, agua } = datos;
  const ultPeso = ultimoCon(controles, "pesoKg");
  const ultAdiposa = ultimoCon(controles, "adiposaG", "consultorio");
  const ultEstatura = ultimoCon(controles, "estaturaM");
  const rango: [number, number] | null = o.adiposaMinG != null && o.adiposaMaxG != null ? [o.adiposaMinG, o.adiposaMaxG] : null;
  const enRango = ultAdiposa && rango ? ultAdiposa.adiposaG! >= rango[0] && ultAdiposa.adiposaG! <= rango[1] : null;
  const kcal = kcalObjetivo(o);
  const macros = ultPeso && kcal ? calcularMacros(ultPeso.pesoKg, kcal, o.hcGkg, o.protGkg) : null;
  const ideal = (f: string) => (ultPeso ? aguaIdealMl(ultPeso.pesoKg, o.aguaMlKg, o.aguaExtraMl, entrena(horarios, f)) : null);
  const aguaHoy = agua[agua.length - 1];
  const idealHoy = ideal(hoy);
  const pctAgua = idealHoy ? Math.round((aguaHoy.totalMl / idealHoy) * 100) : null;
  const orina = [...agua].reverse().find((d) => d.orina !== null)?.orina ?? null;
  const est = estadoOrina(orina);
  const periodo = estadoPeriodo(controles, TEMPORADA_ACTUAL);
  const series = seriesPorTemporada(controles, campo);
  const minerales = MINERALES.filter((m) => o.minerales[m.id] != null);

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div>
        <p className="etiqueta text-tenue">{propio ? "Mi resumen" : "Resumen de nutrición"}</p>
        <h2 className="titulo text-2xl text-texto">
          {jugador.nombre} {jugador.apellido}
        </h2>
        <p className="text-sm text-suave">
          {nombreDivision(jugador.divisionActual)}
          {jugador.puestoNombre ? ` · ${jugador.puestoNombre}` : ""}
        </p>
      </div>

      {!datos.cargados && controles.length === 0 && (
        <p className="rounded-xl bg-amber-400/10 p-4 text-sm text-amber-200">
          Todavía no tiene objetivos ni controles cargados por la nutricionista.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi etiqueta="Peso hoy" valor={ultPeso ? `${fmt1(ultPeso.pesoKg)} kg` : "—"}>
          {ultPeso && (
            <Chip tono={ultPeso.origen === "casa" ? "violeta" : "acento"}>
              {ultPeso.origen === "casa" ? "Cargado en casa" : "Consultorio"} · {fechaCorta(ultPeso.fecha)}
            </Chip>
          )}
          {o.pesoObjetivoKg != null && <p className="mt-1 text-xs text-suave">Objetivo {fmt1(o.pesoObjetivoKg)} kg</p>}
          {ultEstatura && <p className="mt-1 text-xs text-suave">Estatura {Math.round(ultEstatura.estaturaM! * 100)} cm</p>}
        </Kpi>
        <Kpi etiqueta="Masa adiposa" valor={ultAdiposa ? `${fmt0(ultAdiposa.adiposaG!)} g` : "—"}>
          {enRango !== null && <Chip tono={enRango ? "ok" : "alerta"}>{enRango ? "En rango ideal" : "Fuera del rango ideal"}</Chip>}
        </Kpi>
        <Kpi etiqueta="Kcal indicadas" valor={kcal ? fmt0(kcal) : "—"}>
          <span className="text-xs text-tenue">por día</span>
        </Kpi>
        <Kpi etiqueta="Agua hoy" valor={`${fmt0(aguaHoy.totalMl)} ml`}>
          {pctAgua !== null && <Chip tono={pctAgua >= 90 ? "ok" : "alerta"}>{pctAgua}% del ideal</Chip>}
        </Kpi>
        <Kpi etiqueta="Próximo control" valor={o.proximoControl ? fechaCorta(o.proximoControl) : "—"}>
          <span className="text-xs text-tenue">{o.proximoControl ? o.proximoControlNota || "Control" : "Sin agendar"}</span>
        </Kpi>
      </div>

      {periodo.hoy && (
        <div>
          <p className="etiqueta text-tenue">Cómo estaba, cómo venía, cómo está</p>
          <div className="mt-2 grid gap-3 md:grid-cols-3">
            <Estado titulo="Inicio de temporada" c={periodo.inicio} controles={controles} />
            <Estado titulo="Hace unos 3 meses" c={periodo.venia} controles={controles} />
            <Estado titulo="Hoy" c={periodo.hoy} controles={controles} />
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Estado de peso">
          <GraficoEvolucion controles={controles} campo="pesoKg" compacto />
          <LeyendaEvolucion />
        </Tarjeta>
        <Tarjeta titulo="Hidratación" extra={<span className="text-xs text-tenue">Informado por el jugador</span>}>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-suave">
              <b className="text-lg text-texto">{fmt0(aguaHoy.totalMl)} ml</b>
              {idealHoy !== null && ` de ${fmt0(idealHoy)} ml hoy${entrena(horarios, hoy) ? " (entrena)" : ""}`}
            </p>
            {est && (
              <span className="flex items-center gap-2">
                <i className="inline-block h-4 w-4 rounded" style={{ background: COLORES_ORINA[orina! - 1] }} />
                <Chip tono={est.nivel === "bien" ? "ok" : est.nivel === "justa" ? "alerta" : "mal"}>{est.texto}</Chip>
              </span>
            )}
          </div>
          {pctAgua !== null && (
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-superficie-alta">
              <div className="h-full bg-acento" style={{ width: `${Math.min(100, pctAgua)}%` }} />
            </div>
          )}
          {aguaHoy.registros.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {aguaPorTipo(aguaHoy.registros).map((t) => (
                <Chip key={t.tipo}>
                  {t.tipo} · {fmt0(t.ml)} ml
                </Chip>
              ))}
            </div>
          )}
          {idealHoy !== null ? (
            <>
              <GraficoAgua dias={agua.map((d) => ({ fecha: d.fecha, ml: d.totalMl, ideal: ideal(d.fecha)!, hoy: d.fecha === hoy }))} />
              <p className="mt-1 text-xs text-tenue">Barras: lo que tomó (verde si llegó al 90% del ideal). Línea blanca: el ideal del día.</p>
            </>
          ) : (
            <p className="mt-2 text-xs text-tenue">El ideal se calcula cuando haya un peso cargado.</p>
          )}
        </Tarjeta>
      </div>

      <Tarjeta
        titulo="Línea de tiempo por división"
        extra={
          <div className="flex flex-wrap gap-2">
            {(Object.keys(NOMBRE_CAMPO) as CampoGrafico[]).map((k) => (
              <Opcion key={k} activo={campo === k} onClick={() => setCampo(k)}>
                {NOMBRE_CAMPO[k]}
              </Opcion>
            ))}
          </div>
        }
      >
        <p className="text-xs text-tenue">Cada línea es un año, de enero a diciembre. El color indica la división en la que estaba ese año.</p>
        <GraficoTemporadas series={series} campo={campo} temporadaActual={TEMPORADA_ACTUAL} />
      </Tarjeta>

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Lo que tiene indicado por día">
          {macros ? (
            <>
              <div className="mt-2">
                <BarraMacros macros={macros} />
              </div>
              <table className="mt-3 w-full text-sm tabular-nums">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-tenue">
                    <th className="py-1.5 font-semibold">Nutriente</th>
                    <th className="font-semibold">Gramos</th>
                    <th className="font-semibold">g/kg</th>
                    <th className="font-semibold">% kcal</th>
                  </tr>
                </thead>
                <tbody>
                  {macros.map((m) => (
                    <tr key={m.id} className="border-t border-borde">
                      <td className="py-1.5 text-texto">
                        <i className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${puntoMacro(m.id)}`} />
                        {m.nombre}
                      </td>
                      <td className="font-semibold text-texto">{fmt0(m.g)} g</td>
                      <td className="text-suave">{fmt1(m.gkg)}</td>
                      <td className="text-suave">{m.pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="mt-2 text-sm text-tenue">Falta cargar las kcal o el peso.</p>
          )}
          {minerales.length > 0 && (
            <>
              <p className="etiqueta mt-4 text-tenue">Minerales (mg por día)</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {minerales.map((m) => (
                  <Chip key={m.id}>
                    {m.nombre} {fmt0(o.minerales[m.id]!)}
                  </Chip>
                ))}
              </div>
            </>
          )}
          {ultPeso && (
            <>
              <p className="etiqueta mt-4 text-tenue">Agua</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Chip tono="acento">{fmt0(aguaIdealMl(ultPeso.pesoKg, o.aguaMlKg, o.aguaExtraMl, false))} ml en días de descanso</Chip>
                <Chip tono="acento">{fmt0(aguaIdealMl(ultPeso.pesoKg, o.aguaMlKg, o.aguaExtraMl, true))} ml con entrenamiento</Chip>
              </div>
            </>
          )}
          <p className="mt-3 text-xs text-tenue">Las kcal que come el jugador se van a ver cuando se sume el registro de comidas.</p>
        </Tarjeta>
        <Tarjeta titulo="Controles e indicaciones">
          <dl className="mt-2 text-sm">
            <Fila t="Próximo control" v={o.proximoControl ? `${fechaCorta(o.proximoControl)}${o.proximoControlNota ? ` · ${o.proximoControlNota}` : ""}` : "Sin agendar"} />
            <Fila t="Último control en consultorio" v={ultimoCon(controles, "pesoKg", "consultorio") ? fechaCorta(ultimoCon(controles, "pesoKg", "consultorio")!.fecha) : "—"} />
            {rango && <Fila t="Masa adiposa ideal" v={`${fmt0(rango[0])} a ${fmt0(rango[1])} g`} />}
          </dl>
          {o.aguaIndicaciones && (
            <>
              <p className="etiqueta mt-4 text-tenue">Hidratación</p>
              <p className="mt-1 text-sm text-suave">{o.aguaIndicaciones}</p>
            </>
          )}
          {o.objetivos && (
            <>
              <p className="etiqueta mt-4 text-tenue">Objetivos</p>
              <p className="mt-1 text-sm text-suave">{o.objetivos}</p>
            </>
          )}
        </Tarjeta>
      </div>
    </div>
  );
}

function Kpi({ etiqueta, valor, children }: { etiqueta: string; valor: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-borde bg-superficie p-3">
      <p className="etiqueta text-tenue">{etiqueta}</p>
      <p className="titulo mt-1 text-xl text-texto tabular-nums">{valor}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

const TONOS = {
  neutro: "bg-superficie-alta text-suave",
  acento: "bg-acento/15 text-acento",
  ok: "bg-emerald-400/15 text-emerald-300",
  alerta: "bg-amber-400/15 text-amber-300",
  mal: "bg-red-500/15 text-red-300",
  violeta: "bg-violet-400/15 text-violet-300",
};

export function Chip({ tono = "neutro", children }: { tono?: keyof typeof TONOS; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONOS[tono]}`}>{children}</span>;
}

export function Tarjeta({ titulo, extra, children }: { titulo: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-borde bg-superficie p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="titulo text-base text-texto">{titulo}</h3>
        {extra}
      </div>
      {children}
    </section>
  );
}

function Fila({ t, v }: { t: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-t border-borde py-2 first:border-t-0">
      <dt className="text-tenue">{t}</dt>
      <dd className="text-right text-texto">{v}</dd>
    </div>
  );
}

function Estado({ titulo, c, controles }: { titulo: string; c: ControlAntropometrico | null; controles: ControlAntropometrico[] }) {
  if (!c)
    return (
      <div className="rounded-2xl border border-borde bg-superficie p-3">
        <p className="etiqueta text-tenue">{titulo}</p>
        <p className="mt-1 text-sm text-tenue">Sin control</p>
      </div>
    );
  const delta = (campo: "adiposaG" | "muscularG", buenaBaja: boolean) => {
    const d = variaciones(controles.filter((x) => x.origen === "consultorio"), c, campo).anterior;
    if (d === null || d === 0) return null;
    const bien = d < 0 === buenaBaja;
    return <span className={`ml-1 text-xs font-semibold ${bien ? "text-emerald-300" : "text-amber-300"}`}>{`${d > 0 ? "+" : ""}${fmt0(d)} g`}</span>;
  };
  return (
    <div className="rounded-2xl border border-borde bg-superficie p-3">
      <p className="etiqueta text-tenue">{titulo}</p>
      <p className="text-xs text-tenue">{fechaCorta(c.fecha)}</p>
      <p className="titulo mt-1 text-xl text-texto tabular-nums">{fmt1(c.pesoKg)} kg</p>
      <p className="text-sm text-suave tabular-nums">
        Adiposa {c.adiposaG != null ? `${fmt0(c.adiposaG)} g` : "—"}
        {delta("adiposaG", true)}
      </p>
      <p className="text-sm text-suave tabular-nums">
        Muscular {c.muscularG != null ? `${fmt0(c.muscularG)} g` : "—"}
        {delta("muscularG", false)}
      </p>
    </div>
  );
}
