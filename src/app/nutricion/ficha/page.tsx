"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { borrarControl, guardarControl, guardarObjetivos, leerControles, leerObjetivos } from "@/components/nutricion/datos";
import { BarraMacros, GraficoEvolucion, LeyendaEvolucion, NOMBRE_CAMPO, puntoMacro, type CampoGrafico } from "@/components/nutricion/Graficos";
import { Chip, Tarjeta } from "@/components/nutricion/ResumenNutricion";
import { SelectorJugador } from "@/components/nutricion/SelectorJugador";
import { Opcion } from "@/components/lesiones/FormLesion";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { nombreDivision } from "@/lib/estructura";
import {
  aguaIdealMl,
  calcularMacros,
  cargaNutricion,
  fechaCorta,
  GRASAS_MIN_GKG,
  kcalObjetivo,
  leerDecimal,
  leerEntero,
  MINERALES,
  ordenarControles,
  ultimoCon,
  validarControl,
  validarObjetivos,
  variaciones,
  type ControlAntropometrico,
  type MineralId,
  type ObjetivosNutricion,
} from "@/lib/nutricion";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador } from "@/lib/types";

// Ficha nutricional (nutricionista y admin): objetivos del jugador (kcal, macros, minerales, hidratación, rango
// de masa adiposa, próximo control) y controles antropométricos de consultorio. Regla de oro: no se envía nada.

const fmt1 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
const fmt0 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
const txt = (n: number | null | undefined) => (n == null ? "" : String(n));
const campoCls = "w-full rounded-lg border border-borde bg-panel px-2.5 py-1.5 text-sm text-texto tabular-nums";

export default function FichaNutricionalPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const cargando = sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando");
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const [jugador, setJugador] = useState<Jugador | null>(null);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Ficha nutricional</h1>
            <p className="etiqueta mt-1 text-acento">Objetivos y controles</p>
          </div>
          <Link href="/nutricion/" className="text-sm text-acento hover:underline">
            Ver el resumen →
          </Link>
        </div>
        {cargando ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !perfil || !cargaNutricion(perfil) ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es para la nutricionista y los admins.</p>
        ) : (
          <>
            <SelectorJugador perfil={perfil} elegido={jugador} onElegir={setJugador} />
            {jugador && <Ficha key={jugador.id} jugador={jugador} uid={uid} />}
          </>
        )}
      </main>
    </div>
  );
}

function Ficha({ jugador, uid }: { jugador: Jugador; uid: string }) {
  const [objetivos, setObjetivos] = useState<ObjetivosNutricion | null>(null);
  const [controles, setControles] = useState<ControlAntropometrico[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [o, cs] = await Promise.all([leerObjetivos(jugador.id), leerControles(jugador.id)]);
      setObjetivos(o.objetivos);
      setControles(cs);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [jugador.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) return <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>;
  if (!objetivos) return <p className="mt-6 text-tenue">Cargando…</p>;
  const peso = ultimoCon(controles, "pesoKg")?.pesoKg ?? null;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <FormObjetivos jugador={jugador} inicial={objetivos} peso={peso} uid={uid} onGuardado={cargar} />
      <Controles jugador={jugador} controles={controles} uid={uid} rango={objetivos.adiposaMinG != null && objetivos.adiposaMaxG != null ? [objetivos.adiposaMinG, objetivos.adiposaMaxG] : null} onCambio={cargar} />
    </div>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-tenue">{etiqueta}</span>
      {children}
    </label>
  );
}

