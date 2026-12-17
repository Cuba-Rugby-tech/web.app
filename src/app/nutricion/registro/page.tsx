"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import {
  borrarControl,
  guardarControl,
  guardarHidratacion,
  leerControles,
  leerHidratacion,
  leerHorarios,
  leerJugador,
  leerObjetivos,
  type DiaAgua,
} from "@/components/nutricion/datos";
import { Chip, Tarjeta } from "@/components/nutricion/ResumenNutricion";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { entrenamientosDelDia, type Horario } from "@/lib/horarios";
import {
  aguaIdealMl,
  CANTIDADES_ML,
  COLORES_ORINA,
  DIAS_CARGA_AGUA,
  estadoOrina,
  fechaCorta,
  idControl,
  leerDecimal,
  leerEntero,
  MAX_REGISTROS_DIA,
  MOMENTOS_BEBIDA,
  sumarDias,
  TIPOS_BEBIDA,
  totalAgua,
  ultimoCon,
  validarControl,
  type ControlAntropometrico,
  type ObjetivosNutricion,
  type RegistroAgua,
} from "@/lib/nutricion";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador } from "@/lib/types";

// Registro del jugador (ampliación autorizada 12/2026): agua del día (qué tomó y cuándo), color de la orina y
// peso en casa. Lo ve su nutricionista y su staff en el Resumen. Regla de oro: no se envía nada.

const fmt0 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
const fmt1 = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

interface Datos {
  jugador: Jugador;
  objetivos: ObjetivosNutricion;
  controles: ControlAntropometrico[];
  horarios: Horario[];
}

export default function RegistroNutricionPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const cargando = sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando");
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!jugadorId) return;
    try {
      const jugador = await leerJugador(jugadorId);
      if (!jugador) throw new Error("No encontramos tu ficha.");
      const [o, controles, horarios] = await Promise.all([leerObjetivos(jugadorId), leerControles(jugadorId), leerHorarios(jugador.divisionActual)]);
      setDatos({ jugador, objetivos: o.objetivos, controles, horarios });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [jugadorId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Agua y peso</h1>
        <p className="etiqueta mt-1 text-acento">
          <Link href="/nutricion/" className="hover:underline">
            ← Mi resumen de nutrición
          </Link>
        </p>
        {cargando ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !jugadorId ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es para los jugadores.</p>
        ) : error ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
        ) : !datos ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            <Agua datos={datos} />
            <Peso datos={datos} uid={uid} onCambio={cargar} />
          </div>
        )}
      </main>
    </div>
  );
}

