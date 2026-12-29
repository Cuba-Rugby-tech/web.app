"use client";

import { useState } from "react";

import type { DatosLesion } from "@/components/lesiones/datos";
import { fechaCorta } from "@/components/lesiones/ItemLesion";
import { ESTADOS_DISPONIBILIDAD, ETAPAS, MAX_CONDICION, type Etapa } from "@/lib/disponibilidad";
import { fechaLocal } from "@/lib/presentismo";
import {
  CONTEXTOS,
  diasDeBaja,
  GRAVEDADES,
  gravedad,
  LADOS,
  MAX_DIAS_ESTIMADOS,
  SEMANAS_ESTIMADAS,
  superoEstimado,
  TIPOS,
  validarLesion,
  vueltaEstimada,
  ZONAS_CUERPO,
  type Contexto,
  type EstadoLesion,
  type Lado,
  type Lesion,
  type TipoLesion,
} from "@/lib/lesiones";

export function Opcion({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`rounded-full border px-3 py-1.5 text-sm ${activo ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
    >
      {children}
    </button>
  );
}

function Campo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <p className="text-sm font-semibold text-texto">{titulo}</p>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

const inputFecha = "rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto [color-scheme:dark]";

// Formulario de una lesión.
//  - modo "jugador": avisa (fecha, contexto, zona, lado, comentario).
//  - modo "staff": además tipo, estado, alta y notas médicas (el jugador no las ve).
export function FormLesion({
  modo,
  lesion,
  notasIniciales = "",
  sinNotas = false,
  zonaInicial,
  contextoInicial,
  onGuardar,
  onCancelar,
  onBorrar,
  textoBorrar = "Borrar",
}: {
  modo: "jugador" | "staff";
  lesion?: Lesion;
  notasIniciales?: string;
  sinNotas?: boolean; // solo médico / kine y admin ven las notas médicas
  zonaInicial?: string;
  contextoInicial?: Contexto;
  onGuardar: (datos: DatosLesion, notas: string) => Promise<void>;
  onCancelar: () => void;
  onBorrar?: () => Promise<void>;
  textoBorrar?: string;
}) {
  const hoy = fechaLocal();
  const staff = modo === "staff";
  const [fecha, setFecha] = useState(lesion?.fecha ?? hoy);
  const [contexto, setContexto] = useState<Contexto | null>(lesion?.contexto ?? contextoInicial ?? null);
  const [zona, setZona] = useState(lesion?.zona ?? zonaInicial ?? "");
  const [lado, setLado] = useState<Lado | null>(lesion?.lado ?? null);
  const [tipo, setTipo] = useState<TipoLesion | null>(lesion?.tipo ?? null);
  // Al revisar un aviso, queda activa por defecto
  const [estado, setEstado] = useState<EstadoLesion>(staff ? (lesion?.estado === "alta" ? "alta" : "activa") : "avisada");
  const [fechaAlta, setFechaAlta] = useState(lesion?.fechaAlta ?? "");
  const [etapa, setEtapa] = useState<Etapa>(lesion?.etapa ?? "baja");
  const [condicion, setCondicion] = useState(lesion?.condicion ?? "");
  const [estimado, setEstimado] = useState(lesion?.diasEstimados ? String(lesion.diasEstimados) : "");
  const diasEstimados = estimado.trim() ? Number(estimado) : null;
  const [comentario, setComentario] = useState(lesion?.comentario ?? "");
  const [notas, setNotas] = useState(notasIniciales);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dias = estado === "avisada" ? null : diasDeBaja(fecha, estado === "alta" ? fechaAlta || null : null, hoy);

  async function guardar() {
    const datos: DatosLesion = {
      fecha,
      contexto: contexto as Contexto,
      zona,
      lado,
      tipo: staff ? tipo : null,
      estado,
      fechaAlta: estado === "alta" ? fechaAlta : null,
      diasEstimados: staff ? diasEstimados : null,
      etapa: staff && estado === "activa" ? etapa : null,
      condicion: staff && estado === "activa" && etapa === "apto" ? condicion.trim() || null : null,
      comentario: comentario.trim() || null,
    };
    const e = validarLesion(datos, hoy);
    if (e) return setError(e.error);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(datos, notas);
    } catch (err) {
      setError(`No se pudo guardar: ${(err as Error).message}`);
      setGuardando(false);
    }
  }

  async function borrar() {
    if (!onBorrar) return;
    setGuardando(true);
    try {
      await onBorrar();
    } catch (err) {
      setError(`No se pudo borrar: ${(err as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <div className="mt-4">
        <label className="text-sm font-semibold text-texto" htmlFor="fecha-lesion">
          ¿Cuándo fue?
        </label>
        <div className="mt-2">
          <input id="fecha-lesion" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputFecha} />
        </div>
      </div>

      <Campo titulo="¿Dónde fue?">
        {CONTEXTOS.map((c) => (
          <Opcion key={c.valor} activo={contexto === c.valor} onClick={() => setContexto(c.valor)}>
            {c.texto}
          </Opcion>
        ))}
      </Campo>

      <Campo titulo="Zona del cuerpo">
        {ZONAS_CUERPO.map((z) => (
          <Opcion key={z} activo={zona === z} onClick={() => setZona(z)}>
            {z}
          </Opcion>
        ))}
      </Campo>

      <Campo titulo="Lado (opcional)">
        {LADOS.map((l) => (
          <Opcion key={l.valor} activo={lado === l.valor} onClick={() => setLado(lado === l.valor ? null : l.valor)}>
            {l.texto}
          </Opcion>
        ))}
      </Campo>

      {staff && (
        <>
          <Campo titulo="Tipo">
            {TIPOS.map((t) => (
              <Opcion key={t.valor} activo={tipo === t.valor} onClick={() => setTipo(tipo === t.valor ? null : t.valor)}>
                {t.texto}
              </Opcion>
            ))}
          </Campo>

          <Campo titulo="Estado">
            <Opcion activo={estado === "activa"} onClick={() => setEstado("activa")}>
              Activa
            </Opcion>
            <Opcion activo={estado === "alta"} onClick={() => setEstado("alta")}>
              De alta
            </Opcion>
          </Campo>
          {estado === "activa" && (
            <Campo titulo="Etapa (disponibilidad)">
              {ETAPAS.map((e) => (
                <Opcion key={e.valor} activo={etapa === e.valor} onClick={() => setEtapa(e.valor)}>
                  {ESTADOS_DISPONIBILIDAD[e.valor === "baja" ? "lesionado" : e.valor === "apto" ? "tocado" : "recuperacion"].emoji} {e.texto} ·{" "}
                  {e.ayuda.toLowerCase()}
                </Opcion>
              ))}
            </Campo>
          )}
          {estado === "activa" && etapa === "apto" && (
            <div className="mt-3">
              <label className="text-sm text-suave" htmlFor="condicion-lesion">
                ¿Con qué condición juega? <span className="text-tenue">(opcional, lo ve el jugador)</span>
              </label>
              <input
                id="condicion-lesion"
                value={condicion}
                onChange={(e) => setCondicion(e.target.value)}
                maxLength={MAX_CONDICION}
                placeholder="Ej.: con vendaje funcional en tobillo"
                className="mt-1 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
              />
              <p className="mt-1 text-xs text-tenue">Queda marcado 🟠 tocado (no 100%): se puede convocar. La lesión sigue abierta hasta el alta.</p>
            </div>
          )}
          {estado === "alta" && (
            <div className="mt-3">
              <label className="text-sm text-suave" htmlFor="fecha-alta">
                Fecha de alta
              </label>
              <div className="mt-1">
                <input id="fecha-alta" type="date" min={fecha} max={hoy} value={fechaAlta} onChange={(e) => setFechaAlta(e.target.value)} className={inputFecha} />
              </div>
            </div>
          )}
          <div className="mt-5">
            <label className="text-sm font-semibold text-texto" htmlFor="dias-estimados">
              Tiempo estimado de baja <span className="font-normal text-tenue">(opcional)</span>
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {SEMANAS_ESTIMADAS.map((s) => (
                <Opcion key={s} activo={diasEstimados === s * 7} onClick={() => setEstimado(diasEstimados === s * 7 ? "" : String(s * 7))}>
                  {s} {s === 1 ? "semana" : "semanas"}
                </Opcion>
              ))}
              <span className="flex items-center gap-1.5 text-sm text-suave">
                <input
                  id="dias-estimados"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_DIAS_ESTIMADOS}
                  value={estimado}
                  onChange={(e) => setEstimado(e.target.value)}
                  className="w-20 rounded-xl border border-borde bg-superficie px-3 py-1.5 text-sm text-texto"
                />
                días
              </span>
            </div>
            {diasEstimados && Number.isInteger(diasEstimados) && diasEstimados > 0 && (
              <p className="mt-2 text-sm text-suave">
                Vuelve aprox. el <b className="text-texto">{fechaCorta(vueltaEstimada({ fecha, diasEstimados }) ?? "")}</b>
                {estado === "activa" && superoEstimado({ estado, fecha, diasEstimados }, hoy) && (
                  <span className="text-amber-300"> · ya superó lo estimado</span>
                )}
              </p>
            )}
          </div>
          {dias !== null && (estado === "activa" || fechaAlta) && (
            <p className="mt-3 text-sm text-suave">
              {estado === "activa" ? "Lleva" : "Estuvo"} <b className="text-texto">{dias} días</b> de baja ·{" "}
              {GRAVEDADES[gravedad(estado === "activa" && diasEstimados ? Math.max(dias, diasEstimados) : dias)]}
              {estado === "activa" && diasEstimados ? " (según lo estimado)" : ""}
            </p>
          )}
        </>
      )}

      <div className="mt-5">
        <label className="text-sm font-semibold text-texto" htmlFor="comentario-lesion">
          {staff ? "Comentario (lo ve el jugador)" : "Contanos qué pasó (opcional)"}
        </label>
        <textarea
          id="comentario-lesion"
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          maxLength={500}
          rows={2}
          className="mt-2 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
        />
      </div>

      {staff && !sinNotas && (
        <div className="mt-4">
          <label className="text-sm font-semibold text-texto" htmlFor="notas-lesion">
            Notas médicas <span className="font-normal text-tenue">(no las ve el jugador)</span>
          </label>
          <textarea
            id="notas-lesion"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            maxLength={2000}
            rows={3}
            className="mt-2 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
          />
        </div>
      )}

      {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          onClick={guardar}
          disabled={guardando}
          className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          {guardando ? "Guardando…" : modo === "jugador" ? "Avisar" : lesion?.estado === "avisada" ? "Guardar revisión" : "Guardar"}
        </button>
        <button onClick={onCancelar} disabled={guardando} className="rounded-xl border border-borde px-4 py-2 text-sm text-suave hover:bg-superficie-alta">
          Cancelar
        </button>
        {onBorrar && (
          <button
            onClick={borrar}
            disabled={guardando}
            className="ml-auto rounded-xl border border-red-400/50 px-4 py-2 text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-50"
          >
            {textoBorrar}
          </button>
        )}
      </div>
    </div>
  );
}