function FormObjetivos({
  jugador,
  inicial,
  peso,
  uid,
  onGuardado,
}: {
  jugador: Jugador;
  inicial: ObjetivosNutricion;
  peso: number | null;
  uid: string;
  onGuardado: () => Promise<void>;
}) {
  const [f, setF] = useState({
    mtb: txt(inicial.mtb),
    gaf: txt(inicial.gaf),
    kcal: txt(inicial.kcal),
    hc: txt(inicial.hcGkg),
    prot: txt(inicial.protGkg),
    aguaMlKg: txt(inicial.aguaMlKg),
    aguaExtra: txt(inicial.aguaExtraMl),
    aguaInd: inicial.aguaIndicaciones,
    adMin: txt(inicial.adiposaMinG),
    adMax: txt(inicial.adiposaMaxG),
    prox: inicial.proximoControl ?? "",
    proxNota: inicial.proximoControlNota,
    obj: inicial.objetivos,
    minerales: Object.fromEntries(MINERALES.map((m) => [m.id, txt(inicial.minerales[m.id])])) as Record<MineralId, string>,
  });
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value });
    setEstado(null);
  };

  const o: ObjetivosNutricion = {
    mtb: leerEntero(f.mtb),
    gaf: leerEntero(f.gaf),
    kcal: leerEntero(f.kcal),
    hcGkg: leerDecimal(f.hc) ?? 0,
    protGkg: leerDecimal(f.prot) ?? 0,
    minerales: Object.fromEntries(
      MINERALES.flatMap((m) => {
        const v = leerDecimal(f.minerales[m.id]);
        return v === null ? [] : [[m.id, v]];
      }),
    ),
    aguaMlKg: leerEntero(f.aguaMlKg) ?? 0,
    aguaExtraMl: leerEntero(f.aguaExtra) ?? 0,
    aguaIndicaciones: f.aguaInd.trim(),
    adiposaMinG: leerEntero(f.adMin),
    adiposaMaxG: leerEntero(f.adMax),
    proximoControl: f.prox || null,
    proximoControlNota: f.proxNota.trim(),
    objetivos: f.obj.trim(),
  };
  const kcal = kcalObjetivo(o);
  const macros = peso && kcal ? calcularMacros(peso, kcal, o.hcGkg, o.protGkg) : null;
  const grasas = macros?.find((m) => m.id === "grasas");

  async function guardar() {
    const err = validarObjetivos(o);
    if (err) return setEstado({ tipo: "error", texto: err });
    setGuardando(true);
    try {
      await guardarObjetivos(jugador.id, o, uid);
      setEstado({ tipo: "ok", texto: "Objetivos guardados." });
      await onGuardado();
    } catch (e) {
      setEstado({ tipo: "error", texto: `No se pudo guardar: ${(e as Error).message}` });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <Tarjeta titulo="Objetivos nutricionales" extra={<span className="text-xs text-tenue">{peso ? `Calculado sobre ${fmt1(peso)} kg` : "Cargá un control para calcular los gramos"}</span>}>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo etiqueta="Metabolismo basal (kcal)">
            <input inputMode="numeric" value={f.mtb} onChange={set("mtb")} className={campoCls} />
          </Campo>
          <Campo etiqueta="G.A.F. (kcal)">
            <input inputMode="numeric" value={f.gaf} onChange={set("gaf")} className={campoCls} />
          </Campo>
          <Campo etiqueta="Kcal objetivo (vacío = MTB + G.A.F.)">
            <input inputMode="numeric" value={f.kcal} onChange={set("kcal")} placeholder={o.mtb != null && o.gaf != null ? String(o.mtb + o.gaf) : ""} className={campoCls} />
          </Campo>
          <div className="rounded-xl border border-acento/50 p-2.5">
            <p className="etiqueta text-tenue">Requerimiento</p>
            <p className="titulo text-xl text-texto tabular-nums">{kcal ? `${fmt0(kcal)} kcal` : "—"}</p>
          </div>
          <Campo etiqueta="Hidratos (g/kg)">
            <input inputMode="decimal" value={f.hc} onChange={set("hc")} className={campoCls} />
          </Campo>
          <Campo etiqueta="Proteínas (g/kg)">
            <input inputMode="decimal" value={f.prot} onChange={set("prot")} className={campoCls} />
          </Campo>
        </div>
        {macros && (
          <div className="mt-3">
            <BarraMacros macros={macros} />
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
              {macros.map((m) => (
                <span key={m.id} className="text-suave">
                  <i className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full ${puntoMacro(m.id)}`} />
                  {m.nombre}: <b className="text-texto">{fmt0(m.g)} g</b> · {fmt1(m.gkg)} g/kg · {m.pct}%
                </span>
              ))}
            </div>
            {grasas && grasas.gkg < GRASAS_MIN_GKG && (
              <p className="mt-2 text-xs text-amber-300">Las grasas (el resto de las kcal) quedan por debajo de {fmt1(GRASAS_MIN_GKG)} g/kg.</p>
            )}
          </div>
        )}
        <p className="etiqueta mt-5 text-tenue">Minerales (mg por día)</p>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {MINERALES.map((m) => (
            <Campo key={m.id} etiqueta={m.nombre}>
              <input
                inputMode="decimal"
                value={f.minerales[m.id]}
                onChange={(e) => {
                  setF({ ...f, minerales: { ...f.minerales, [m.id]: e.target.value } });
                  setEstado(null);
                }}
                className={campoCls}
              />
            </Campo>
          ))}
        </div>
      </Tarjeta>

      <Tarjeta
        titulo="Hidratación indicada"
        extra={
          peso && (
            <Chip tono="acento">
              {fmt0(aguaIdealMl(peso, o.aguaMlKg, o.aguaExtraMl, false))} ml · con entrenamiento {fmt0(aguaIdealMl(peso, o.aguaMlKg, o.aguaExtraMl, true))} ml
            </Chip>
          )
        }
      >
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo etiqueta="Base (ml por kg)">
            <input inputMode="numeric" value={f.aguaMlKg} onChange={set("aguaMlKg")} className={campoCls} />
          </Campo>
          <Campo etiqueta="Extra día de entrenamiento (ml)">
            <input inputMode="numeric" value={f.aguaExtra} onChange={set("aguaExtra")} className={campoCls} />
          </Campo>
        </div>
        <Campo etiqueta="Indicaciones para el jugador (las ve al cargar el agua)">
          <textarea value={f.aguaInd} onChange={set("aguaInd")} rows={2} maxLength={500} className={`${campoCls} mt-1`} />
        </Campo>
        <p className="mt-2 text-xs text-tenue">Los días de entrenamiento salen de los horarios de la división.</p>
      </Tarjeta>

      <Tarjeta titulo="Seguimiento">
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo etiqueta="Masa adiposa ideal desde (g)">
            <input inputMode="numeric" value={f.adMin} onChange={set("adMin")} className={campoCls} />
          </Campo>
          <Campo etiqueta="hasta (g)">
            <input inputMode="numeric" value={f.adMax} onChange={set("adMax")} className={campoCls} />
          </Campo>
          <Campo etiqueta="Próximo control">
            <input type="date" value={f.prox} onChange={set("prox")} className={`${campoCls} [color-scheme:dark]`} />
          </Campo>
          <Campo etiqueta="Qué se hace">
            <input value={f.proxNota} onChange={set("proxNota")} maxLength={80} placeholder="Antropometría" className={campoCls} />
          </Campo>
        </div>
        <div className="mt-3">
          <Campo etiqueta="Objetivos">
            <textarea value={f.obj} onChange={set("obj")} rows={2} maxLength={500} className={campoCls} />
          </Campo>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={guardar} disabled={guardando} className="etiqueta corte-angulo bg-acento px-6 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40">
            {guardando ? "Guardando…" : "Guardar objetivos"}
          </button>
          {estado && <span className={`text-sm ${estado.tipo === "ok" ? "text-emerald-300" : "text-red-300"}`}>{estado.texto}</span>}
        </div>
      </Tarjeta>
    </>
  );
}

function Controles({
  jugador,
  controles,
  uid,
  rango,
  onCambio,
}: {
  jugador: Jugador;
  controles: ControlAntropometrico[];
  uid: string;
  rango: [number, number] | null;
  onCambio: () => Promise<void>;
}) {
  const confirmar = useConfirmar();
  const hoy = fechaLocal();
  const [fecha, setFecha] = useState(hoy);
  const [peso, setPeso] = useState("");
  const [adiposa, setAdiposa] = useState("");
  const [muscular, setMuscular] = useState("");
  const [campo, setCampo] = useState<CampoGrafico>("pesoKg");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const ord = [...ordenarControles(controles)].reverse();

  async function guardar() {
    const c = { pesoKg: leerDecimal(peso), adiposaG: leerEntero(adiposa), muscularG: leerEntero(muscular), origen: "consultorio" as const };
    if ((adiposa.trim() && c.adiposaG === null) || (muscular.trim() && c.muscularG === null)) return setError("Revisá los números.");
    const e = validarControl(c);
    if (e) return setError(e);
    if (!fecha || fecha > hoy) return setError("Elegí una fecha hasta hoy.");
    setError(null);
    setGuardando(true);
    try {
      await guardarControl({ jugadorId: jugador.id, fecha, origen: "consultorio", pesoKg: Math.round(c.pesoKg! * 10) / 10, adiposaG: c.adiposaG, muscularG: c.muscularG, divisionId: jugador.divisionActual, uid });
      setPeso("");
      setAdiposa("");
      setMuscular("");
      await onCambio();
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  const delta = (c: ControlAntropometrico, k: "pesoKg" | "adiposaG" | "muscularG", tipo: "anterior" | "inicio") => {
    const d = variaciones(controles, c, k)[tipo];
    if (d === null) return <span className="text-tenue">—</span>;
    const buenaBaja = k !== "muscularG";
    const cls = d === 0 ? "text-tenue" : d < 0 === buenaBaja ? "text-emerald-300" : "text-amber-300";
    return <span className={`text-xs font-semibold ${cls}`}>{`${d > 0 ? "+" : ""}${k === "pesoKg" ? `${fmt1(d)} kg` : `${fmt0(d)} g`}`}</span>;
  };

  return (
    <Tarjeta titulo="Controles antropométricos">
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Campo etiqueta="Fecha">
          <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} className={`${campoCls} [color-scheme:dark]`} />
        </Campo>
        <Campo etiqueta="Peso (kg)">
          <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} className={`${campoCls} w-24`} />
        </Campo>
        <Campo etiqueta="Masa adiposa (g)">
          <input inputMode="numeric" value={adiposa} onChange={(e) => setAdiposa(e.target.value)} className={`${campoCls} w-28`} />
        </Campo>
        <Campo etiqueta="Masa muscular (g)">
          <input inputMode="numeric" value={muscular} onChange={(e) => setMuscular(e.target.value)} className={`${campoCls} w-28`} />
        </Campo>
        <button onClick={guardar} disabled={guardando} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40">
          Guardar control
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      <p className="mt-2 text-xs text-tenue">Un control por día: si cargás la misma fecha, se corrige. Se guarda con la división actual del jugador ({nombreDivision(jugador.divisionActual)}).</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(NOMBRE_CAMPO) as CampoGrafico[]).map((k) => (
          <Opcion key={k} activo={campo === k} onClick={() => setCampo(k)}>
            {NOMBRE_CAMPO[k]}
          </Opcion>
        ))}
      </div>
      <GraficoEvolucion controles={controles} campo={campo} rango={campo === "adiposaG" ? rango : null} />
      <LeyendaEvolucion />

      {ord.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-tenue">
                <th className="py-1.5 pr-3 font-semibold">Fecha</th>
                <th className="pr-3 font-semibold">Origen</th>
                <th className="pr-3 font-semibold">Peso</th>
                <th className="pr-3 font-semibold">Δ anterior</th>
                <th className="pr-3 font-semibold">Δ inicio</th>
                <th className="pr-3 font-semibold">M. adiposa</th>
                <th className="pr-3 font-semibold">Δ anterior</th>
                <th className="pr-3 font-semibold">M. muscular</th>
                <th className="pr-3 font-semibold">Δ anterior</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ord.map((c) => (
                <tr key={c.id} className="border-t border-borde">
                  <td className="py-1.5 pr-3 text-texto">{fechaCorta(c.fecha)}</td>
                  <td className="pr-3">{c.origen === "consultorio" ? <Chip tono="acento">Consultorio</Chip> : <Chip tono="violeta">En casa</Chip>}</td>
                  <td className="pr-3 font-semibold text-texto">{fmt1(c.pesoKg)} kg</td>
                  <td className="pr-3">{delta(c, "pesoKg", "anterior")}</td>
                  <td className="pr-3">{delta(c, "pesoKg", "inicio")}</td>
                  <td className="pr-3 text-suave">{c.adiposaG != null ? `${fmt0(c.adiposaG)} g` : "—"}</td>
                  <td className="pr-3">{c.adiposaG != null ? delta(c, "adiposaG", "anterior") : null}</td>
                  <td className="pr-3 text-suave">{c.muscularG != null ? `${fmt0(c.muscularG)} g` : "—"}</td>
                  <td className="pr-3">{c.muscularG != null ? delta(c, "muscularG", "anterior") : null}</td>
                  <td>
                    <button
                      onClick={async () => {
                        const ok = await confirmar({
                          titulo: "Borrar control",
                          mensaje: <p>Se borra el control del {fechaCorta(c.fecha)} ({c.origen === "casa" ? "en casa" : "consultorio"}).</p>,
                          confirmar: "Borrar",
                          peligro: true,
                        });
                        if (ok) {
                          await borrarControl(jugador.id, c.id);
                          await onCambio();
                        }
                      }}
                      className="text-xs text-tenue hover:text-red-300 hover:underline"
                    >
                      Borrar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Tarjeta>
  );
}
