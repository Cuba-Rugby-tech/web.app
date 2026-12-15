"use client";

import { nombreDivision } from "@/lib/estructura";
import { fechaCorta, MESES_CORTOS, ordenarControles, type ControlAntropometrico, type Macro, type SerieTemporada } from "@/lib/nutricion";

// Gráficos SVG del módulo Nutrición (sin librerías). Los colores salen del tema (fill-*/stroke-*).

const fmt1 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
const fmt0 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });

export type CampoGrafico = "pesoKg" | "adiposaG" | "muscularG";

export const NOMBRE_CAMPO: Record<CampoGrafico, string> = {
  pesoKg: "Peso",
  adiposaG: "Masa adiposa",
  muscularG: "Masa muscular",
};

const valorTxt = (campo: CampoGrafico, v: number) => (campo === "pesoKg" ? `${fmt1(v)} kg` : `${fmt1(v / 1000)} kg`);

// Evolución: consultorio (línea llena, círculos) y en casa (rombos violetas)
export function GraficoEvolucion({
  controles,
  campo,
  rango,
  compacto = false,
}: {
  controles: ControlAntropometrico[];
  campo: CampoGrafico;
  rango?: [number, number] | null; // rango ideal (masa adiposa)
  compacto?: boolean; // para tarjetas angostas (letra más grande en proporción)
}) {
  const cs = ordenarControles(controles).filter((c) => c[campo] != null);
  if (cs.length < 2) return <p className="mt-3 text-sm text-tenue">Hace falta un segundo control para ver la curva.</p>;
  const W = compacto ? 520 : 760, H = compacto ? 230 : 250, pl = 64, pr = 48, pt = 16, pb = 30;
  const t = (f: string) => new Date(`${f}T12:00:00`).getTime();
  const x0 = t(cs[0].fecha), x1 = t(cs[cs.length - 1].fecha);
  let vals = cs.map((c) => c[campo]!);
  if (rango) vals = vals.concat(rango);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  const pad = (mx - mn) * 0.15 || 1;
  mn -= pad;
  mx += pad;
  const X = (f: string) => pl + ((t(f) - x0) / (x1 - x0 || 1)) * (W - pl - pr);
  const Y = (v: number) => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
  const cons = cs.filter((c) => c.origen === "consultorio");
  const linea = (xs: ControlAntropometrico[]) => xs.map((c, i) => `${i ? "L" : "M"}${X(c.fecha).toFixed(1)},${Y(c[campo]!).toFixed(1)}`).join("");
  const ultimo = cs[cs.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full" role="img" aria-label={`Evolución: ${NOMBRE_CAMPO[campo]}`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const v = mn + ((mx - mn) * i) / 4;
        return (
          <g key={i}>
            <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} className="stroke-borde" />
            <text x={pl - 8} y={Y(v) + 4} textAnchor="end" fontSize={11} className="fill-tenue">
              {valorTxt(campo, v)}
            </text>
          </g>
        );
      })}
      {rango && (
        <rect x={pl} y={Y(rango[1])} width={W - pl - pr} height={Y(rango[0]) - Y(rango[1])} className="fill-emerald-400/10" />
      )}
      <path d={linea(cs)} fill="none" strokeWidth={2} strokeDasharray="4 4" className="stroke-acento/40" />
      {cons.length > 1 && <path d={linea(cons)} fill="none" strokeWidth={2.5} className="stroke-acento" />}
      {cs.map((c) =>
        c.origen === "consultorio" ? (
          <circle key={c.id} cx={X(c.fecha)} cy={Y(c[campo]!)} r={5} strokeWidth={2} className="fill-acento stroke-fondo">
            <title>{`${fechaCorta(c.fecha)} · consultorio · ${valorTxt(campo, c[campo]!)}`}</title>
          </circle>
        ) : (
          <rect
            key={c.id}
            x={X(c.fecha) - 5}
            y={Y(c[campo]!) - 5}
            width={10}
            height={10}
            transform={`rotate(45 ${X(c.fecha)} ${Y(c[campo]!)})`}
            strokeWidth={2}
            className="fill-fondo stroke-violet-400"
          >
            <title>{`${fechaCorta(c.fecha)} · en casa · ${valorTxt(campo, c[campo]!)}`}</title>
          </rect>
        ),
      )}
      <text x={X(ultimo.fecha) - 8} y={Y(ultimo[campo]!) - 12} textAnchor="end" fontSize={12} fontWeight={700} className="fill-texto">
        {valorTxt(campo, ultimo[campo]!)}
      </text>
      {cs.map((c, i) =>
        i === 0 || i === cs.length - 1 || cs.length <= 8 ? (
          <text key={`f${c.id}`} x={X(c.fecha)} y={H - 10} textAnchor="middle" fontSize={10.5} className="fill-tenue">
            {fechaCorta(c.fecha)}
          </text>
        ) : null,
      )}
    </svg>
  );
}

