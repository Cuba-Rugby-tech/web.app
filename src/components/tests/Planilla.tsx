"use client";

import { useState } from "react";

import { coincideJugador } from "@/lib/plantel";
import { fechaLocal } from "@/lib/presentismo";
import { enGrupoPuesto, formatoValor, GRUPOS_PUESTO, leerValor, type GrupoPuesto, type TestFisico } from "@/lib/tests";
import type { Jugador } from "@/lib/types";

// Planilla de una jornada: un campo por jugador. Vacío = no hizo el test.
export function Planilla({
  test,
  jugadores,
  fechaInicial,
  fechaFija,
  resultados,
  onGuardar,
  onCancelar,
  onBorrar,
}: {
  test: TestFisico;
  jugadores: Jugador[];
  fechaInicial?: string;
  fechaFija: boolean;
  resultados: Record<string, number>;
  onGuardar: (fecha: string, resultados: Record<string, number>) => Promise<void>;
  onCancelar: () => void;
  onBorrar?: () => Promise<void>;
}) {
  const hoy = fechaLocal();
  const [fecha, setFecha] = useState(fechaInicial ?? hoy);
  const [textos, setTextos] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(resultados).map(([j, v]) => [j, formatoValor(test, v).replace(/\./g, "")])),
  );
  const [buscar, setBuscar] = useState("");
  const [linea, setLinea] = useState<GrupoPuesto | "" | "sin">("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invalidos = jugadores.filter((j) => (textos[j.id] ?? "").trim() && leerValor(test, textos[j.id]) === null);
  const cargado = (j: Jugador) => leerValor(test, textos[j.id] ?? "") !== null;
  const cargados = jugadores.filter(cargado).length;
  // Mismas burbujas de puesto que la tabla, con el avance de cada una; "Sin puesto" solo si hay alguno
  const sinPuesto = (j: Jugador) => !GRUPOS_PUESTO.some((g) => enGrupoPuesto(j, g.id));
  const deLinea = (j: Jugador, g: GrupoPuesto | "" | "sin") => (g === "sin" ? sinPuesto(j) : enGrupoPuesto(j, g));
  const burbujas: { id: GrupoPuesto | "" | "sin"; texto: string }[] = [
    { id: "", texto: "Todos" },
    ...GRUPOS_PUESTO.map((g) => ({ id: g.id, texto: g.nombre })),
    ...(jugadores.some(sinPuesto) ? [{ id: "sin" as const, texto: "Sin puesto" }] : []),
  ];

  async function guardar() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy) return setError("Elegí una fecha válida (no futura).");
    if (invalidos.length) return setError(`Revisá los valores marcados en rojo (ej.: ${test.ayuda}).`);
    const r: Record<string, number> = {};
    for (const j of jugadores) {
      const v = leerValor(test, textos[j.id] ?? "");
      if (v !== null) r[j.id] = v;
    }
    // Se conservan los resultados de jugadores que ya no están en la división
    for (const [jid, v] of Object.entries(resultados)) if (!jugadores.some((j) => j.id === jid)) r[jid] = v;
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(fecha, r);
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
      setGuardando(false);
    }
  }

  return (
    <div>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="fecha-jornada" className="text-sm font-semibold text-texto">
            Fecha
          </label>
          <div className="mt-1">
            <input
              id="fecha-jornada"
              type="date"
              max={hoy}
              value={fecha}
              disabled={fechaFija}
              onChange={(e) => setFecha(e.target.value)}
              className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto [color-scheme:dark] disabled:opacity-60"
            />
          </div>
        </div>
        <p className="text-sm text-suave">
          {cargados} de {jugadores.length} cargados · en {test.unidad} (ej.: {test.ayuda})
        </p>
      </div>

      <input
        type="search"
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
        placeholder="Buscar por apellido, nombre o DNI"
        aria-label="Buscar jugador"
        className="mt-4 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
      />
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Puesto">
        {burbujas.map((b) => {
          const xs = jugadores.filter((j) => deLinea(j, b.id));
          return (
            <button
              key={b.id || "todos"}
              type="button"
              onClick={() => setLinea(b.id)}
              aria-pressed={linea === b.id}
              className={`rounded-full border px-3 py-1 text-xs ${linea === b.id ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
            >
              {b.texto} {xs.filter(cargado).length}/{xs.length}
            </button>
          );
        })}
      </div>
      <ul className="mt-2 divide-y divide-borde">
        {jugadores.filter((j) => deLinea(j, linea) && coincideJugador(j, buscar)).map((j) => {
          const mal = invalidos.includes(j);
          return (
            <li key={j.id} className="flex items-center justify-between gap-3 py-1.5">
              <label htmlFor={`v-${j.id}`} className="min-w-0 truncate text-sm text-texto">
                {j.apellido}, {j.nombre}
                {j.puestoNumero != null && <span className="ml-1.5 text-xs text-tenue">#{j.puestoNumero}</span>}
              </label>
              <input
                id={`v-${j.id}`}
                inputMode={test.tiempo ? "text" : "decimal"}
                value={textos[j.id] ?? ""}
                placeholder="—"
                onChange={(e) => setTextos({ ...textos, [j.id]: e.target.value })}
                className={`w-24 shrink-0 rounded-lg border bg-superficie px-2 py-1 text-right text-sm text-texto ${mal ? "border-red-400" : "border-borde"}`}
              />
            </li>
          );
        })}
      </ul>

      {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

      <div className="sticky bottom-0 mt-4 flex flex-wrap gap-2 bg-panel py-3">
        <button
          onClick={guardar}
          disabled={guardando}
          className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button onClick={onCancelar} disabled={guardando} className="rounded-xl border border-borde px-4 py-2 text-sm text-suave hover:bg-superficie-alta">
          Cancelar
        </button>
        {onBorrar && (
          <button
            onClick={async () => {
              setGuardando(true);
              try {
                await onBorrar();
              } catch (e) {
                setError(`No se pudo borrar: ${(e as Error).message}`);
              } finally {
                setGuardando(false);
              }
            }}
            disabled={guardando}
            className="ml-auto rounded-xl border border-red-400/50 px-4 py-2 text-sm text-red-300 hover:bg-red-500/10"
          >
            Borrar jornada
          </button>
        )}
      </div>
    </div>
  );
}
