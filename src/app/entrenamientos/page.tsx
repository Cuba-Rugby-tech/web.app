"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useDivisiones } from "@/components/divisiones/useDivisiones";
import { borrarPlan, guardarPlan, leerEjerciciosCampo, leerPlan, leerResumenMes } from "@/components/entrenamientos/datos";
import { KpisDivision } from "@/components/entrenamientos/PanelEntrenamientos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { deFecha } from "@/lib/calendario";
import {
  CATEGORIAS_ENTRENAMIENTO,
  cargaPlanes,
  kpisEntrenamiento,
  MAX_BLOQUES,
  MAX_NOTA,
  nombreCategoria,
  planAnterior,
  resumenPlan,
  sesionesDelMes,
  totalMinutos,
  validarPlan,
  veEntrenamientos,
  type BloquePlan,
  type CategoriaEntrenamiento,
  type EjercicioCampo,
  type ResumenPlan,
} from "@/lib/entrenamientos";
import { DIVISIONES, nombreDivision } from "@/lib/estructura";
import { fechaLocal } from "@/lib/presentismo";
import { porDivision } from "@/lib/types";

// Planes de entrenamiento por sesión (módulo Entrenamientos). Las sesiones salen de los horarios de la división
// (sin días libres). Cargan el AT de la división, Capitanía y admin; consultan el staff y el manager.

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
// "Mar 1/12"
const textoFecha = (f: string) => {
  const d = deFecha(f);
  return `${DIAS_CORTOS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

interface Sesion {
  id: string;
  fecha: string;
  hora: string;
  lugar: string;
}

export default function PlanesPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const ve = veEntrenamientos(perfil);
  const misDivisiones = useMemo(
    () => (porDivision(perfil?.rol) ? DIVISIONES.filter((d) => perfil?.divisiones?.includes(d.id)) : DIVISIONES),
    [perfil],
  );
  const { divisiones } = useDivisiones(ve);
  const hoy = fechaLocal();
  const [division, setDivision] = useState("");
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [resumen, setResumen] = useState<Record<string, ResumenPlan> | null>(null);
  const [biblioteca, setBiblioteca] = useState<EjercicioCampo[]>([]);
  const [abierta, setAbierta] = useState<Sesion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const div = division || misDivisiones[0]?.id || "";
  const carga = cargaPlanes(perfil, div);

  // ?division=X&sesion=ID (desde el Calendario)
  const pedido = useRef<{ division: string; sesion: string } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const d = p.get("division");
    const s = p.get("sesion");
    if (d) setDivision(d);
    if (d && s) {
      pedido.current = { division: d, sesion: s };
      setMes(s.slice(d.length + 1, d.length + 8));
    }
  }, []);

  const cargar = useCallback(async () => {
    if (!div) return;
    setResumen(null);
    try {
      setResumen(await leerResumenMes(div, mes));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div, mes]);

  useEffect(() => {
    if (ve) cargar();
  }, [ve, cargar]);

  useEffect(() => {
    if (ve) leerEjerciciosCampo().then(setBiblioteca, () => setBiblioteca([]));
  }, [ve]);

  const docDiv = divisiones?.[div];
  const sesiones = useMemo(
    () => (docDiv ? sesionesDelMes(div, docDiv.horarios ?? [], docDiv.diasLibres, mes, undefined, docDiv.temporadas) : []),
    [div, docDiv, mes],
  );
  const kpis = useMemo(
    () =>
      resumen
        ? kpisEntrenamiento(
            resumen,
            sesiones.filter((s) => s.fecha <= hoy).map((s) => s.id),
          )
        : null,
    [resumen, sesiones, hoy],
  );
  const nombres = useMemo(() => Object.fromEntries(biblioteca.map((e) => [e.id, e.nombre])), [biblioteca]);

  // Abrir la sesión pedida por URL cuando ya están las sesiones del mes
  useEffect(() => {
    const p = pedido.current;
    if (!p || p.division !== div) return;
    const s = sesiones.find((x) => x.id === p.sesion);
    if (s) {
      setAbierta(s);
      pedido.current = null;
    }
  }, [sesiones, div]);

  const mover = (n: number) => {
    const [a, m] = mes.split("-").map(Number);
    const d = new Date(a, m - 1 + n, 1);
    setMes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const [anio, nMes] = mes.split("-").map(Number);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Planes</h1>
            <p className="etiqueta mt-1 text-acento">Entrenamientos{div ? ` · ${nombreDivision(div)}` : ""}</p>
          </div>
          <Link href="/entrenamientos/ejercicios/" className="text-sm text-acento hover:underline">
            Biblioteca de ejercicios →
          </Link>
        </div>

        {perfil && !ve ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el asistente táctico, el staff, Capitanía y admins.
          </p>
        ) : perfil && !div ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Todavía no tenés divisiones asignadas.</p>
        ) : error ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">{error}</p>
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

            <div className="mt-4 flex items-center gap-2">
              <button onClick={() => mover(-1)} aria-label="Mes anterior" className="rounded-lg border border-borde px-3 py-1.5 text-suave hover:bg-superficie-alta">
                ‹
              </button>
              <p className="min-w-40 text-center font-semibold text-texto">
                {MESES[nMes - 1]} {anio}
              </p>
              <button onClick={() => mover(1)} aria-label="Mes siguiente" className="rounded-lg border border-borde px-3 py-1.5 text-suave hover:bg-superficie-alta">
                ›
              </button>
            </div>

            {!resumen || !divisiones || !kpis ? (
              <p className="mt-6 text-tenue">Cargando…</p>
            ) : (
              <>
                <div className="mt-4">
                  <KpisDivision k={kpis} nombres={nombres} />
                </div>

                <h2 className="etiqueta mt-8 text-tenue">Entrenamientos del mes</h2>
                {sesiones.length === 0 ? (
                  <p className="mt-2 text-sm text-suave">
                    No hay entrenamientos este mes. Los horarios se cargan en Administración → Divisiones.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-borde rounded-2xl border border-borde bg-superficie">
                    {sesiones.map((s) => {
                      const r = resumen[s.id];
                      return (
                        <li key={s.id}>
                          <button
                            onClick={() => (r || carga ? setAbierta(s) : undefined)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-superficie-alta"
                          >
                            <span className={s.fecha === hoy ? "font-semibold text-acento" : "text-texto"}>
                              {textoFecha(s.fecha)} · {s.hora} · {s.lugar}
                            </span>
                            {r ? (
                              <span className="shrink-0 text-xs text-green-300">📋 {totalMinutos(r)}′</span>
                            ) : (
                              <span className={`shrink-0 text-xs ${s.fecha < hoy ? "text-amber-300" : "text-tenue"}`}>
                                {carga ? "Planificar →" : "Sin plan"}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </main>

      {abierta && (
        <EditorPlan
          key={abierta.id}
          divisionId={div}
          sesion={abierta}
          biblioteca={biblioteca}
          carga={carga}
          anteriores={Object.keys(resumen ?? {})}
          mes={mes}
          uid={uid}
          onCerrar={() => setAbierta(null)}
          onGuardado={() => {
            setAbierta(null);
            cargar();
          }}
        />
      )}
    </div>
  );
}

const bloqueNuevo = (): BloquePlan => ({ ejercicioId: null, nombre: "", categoria: "fisica", minutos: 10, nota: "" });

function EditorPlan({
  divisionId,
  sesion,
  biblioteca,
  carga,
  anteriores,
  mes,
  uid,
  onCerrar,
  onGuardado,
}: {
  divisionId: string;
  sesion: Sesion;
  biblioteca: EjercicioCampo[];
  carga: boolean;
  anteriores: string[]; // ids con plan en el mes que se está viendo
  mes: string;
  uid: string;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [bloques, setBloques] = useState<BloquePlan[] | null>(null);
  const [existe, setExiste] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const confirmar = useConfirmar();

  useEffect(() => {
    leerPlan(sesion.id)
      .then((p) => {
        setExiste(!!p);
        setBloques(p ? p.bloques : [bloqueNuevo()]);
      })
      .catch((e) => setError((e as Error).message));
  }, [sesion.id]);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  const cambiar = (i: number, c: Partial<BloquePlan>) => setBloques((bs) => bs && bs.map((b, j) => (j === i ? { ...b, ...c } : b)));
  const mover = (i: number, d: -1 | 1) =>
    setBloques((bs) => {
      if (!bs) return bs;
      const n = [...bs];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  function elegir(i: number, valor: string) {
    if (!valor) return cambiar(i, { ejercicioId: null, nombre: "" });
    const e = biblioteca.find((x) => x.id === valor);
    if (e) cambiar(i, { ejercicioId: e.id, nombre: e.nombre, categoria: e.categoria, minutos: e.minutos ?? 10 });
  }

  // Copia el plan más reciente anterior a esta sesión (de este mes o, si no hay, del anterior)
  async function copiarAnterior() {
    setAviso(null);
    try {
      let id = planAnterior(anteriores, sesion.id);
      if (!id) {
        const [a, m] = mes.split("-").map(Number);
        const d = new Date(a, m - 2, 1);
        const previo = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        id = planAnterior(Object.keys(await leerResumenMes(divisionId, previo)), sesion.id);
      }
      const p = id ? await leerPlan(id) : null;
      if (!p) return setAviso("No hay un plan anterior para copiar.");
      setBloques(p.bloques.map((b) => ({ ...b })));
      setAviso(`Copiado del ${textoFecha(p.fecha)} · ${p.hora}. Revisalo y guardá.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function guardar() {
    if (!bloques) return;
    const e = validarPlan(bloques);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await guardarPlan(divisionId, sesion.fecha, sesion.hora, bloques, uid);
      onGuardado();
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  async function borrar() {
    const ok = await confirmar({
      titulo: "Borrar plan",
      mensaje: `Se borra el plan del ${textoFecha(sesion.fecha)} · ${sesion.hora}.`,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    try {
      await borrarPlan(divisionId, sesion.fecha, sesion.hora);
      onGuardado();
    } catch (x) {
      setError(`No se pudo borrar: ${(x as Error).message}`);
    }
  }

  const resumen = bloques ? resumenPlan(bloques.filter((b) => b.minutos > 0)) : null;
  const campo = "rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto";

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <aside className="relative h-full w-full max-w-2xl overflow-y-auto bg-panel p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="titulo text-2xl text-texto">Plan de entrenamiento</h2>
            <p className="mt-1 text-sm text-acento">
              {nombreDivision(divisionId)} · {textoFecha(sesion.fecha)} · {sesion.hora} · {sesion.lugar}
            </p>
          </div>
          <button onClick={onCerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
            ×
          </button>
        </div>

        {!bloques ? (
          <p className="mt-6 text-tenue">{error ?? "Cargando…"}</p>
        ) : !carga ? (
          // Solo lectura (staff y manager)
          <ol className="mt-4 space-y-2">
            {bloques.map((b, i) => {
              const e = biblioteca.find((x) => x.id === b.ejercicioId);
              return (
                <li key={i} className="rounded-xl border border-borde bg-superficie p-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold text-texto">
                      {i + 1}. {b.nombre}
                    </span>
                    <span className="shrink-0 text-suave">{b.minutos}′</span>
                  </div>
                  <p className="text-xs text-tenue">{nombreCategoria(b.categoria)}</p>
                  {b.nota && <p className="mt-1 text-suave">{b.nota}</p>}
                  {e?.video && (
                    <a href={e.video} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-acento hover:underline">
                      ▶ Ver video
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <>
            {!existe && (
              <button onClick={copiarAnterior} className="mt-4 text-sm text-acento hover:underline">
                ⧉ Copiar plan anterior
              </button>
            )}
            {aviso && <p className="mt-2 rounded-xl bg-acento/10 p-2 text-sm text-suave">{aviso}</p>}

            <ol className="mt-4 space-y-3">
              {bloques.map((b, i) => (
                <li key={i} className="rounded-xl border border-borde bg-superficie p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-tenue">{i + 1}.</span>
                    <select
                      value={b.ejercicioId ?? ""}
                      onChange={(e) => elegir(i, e.target.value)}
                      aria-label={`Ejercicio del bloque ${i + 1}`}
                      className={`min-w-0 flex-1 ${campo} [color-scheme:dark]`}
                    >
                      <option value="">Texto libre</option>
                      {CATEGORIAS_ENTRENAMIENTO.map((c) => {
                        const es = biblioteca.filter((e) => e.categoria === c.id);
                        return es.length ? (
                          <optgroup key={c.id} label={c.texto}>
                            {es.map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.nombre}
                              </option>
                            ))}
                          </optgroup>
                        ) : null;
                      })}
                    </select>
                    <button onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir" className="px-1 text-tenue disabled:opacity-30">
                      ↑
                    </button>
                    <button
                      onClick={() => mover(i, 1)}
                      disabled={i === bloques.length - 1}
                      aria-label="Bajar"
                      className="px-1 text-tenue disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => setBloques(bloques.filter((_, j) => j !== i))}
                      aria-label="Quitar bloque"
                      className="px-1 text-red-300"
                    >
                      ×
                    </button>
                  </div>
                  {!b.ejercicioId && (
                    <input
                      value={b.nombre}
                      onChange={(e) => cambiar(i, { nombre: e.target.value })}
                      placeholder="Qué se hace (ej.: charla, movilidad)"
                      aria-label={`Descripción del bloque ${i + 1}`}
                      maxLength={60}
                      className={`mt-2 w-full ${campo}`}
                    />
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <select
                      value={b.categoria}
                      onChange={(e) => cambiar(i, { categoria: e.target.value as CategoriaEntrenamiento })}
                      aria-label={`Categoría del bloque ${i + 1}`}
                      disabled={!!b.ejercicioId}
                      className={`${campo} [color-scheme:dark] disabled:opacity-60`}
                    >
                      {CATEGORIAS_ENTRENAMIENTO.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.texto}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1 text-sm text-suave">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={120}
                        value={b.minutos || ""}
                        onChange={(e) => cambiar(i, { minutos: Number(e.target.value) })}
                        aria-label={`Minutos del bloque ${i + 1}`}
                        className={`w-16 ${campo}`}
                      />
                      min
                    </label>
                  </div>
                  <input
                    value={b.nota}
                    onChange={(e) => cambiar(i, { nota: e.target.value })}
                    placeholder="Nota (opcional): variante, foco, grupos…"
                    aria-label={`Nota del bloque ${i + 1}`}
                    maxLength={MAX_NOTA}
                    className={`mt-2 w-full ${campo}`}
                  />
                </li>
              ))}
            </ol>
            {bloques.length < MAX_BLOQUES && (
              <button onClick={() => setBloques([...bloques, bloqueNuevo()])} className="mt-3 text-sm text-acento hover:underline">
                + Agregar bloque
              </button>
            )}
          </>
        )}

        {resumen && bloques && bloques.length > 0 && (
          <p className="mt-4 text-sm text-suave">
            <b className="text-texto">Total: {totalMinutos(resumen)}′</b>
            {" · "}
            {Object.entries(resumen.minutos)
              .map(([c, n]) => `${nombreCategoria(c)} ${n}′`)
              .join(" · ")}
          </p>
        )}

        {error && bloques && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

        {carga && bloques && (
          <div className="mt-6 flex items-center gap-3 pb-8">
            <button
              onClick={guardar}
              disabled={guardando}
              className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
            >
              {guardando ? "Guardando…" : "Guardar plan"}
            </button>
            <button onClick={onCerrar} className="text-sm text-suave hover:underline">
              Cancelar
            </button>
            {existe && (
              <button onClick={borrar} className="ml-auto text-sm text-red-300 hover:underline">
                Borrar plan
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