export function LeyendaEvolucion() {
  return (
    <p className="mt-1 flex flex-wrap gap-4 text-xs text-suave">
      <span className="flex items-center gap-1.5">
        <i className="inline-block h-2.5 w-2.5 rounded-full bg-acento" /> Consultorio (nutricionista)
      </span>
      <span className="flex items-center gap-1.5">
        <i className="inline-block h-2.5 w-2.5 rotate-45 border-2 border-violet-400" /> Cargado por el jugador en casa
      </span>
    </p>
  );
}

// Colores por división (línea de tiempo)
const COLOR_DIV: Record<string, string> = {
  plantel: "stroke-acento fill-acento",
  m22: "stroke-emerald-400 fill-emerald-400",
  m19: "stroke-amber-400 fill-amber-400",
  m17: "stroke-rose-400 fill-rose-400",
  m16: "stroke-violet-400 fill-violet-400",
  m15: "stroke-cyan-400 fill-cyan-400",
};
const BG_DIV: Record<string, string> = {
  plantel: "bg-acento",
  m22: "bg-emerald-400",
  m19: "bg-amber-400",
  m17: "bg-rose-400",
  m16: "bg-violet-400",
  m15: "bg-cyan-400",
};

// Línea de tiempo por división: una línea por año (enero a diciembre), con el color de la división de ese año
export function GraficoTemporadas({ series, campo, temporadaActual }: { series: SerieTemporada[]; campo: CampoGrafico; temporadaActual: number }) {
  if (series.length === 0) return <p className="mt-3 text-sm text-tenue">Todavía no hay controles de consultorio.</p>;
  const W = 760, H = 260, pl = 64, pr = 120, pt = 14, pb = 28;
  const vals = series.flatMap((s) => s.puntos.map((p) => p.valor));
  let mn = Math.min(...vals), mx = Math.max(...vals);
  const pad = (mx - mn) * 0.12 || 1;
  mn -= pad;
  mx += pad;
  const X = (m: number) => pl + ((m - 1) / 11) * (W - pl - pr);
  const Y = (v: number) => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
  // Etiquetas al final de cada línea, sin superponerse
  const etiquetas = series
    .map((s) => ({ s, y: Y(s.puntos[s.puntos.length - 1].valor) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < etiquetas.length; i++) if (etiquetas[i].y - etiquetas[i - 1].y < 14) etiquetas[i].y = etiquetas[i - 1].y + 14;
  const divsUsadas = [...new Set(series.map((s) => s.divisionId))];
  return (
    <>
      <div className="mt-2 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[560px]" role="img" aria-label="Evolución por división y año">
          {[0, 1, 2, 3, 4].map((i) => {
            const v = mn + ((mx - mn) * i) / 4;
            return (
              <g key={i}>
                <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} className="stroke-borde" />
                <text x={pl - 8} y={Y(v) + 4} textAnchor="end" fontSize={11} className="fill-tenue">
                  {valorTxt(campo, v)}
                </text>
              </g>
            );
          })}
          {MESES_CORTOS.map((m, i) => (
            <text key={m} x={X(i + 1)} y={H - 8} textAnchor="middle" fontSize={10.5} className="fill-tenue">
              {m}
            </text>
          ))}
          {series.map((s) => {
            const actual = s.temporada === temporadaActual;
            const d = s.puntos.map((p, i) => `${i ? "L" : "M"}${X(p.mes).toFixed(1)},${Y(p.valor).toFixed(1)}`).join("");
            return (
              <g key={s.temporada} opacity={actual ? 1 : 0.55} className={COLOR_DIV[s.divisionId] ?? "stroke-suave fill-suave"}>
                <path d={d} fill="none" strokeWidth={actual ? 3 : 2} strokeDasharray={actual ? undefined : "6 4"} />
                {s.puntos.map((p) => (
                  <circle key={p.fecha} cx={X(p.mes)} cy={Y(p.valor)} r={actual ? 4.5 : 3} strokeWidth={0}>
                    <title>{`${nombreDivision(s.divisionId)} ${s.temporada} · ${fechaCorta(p.fecha)} · ${valorTxt(campo, p.valor)}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
          {etiquetas.map(({ s, y }) => (
            <text
              key={`e${s.temporada}`}
              x={W - pr + 10}
              y={y + 4}
              fontSize={11.5}
              fontWeight={s.temporada === temporadaActual ? 800 : 500}
              opacity={s.temporada === temporadaActual ? 1 : 0.7}
              className={`${COLOR_DIV[s.divisionId] ?? "fill-suave"} stroke-0`}
              strokeWidth={0}
            >
              {nombreDivision(s.divisionId)} {s.temporada}
            </text>
          ))}
        </svg>
      </div>
      <p className="mt-1 flex flex-wrap gap-4 text-xs text-suave">
        {divsUsadas.map((d) => (
          <span key={d} className="flex items-center gap-1.5">
            <i className={`inline-block h-2.5 w-2.5 rounded-full ${BG_DIV[d] ?? "bg-suave"}`} /> {nombreDivision(d)}
          </span>
        ))}
        <span className="text-tenue">Línea llena: año actual · punteada: años anteriores</span>
      </p>
    </>
  );
}

const COLOR_MACRO: Record<Macro["id"], string> = { hidratos: "bg-acento", proteinas: "bg-emerald-400", grasas: "bg-amber-400" };

export function BarraMacros({ macros }: { macros: Macro[] }) {
  return (
    <div className="flex h-3.5 overflow-hidden rounded-full bg-superficie-alta" aria-hidden="true">
      {macros.map((m) => (
        <span key={m.id} className={COLOR_MACRO[m.id]} style={{ width: `${m.pct}%` }} />
      ))}
    </div>
  );
}

export const puntoMacro = (id: Macro["id"]) => COLOR_MACRO[id];

// Agua de los últimos días contra el ideal de cada día
export function GraficoAgua({ dias }: { dias: { fecha: string; ml: number; ideal: number; hoy: boolean }[] }) {
  const W = 520, H = 180, pl = 44, pr = 10, pt = 12, pb = 26;
  const mx = Math.max(1000, ...dias.map((d) => Math.max(d.ml, d.ideal))) * 1.15;
  const Y = (v: number) => pt + (1 - v / mx) * (H - pt - pb);
  const bw = (W - pl - pr) / dias.length;
  const marcas = [0, 1000, 2000, 3000, 4000, 5000, 6000].filter((v) => v <= mx);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full" role="img" aria-label="Agua de los últimos días">
      {marcas.map((v) => (
        <g key={v}>
          <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} className="stroke-borde" />
          <text x={pl - 6} y={Y(v) + 4} textAnchor="end" fontSize={10.5} className="fill-tenue">
            {v / 1000} L
          </text>
        </g>
      ))}
      {dias.map((d, i) => {
        const x = pl + i * bw + bw * 0.2, w = bw * 0.6;
        const ok = d.ml >= d.ideal * 0.9;
        const dia = "DLMMJVS"[new Date(`${d.fecha}T12:00:00`).getDay()];
        return (
          <g key={d.fecha}>
            {d.ml > 0 && (
              <rect x={x} y={Y(d.ml)} width={w} height={H - pb - Y(d.ml)} rx={3} className={d.hoy ? "fill-acento" : ok ? "fill-emerald-400/85" : "fill-amber-400/85"}>
                <title>{`${fechaCorta(d.fecha)} · ${fmt0(d.ml)} ml de ${fmt0(d.ideal)}`}</title>
              </rect>
            )}
            <line x1={x - 4} x2={x + w + 4} y1={Y(d.ideal)} y2={Y(d.ideal)} strokeWidth={2} className="stroke-texto" />
            <text x={x + w / 2} y={H - 8} textAnchor="middle" fontSize={10} fontWeight={d.hoy ? 700 : 400} className={d.hoy ? "fill-texto" : "fill-tenue"}>
              {d.hoy ? "Hoy" : dia}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
