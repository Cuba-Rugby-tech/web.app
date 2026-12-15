"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  contarJugadoresActivos,
  guardarObjetivoMediciones,
  leerJugador,
  leerKpi,
  leerProximosControles,
  type ProximoControl,
} from "@/components/nutricion/datos";
import { Chip, Tarjeta } from "@/components/nutricion/ResumenNutricion";
import { nombreDivision } from "@/lib/estructura";
import {
  distanciaObjetivoPorSemana,
  fechaCorta,
  LEJOS_OBJETIVO_KG,
  leerEntero,
  MARGEN_OBJETIVO_KG,
  medidosPorSemana,
  pesanEnCasaPorSemana,
  pesosRecientesEnCasa,
  planPorSemana,
  semanasDesde,
  sumarDias,
  type DistanciaSemana,
  type KpiNutricion,
} from "@/lib/nutricion";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador } from "@/lib/types";

// Inicio de la nutricionista: índices generales del objetivo de mediciones (desde el inicio, semana a semana),
// quiénes se pesan en casa, peso de medición vs peso objetivo, próximas mediciones y alertas de pesos cargados
// en casa. Los totales salen de nutricionKpi/{año}, que se actualiza al guardar cada control.

const fmt1 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
const corta = (f: string) => fechaCorta(f).slice(0, -3); // "1 feb"

interface Datos {
  kpi: KpiNutricion;
  activos: number;
  proximos: ProximoControl[];
  nombres: Record<string, Jugador | null>;
}