function Agua({ datos }: { datos: Datos }) {
  const { jugador, objetivos: o, controles, horarios } = datos;
  const hoy = fechaLocal();
  const fechas = Array.from({ length: DIAS_CARGA_AGUA }, (_, i) => sumarDias(hoy, -i));
  const [fecha, setFecha] = useState(hoy);
  const [dia, setDia] = useState<DiaAgua | null>(null);
  const [tipo, setTipo] = useState<RegistroAgua["tipo"]>("Agua");
  const [momento, setMomento] = useState<RegistroAgua["momento"]>("Durante el día");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    setDia(null);
    leerHidratacion(jugador.id, [fecha])
      .then(([d]) => vivo && setDia(d))
      .catch((e) => vivo && setError((e as Error).message));
    return () => {
      vivo = false;
    };
  }, [jugador.id, fecha]);

  const peso = ultimoCon(controles, "pesoKg")?.pesoKg ?? null;
  const entrena = entrenamientosDelDia(horarios, new Date(`${fecha}T12:00:00`)).length > 0;
  const ideal = peso ? aguaIdealMl(peso, o.aguaMlKg, o.aguaExtraMl, entrena) : null;

  async function guardar(registros: RegistroAgua[], orina: number | null) {
    setError(null);
    setGuardando(true);
    try {
      await guardarHidratacion({ jugadorId: jugador.id, divisionId: jugador.divisionActual, fecha, registros, orina });
      setDia({ fecha, registros, totalMl: totalAgua(registros), orina });
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  const horaAhora = () => new Date().toTimeString().slice(0, 5);
  const total = dia?.totalMl ?? 0;
  const pct = ideal ? Math.round((total / ideal) * 100) : null;
  const est = estadoOrina(dia?.orina ?? null);

  return (
    <Tarjeta titulo="Hidratación">
      <div className="mt-3 flex flex-wrap gap-2">
        {fechas.map((f, i) => (
          <Opcion key={f} activo={fecha === f} onClick={() => setFecha(f)}>
            {i === 0 ? "Hoy" : i === 1 ? "Ayer" : fechaCorta(f).slice(0, -3)}
          </Opcion>
        ))}
      </div>
      {!dia ? (
        <p className="mt-4 text-tenue">Cargando…</p>
      ) : (
        <>
          <div className="mt-4 rounded-2xl border border-borde bg-panel p-4 text-center">
            <p className="titulo text-4xl text-texto tabular-nums">{fmt0(total)} ml</p>
            <p className="text-sm text-tenue">
              {ideal ? `de ${fmt0(ideal)} ml · ${pct}%${entrena ? " · día de entrenamiento" : ""}` : "Tu nutricionista todavía no cargó tu peso"}
            </p>
            {ideal && (
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-superficie-alta">
                <div className="h-full bg-acento" style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
              </div>
            )}
          </div>

          <p className="etiqueta mt-4 text-tenue">¿Qué tomaste?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {TIPOS_BEBIDA.map((t) => (
              <Opcion key={t} activo={tipo === t} onClick={() => setTipo(t)}>
                {t}
              </Opcion>
            ))}
          </div>
          <p className="etiqueta mt-4 text-tenue">¿Cuándo?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MOMENTOS_BEBIDA.map((m) => (
              <Opcion key={m} activo={momento === m} onClick={() => setMomento(m)}>
                {m}
              </Opcion>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {CANTIDADES_ML.map((c) => (
              <button
                key={c.ml}
                disabled={guardando || dia.registros.length >= MAX_REGISTROS_DIA}
                onClick={() => guardar([...dia.registros, { hora: fecha === hoy ? horaAhora() : "—", ml: c.ml, tipo, momento }], dia.orina)}
                className="rounded-xl bg-acento px-2 py-3 font-bold text-fondo hover:bg-acento/90 disabled:opacity-40"
              >
                +{c.ml} ml
                <span className="block text-xs font-medium">{c.nombre}</span>
              </button>
            ))}
          </div>

          <p className="etiqueta mt-5 text-tenue">Color de la orina</p>
          <div className="mt-2 grid grid-cols-8 gap-1">
            {COLORES_ORINA.map((c, i) => (
              <button
                key={c}
                aria-label={`Color ${i + 1} de 8`}
                aria-pressed={dia.orina === i + 1}
                disabled={guardando}
                onClick={() => guardar(dia.registros, dia.orina === i + 1 ? null : i + 1)}
                className={`h-9 rounded-lg ${dia.orina === i + 1 ? "ring-2 ring-acento ring-offset-2 ring-offset-fondo" : "border border-borde"}`}
                style={{ background: c }}
              />
            ))}
          </div>
          {est && (
            <p className="mt-2">
              <Chip tono={est.nivel === "bien" ? "ok" : est.nivel === "justa" ? "alerta" : "mal"}>{est.texto}</Chip>
            </p>
          )}

          {o.aguaIndicaciones && (
            <div className="mt-4 rounded-xl border border-borde p-3">
              <p className="etiqueta text-tenue">Indicaciones de tu nutricionista</p>
              <p className="mt-1 text-sm text-suave">{o.aguaIndicaciones}</p>
            </div>
          )}

          {dia.registros.length > 0 && (
            <ul className="mt-4">
              {[...dia.registros].map((r, i) => ({ r, i })).reverse().map(({ r, i }) => (
                <li key={i} className="flex items-center justify-between gap-2 border-t border-borde py-2 text-sm">
                  <span>
                    <b className="text-texto tabular-nums">{r.ml} ml</b> <span className="text-suave">· {r.tipo}</span>
                    <span className="block text-xs text-tenue">
                      {r.momento}
                      {r.hora !== "—" ? ` · ${r.hora}` : ""}
                    </span>
                  </span>
                  <button
                    disabled={guardando}
                    onClick={() => guardar(dia.registros.filter((_, k) => k !== i), dia.orina)}
                    className="text-xs text-tenue hover:text-red-300 hover:underline"
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </Tarjeta>
  );
}

function Peso({ datos, uid, onCambio }: { datos: Datos; uid: string; onCambio: () => Promise<void> }) {
  const confirmar = useConfirmar();
  const hoy = fechaLocal();
  const { jugador, controles } = datos;
  const [peso, setPeso] = useState("");
  const [estatura, setEstatura] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const ult = ultimoCon(controles, "pesoKg");
  const ultEstatura = ultimoCon(controles, "estaturaM");
  const mios = controles.filter((c) => c.origen === "casa").sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);

  async function guardar() {
    const p = leerDecimal(peso);
    const cm = leerEntero(estatura);
    if (estatura.trim() && cm === null) return setError("Estatura: en centímetros, por ejemplo 182.");
    const estaturaM = cm === null ? null : cm / 100;
    const e = validarControl({ pesoKg: p, adiposaG: null, muscularG: null, estaturaM, origen: "casa" });
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await guardarControl({ jugadorId: jugador.id, fecha: hoy, origen: "casa", pesoKg: Math.round(p! * 10) / 10, adiposaG: null, muscularG: null, estaturaM, divisionId: jugador.divisionActual, uid });
      setPeso("");
      setEstatura("");
      await onCambio();
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Tarjeta
      titulo="Mi peso y altura"
      extra={
        ult && (
          <span className="text-xs text-tenue">
            Último: {fmt1(ult.pesoKg)} kg · {fechaCorta(ult.fecha)}
            {ultEstatura && ` · ${Math.round(ultEstatura.estaturaM! * 100)} cm`}
          </span>
        )
      }
    >
      <p className="mt-2 text-sm text-suave">Pesate en casa y cargalo (la estatura, si la mediste). Se suma a tu curva, separado de los controles del consultorio.</p>
      <div className="mt-3 flex items-center gap-2">
        <input
          inputMode="decimal"
          value={peso}
          onChange={(e) => setPeso(e.target.value)}
          placeholder="kg"
          aria-label="Peso de hoy"
          className="w-full rounded-xl border border-borde bg-panel px-3 py-2 text-texto tabular-nums"
        />
        <input
          inputMode="numeric"
          value={estatura}
          onChange={(e) => setEstatura(e.target.value)}
          placeholder="cm"
          aria-label="Estatura en centímetros"
          className="w-full rounded-xl border border-borde bg-panel px-3 py-2 text-texto tabular-nums"
        />
        <button onClick={guardar} disabled={guardando || !peso.trim()} className="etiqueta corte-angulo shrink-0 bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40">
          Guardar
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {mios.length > 0 && (
        <ul className="mt-3">
          {mios.map((c) => (
            <li key={c.id} className="flex items-center justify-between border-t border-borde py-2 text-sm">
              <span className="text-suave">
                {fechaCorta(c.fecha)} · <b className="text-texto">{fmt1(c.pesoKg)} kg</b>
                {c.estaturaM != null && ` · ${Math.round(c.estaturaM * 100)} cm`}
              </span>
              {c.id === idControl("casa", hoy) && (
                <button
                  onClick={async () => {
                    if (!(await confirmar({ titulo: "Borrar peso", mensaje: <p>Se borra el peso que cargaste hoy.</p>, confirmar: "Borrar", peligro: true }))) return;
                    await borrarControl(jugador.id, c.id);
                    await onCambio();
                  }}
                  className="text-xs text-tenue hover:text-red-300 hover:underline"
                >
                  Borrar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}