export function PanelNutricion({ puedeEditar }: { puedeEditar: boolean }) {
  const hoy = fechaLocal();
  const anio = Number(hoy.slice(0, 4));
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [kpi, activos, proximos] = await Promise.all([leerKpi(anio), contarJugadoresActivos(), leerProximosControles(hoy)]);
      const ids = new Set([...proximos.map((p) => p.jugadorId), ...pesosRecientesEnCasa(kpi.casa, sumarDias(hoy, -7)).map((p) => p.jugadorId)]);
      const js = await Promise.all([...ids].map((id) => leerJugador(id).catch(() => null)));
      setDatos({ kpi, activos, proximos, nombres: Object.fromEntries([...ids].map((id, i) => [id, js[i]])) });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [anio, hoy]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) return <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>;
  if (!datos) return <p className="mt-6 text-tenue">Cargando…</p>;

  const { kpi, activos, proximos, nombres } = datos;
  const meta = kpi.meta ?? activos;
  const antesDelInicio = hoy < kpi.inicio;
  const semanas = antesDelInicio ? [] : semanasDesde(kpi.inicio, hoy);
  const medidos = medidosPorSemana(kpi.controles, kpi.inicio, semanas);
  const plan = planPorSemana(meta, kpi.inicio, kpi.limite, semanas);
  const n = semanas.length;
  const medHoy = medidos[n - 1] ?? 0;
  const planHoy = plan[n - 1] ?? 0;
  const ultimas4 = semanas.slice(-4);
  const enCasa = pesanEnCasaPorSemana(kpi.casa, ultimas4);
  const dist = distanciaObjetivoPorSemana(kpi, semanas);
  const dHoy = dist[n - 1];
  const conObjetivo = dHoy ? dHoy.en + dHoy.cerca + dHoy.lejos : 0;
  const alertas = pesosRecientesEnCasa(kpi.casa, sumarDias(hoy, -7));
  const nombre = (id: string) => {
    const j = nombres[id];
    return j ? `${j.apellido}, ${j.nombre}` : "Jugador";
  };

  return (
    <div className="mt-6 flex flex-col gap-4">
      <ObjetivoMediciones kpi={kpi} anio={anio} activos={activos} puedeEditar={puedeEditar} onGuardado={cargar} />

      {antesDelInicio ? (
        <p className="rounded-xl border border-borde bg-superficie p-4 text-sm text-suave">
          El objetivo arranca el {fechaCorta(kpi.inicio)}. Desde ese día se ven acá las mediciones semana a semana.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi titulo="Mediciones hechas" valor={`${medHoy} de ${meta}`}>
              <Chip tono={medHoy >= planHoy ? "ok" : "alerta"}>
                {meta ? Math.round((medHoy / meta) * 100) : 0}% · plan a hoy {planHoy}
              </Chip>
            </Kpi>
            <Kpi titulo="Se pesan solos" valor={`${enCasa[enCasa.length - 1] ?? 0} de ${meta}`}>
              <span className="text-xs text-suave">Esta semana, al menos un peso en casa</span>
            </Kpi>
            <Kpi titulo="En peso objetivo" valor={conObjetivo ? `${Math.round((dHoy.en / conObjetivo) * 100)}%` : "—"}>
              <span className="text-xs text-suave">
                {conObjetivo ? `${dHoy.en} de ${conObjetivo} con objetivo (±${MARGEN_OBJETIVO_KG} kg)` : "Cargá el peso objetivo en la ficha"}
              </span>
            </Kpi>
            <Kpi titulo="Distancia al objetivo" valor={dHoy?.promedioKg != null ? `${fmt1(dHoy.promedioKg)} kg` : "—"}>
              <span className="text-xs text-suave">Promedio de los medidos</span>
            </Kpi>
          </div>

          <Tarjeta titulo="Mediciones realizadas vs objetivo" extra={<span className="text-xs text-tenue">Acumulado, semana a semana desde el {corta(kpi.inicio)}</span>}>
            <GraficoMediciones semanas={semanas} medidos={medidos} plan={plan} meta={meta} />
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
              <Punto color="bg-emerald-400" texto="Al día con el plan" />
              <Punto color="bg-acento" texto="Por debajo del plan" />
              <Punto color="bg-texto" texto={kpi.limite ? `Plan lineal hasta el ${corta(kpi.limite)}` : "Meta"} />
            </div>
          </Tarjeta>

          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Se pesan por su cuenta" extra={<span className="text-xs text-tenue">Último mes</span>}>
              <GraficoCasa semanas={ultimas4} valores={enCasa} meta={meta} />
            </Tarjeta>
            <Tarjeta titulo="Peso de medición vs peso objetivo">
              <GraficoDistancia semanas={semanas} dist={dist} />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
                <Punto color="bg-emerald-400" texto={`±${MARGEN_OBJETIVO_KG} kg`} />
                <Punto color="bg-amber-400" texto={`${MARGEN_OBJETIVO_KG} a ${LEJOS_OBJETIVO_KG} kg`} />
                <Punto color="bg-red-400" texto={`Más de ${LEJOS_OBJETIVO_KG} kg`} />
              </div>
            </Tarjeta>
          </div>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Próximas mediciones">
          {proximos.length === 0 ? (
            <p className="mt-2 text-sm text-tenue">No hay controles agendados. Se agendan en la ficha clínica de cada jugador.</p>
          ) : (
            <ul className="mt-2">
              {proximos.map((p) => (
                <li key={p.jugadorId} className="flex items-center justify-between gap-3 border-t border-borde py-2 text-sm first:border-t-0">
                  <span>
                    <span className="text-texto">{nombre(p.jugadorId)}</span>
                    <span className="block text-xs text-tenue">
                      {nombres[p.jugadorId] ? nombreDivision(nombres[p.jugadorId]!.divisionActual) : ""}
                      {p.nota ? ` · ${p.nota}` : ""}
                    </span>
                  </span>
                  <Chip tono="acento">{fechaCorta(p.fecha)}</Chip>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
        <Tarjeta titulo="Alertas de actualización" extra={<span className="text-xs text-tenue">Pesos cargados en casa · últimos 7 días</span>}>
          {alertas.length === 0 ? (
            <p className="mt-2 text-sm text-tenue">Nadie cargó su peso en casa en la última semana.</p>
          ) : (
            <ul className="mt-2">
              {alertas.map((a) => {
                const obj = kpi.objetivos[a.jugadorId];
                const d = a.anteriorKg == null ? null : Math.round((a.kg - a.anteriorKg) * 10) / 10;
                return (
                  <li key={a.jugadorId} className="flex flex-wrap items-center justify-between gap-2 border-t border-borde py-2 text-sm first:border-t-0">
                    <span className="text-texto">{nombre(a.jugadorId)}</span>
                    <span className="tabular-nums text-suave">
                      <b className="text-texto">{fmt1(a.kg)} kg</b>
                      {d != null && d !== 0 && <span className={d > 0 ? "text-amber-300" : "text-emerald-300"}> {d > 0 ? "+" : ""}{fmt1(d)}</span>}
                      {obj != null && <span className="text-tenue"> · objetivo {fmt1(obj)} kg</span>}
                      <span className="text-tenue"> · {corta(a.f)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Tarjeta>
      </div>

      <section className="rounded-2xl border border-dashed border-borde p-4">
        <h2 className="etiqueta text-tenue">Muro de comidas · Pronto</h2>
        <p className="mt-1 text-sm text-suave">Las fotos de las comidas necesitan Cloud Storage (plan Blaze). Se suma en una próxima parte.</p>
      </section>

      <Link href="/nutricion/" className="self-start text-sm text-acento hover:underline">
        Ir a Nutrición por jugador →
      </Link>
    </div>
  );
}

function ObjetivoMediciones({
  kpi,
  anio,
  activos,
  puedeEditar,
  onGuardado,
}: {
  kpi: KpiNutricion;
  anio: number;
  activos: number;
  puedeEditar: boolean;
  onGuardado: () => Promise<void>;
}) {
  const [inicio, setInicio] = useState(kpi.inicio);
  const [limite, setLimite] = useState(kpi.limite ?? "");
  const [meta, setMeta] = useState(kpi.meta == null ? "" : String(kpi.meta));
  const [estado, setEstado] = useState<string | null>(null);
  const campo = "rounded-lg border border-borde bg-panel px-2.5 py-1.5 text-sm text-texto tabular-nums [color-scheme:dark]";

  async function guardar() {
    const m = meta.trim() ? leerEntero(meta) : null;
    if (meta.trim() && (m === null || m < 1 || m > 2000)) return setEstado("Meta: de 1 a 2.000 jugadores.");
    if (!inicio || (limite && limite < inicio)) return setEstado("Revisá las fechas.");
    try {
      await guardarObjetivoMediciones(anio, { inicio, limite: limite || null, meta: m });
      setEstado("Guardado.");
      await onGuardado();
    } catch (e) {
      setEstado(`No se pudo guardar: ${(e as Error).message}`);
    }
  }

  return (
    <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-borde bg-superficie p-4">
      <div className="mr-auto">
        <h2 className="etiqueta text-tenue">Objetivo de mediciones {anio}</h2>
        <p className="mt-1 text-sm text-suave">
          Meta: {kpi.meta ?? `${activos} (todos los jugadores activos)`} · desde el {fechaCorta(kpi.inicio)}
          {kpi.limite ? ` hasta el ${fechaCorta(kpi.limite)}` : ""}
        </p>
      </div>
      {puedeEditar && (
        <>
          <label className="flex flex-col gap-1 text-xs text-tenue">
            Desde
            <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={campo} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-tenue">
            Hasta
            <input type="date" value={limite} onChange={(e) => setLimite(e.target.value)} className={campo} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-tenue">
            Meta (vacío = activos)
            <input inputMode="numeric" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder={String(activos)} className={`${campo} w-28`} />
          </label>
          <button onClick={guardar} className="etiqueta corte-angulo bg-acento px-5 py-2 text-fondo hover:bg-acento/90">
            Guardar
          </button>
          {estado && <span className="w-full text-sm text-suave">{estado}</span>}
        </>
      )}
    </section>
  );
}

function Kpi({ titulo, valor, children }: { titulo: string; valor: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-borde bg-superficie p-4">
      <p className="etiqueta text-tenue">{titulo}</p>
      <p className="titulo mt-1 text-2xl text-texto tabular-nums">{valor}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Punto({ color, texto }: { color: string; texto: string }) {
  return (
    <span>
      <i className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full ${color}`} />
      {texto}
    </span>
  );
}

function ejeY(y: number, pl: number, ancho: number, texto: string) {
  return (
    <g key={`e${texto}`}>
      <line x1={pl} x2={ancho} y1={y} y2={y} className="stroke-borde" />
      <text x={pl - 6} y={y + 4} textAnchor="end" className="fill-tenue text-[10.5px]">
        {texto}
      </text>
    </g>
  );
}

function GraficoMediciones({ semanas, medidos, plan, meta }: { semanas: string[]; medidos: number[]; plan: number[]; meta: number }) {
  const W = 720, H = 240, pl = 40, pr = 70, pt = 16, pb = 30;
  const n = semanas.length;
  const mx = Math.max(meta, ...medidos, 1) * 1.1;
  const bw = (W - pl - pr) / Math.max(n, 1);
  const Y = (v: number) => pt + (1 - v / mx) * (H - pt - pb);
  const cx = (i: number) => pl + i * bw + bw / 2;
  const paso = mx > 400 ? 100 : mx > 200 ? 50 : mx > 80 ? 25 : 10;
  const ejes = [];
  for (let v = 0; v <= mx; v += paso) ejes.push(ejeY(Y(v), pl, W - pr, String(v)));
  const cadaCuanto = Math.ceil(n / 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label="Mediciones realizadas vs objetivo">
      {ejes}
      <line x1={pl} x2={W - pr} y1={Y(meta)} y2={Y(meta)} strokeDasharray="2 4" className="stroke-emerald-400" />
      <text x={W - pr + 6} y={Y(meta) + 4} className="fill-emerald-300 text-[11px] font-bold">
        Meta {meta}
      </text>
      {semanas.map((s, i) => {
        const wd = bw * 0.64;
        return (
          <g key={s}>
            <rect x={cx(i) - wd / 2} y={Y(medidos[i])} width={wd} height={H - pb - Y(medidos[i])} rx={3} className={medidos[i] >= plan[i] ? "fill-emerald-400" : "fill-acento"}>
              <title>{`Semana ${i + 1} (${fechaCorta(s)}): ${medidos[i]} medidos · plan ${plan[i]}`}</title>
            </rect>
            {(i % cadaCuanto === 0 || i === n - 1) && (
              <text x={cx(i)} y={H - 10} textAnchor="middle" className="fill-tenue text-[10px]">
                {corta(s)}
              </text>
            )}
          </g>
        );
      })}
      {n > 0 && (
        <>
          <path d={plan.map((v, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${Y(v).toFixed(1)}`).join("")} fill="none" strokeWidth={2} strokeDasharray="5 4" className="stroke-texto" />
          <text x={W - pr + 6} y={Y(plan[n - 1]) + 4} className="fill-texto text-[11px]">
            Plan {plan[n - 1]}
          </text>
          <text x={cx(n - 1)} y={Y(medidos[n - 1]) - 8} textAnchor="middle" className="fill-texto text-[12px] font-extrabold">
            {medidos[n - 1]}
          </text>
        </>
      )}
    </svg>
  );
}

function GraficoCasa({ semanas, valores, meta }: { semanas: string[]; valores: number[]; meta: number }) {
  const W = 360, H = 220, pl = 36, pr = 10, pt = 22, pb = 40;
  const n = semanas.length;
  const bw = (W - pl - pr) / Math.max(n, 1);
  const Y = (v: number) => pt + (1 - v / 100) * (H - pt - pb);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label="Se pesan por su cuenta">
      {[0, 25, 50, 75, 100].map((v) => ejeY(Y(v), pl, W - pr, `${v}%`))}
      {semanas.map((s, i) => {
        const p = meta ? Math.min(100, Math.round((valores[i] / meta) * 100)) : 0;
        const wd = bw * 0.56, x = pl + i * bw + (bw - wd) / 2, ultima = i === n - 1;
        return (
          <g key={s}>
            <rect x={x} y={Y(p)} width={wd} height={H - pb - Y(p)} rx={3} className={ultima ? "fill-acento" : "fill-violet-400/70"}>
              <title>{`Semana del ${fechaCorta(s)}: ${valores[i]} de ${meta}`}</title>
            </rect>
            <text x={x + wd / 2} y={Y(p) - 6} textAnchor="middle" className="fill-texto text-[12px] font-extrabold">
              {p}%
            </text>
            <text x={x + wd / 2} y={H - 22} textAnchor="middle" className={`text-[10.5px] ${ultima ? "fill-texto font-bold" : "fill-tenue"}`}>
              {ultima ? "Esta semana" : corta(s)}
            </text>
            <text x={x + wd / 2} y={H - 8} textAnchor="middle" className="fill-tenue text-[9.5px]">
              {valores[i]} de {meta}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function GraficoDistancia({ semanas, dist }: { semanas: string[]; dist: DistanciaSemana[] }) {
  const W = 360, H = 220, pl = 32, pr = 8, pt = 12, pb = 26;
  const n = semanas.length;
  const tot = dist.map((d) => d.en + d.cerca + d.lejos);
  if (!tot.some((t) => t > 0)) return <p className="mt-3 text-sm text-tenue">Todavía no hay jugadores medidos con peso objetivo.</p>;
  const mx = Math.max(...tot) * 1.1;
  const bw = (W - pl - pr) / Math.max(n, 1);
  const Y = (v: number) => pt + (1 - v / mx) * (H - pt - pb);
  const paso = mx > 100 ? 25 : mx > 40 ? 10 : 5;
  const ejes = [];
  for (let v = 0; v <= mx; v += paso) ejes.push(ejeY(Y(v), pl, W - pr, String(v)));
  const cadaCuanto = Math.ceil(n / 5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label="Peso de medición vs peso objetivo">
      {ejes}
      {dist.map((d, i) => {
        const wd = bw * 0.7, x = pl + i * bw + (bw - wd) / 2;
        let base = 0;
        const partes: [number, string, string][] = [
          [d.en, "fill-emerald-400", "en objetivo"],
          [d.cerca, "fill-amber-400", `a ${MARGEN_OBJETIVO_KG}–${LEJOS_OBJETIVO_KG} kg`],
          [d.lejos, "fill-red-400", `a más de ${LEJOS_OBJETIVO_KG} kg`],
        ];
        return (
          <g key={semanas[i]}>
            {partes.map(([v, cls, t]) => {
              const y0 = base;
              base += v;
              return v > 0 ? (
                <rect key={t} x={x} y={Y(y0 + v)} width={wd} height={Y(y0) - Y(y0 + v)} className={cls}>
                  <title>{`Semana ${i + 1}: ${v} ${t}`}</title>
                </rect>
              ) : null;
            })}
            {(i % cadaCuanto === 0 || i === n - 1) && (
              <text x={x + wd / 2} y={H - 8} textAnchor="middle" className="fill-tenue text-[10px]">
                {corta(semanas[i])}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
