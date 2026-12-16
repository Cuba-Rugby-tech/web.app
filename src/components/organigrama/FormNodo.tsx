"use client";

import { useState } from "react";

import { MAX } from "@/lib/organigrama";

// Formulario chico que aparece en el lugar del nodo (editar, crear o confirmar un borrado)

export type Campo =
  | { k: string; tipo: "texto"; etiqueta: string; max: number; requerido?: boolean; valor?: string }
  | { k: string; tipo: "check"; etiqueta: string; valor?: boolean }
  | { k: string; tipo: "select"; etiqueta: string; opciones: [string, string][]; valor: string };

export type Valores = Record<string, string | boolean>;

export const campoNombre = (valor = ""): Campo => ({ k: "n", tipo: "texto", etiqueta: "Nombre", max: MAX.n, valor });
export const campoRol = (valor = ""): Campo => ({ k: "r", tipo: "texto", etiqueta: "Rol", max: MAX.r, requerido: true, valor });
export const campoTitulo = (etiqueta: string, valor = ""): Campo => ({ k: "t", tipo: "texto", etiqueta, max: MAX.t, requerido: true, valor });

export function FormNodo({
  campos = [],
  mensaje,
  boton = "Guardar",
  peligro,
  onGuardar,
  onCancelar,
}: {
  campos?: Campo[];
  mensaje?: string;
  boton?: string;
  peligro?: boolean;
  onGuardar: (v: Valores) => Promise<void>;
  onCancelar: () => void;
}) {
  const [v, setV] = useState<Valores>(() => Object.fromEntries(campos.map((c) => [c.k, c.valor ?? (c.tipo === "check" ? false : "")])));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const input = "block w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const limpio: Valores = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === "string" ? x.trim() : x]));
    const falta = campos.find((c) => c.tipo === "texto" && c.requerido && !limpio[c.k]);
    if (falta) return setError(`Completá: ${falta.etiqueta.toLowerCase()}.`);
    setGuardando(true);
    setError(null);
    try {
      await onGuardar(limpio);
    } catch {
      setError("No se pudo guardar. Puede que no tengas permiso de edición.");
      setGuardando(false);
    }
  }

  return (
    <form
      onSubmit={enviar}
      onKeyDown={(e) => e.key === "Escape" && onCancelar()}
      className="grid gap-2 rounded-xl border border-acento/50 bg-panel p-3 text-left text-sm normal-case not-italic tracking-normal text-texto"
    >
      {mensaje && <p>{mensaje}</p>}
      {campos.map((c, i) =>
        c.tipo === "check" ? (
          <label key={c.k} className="flex items-center gap-2 text-suave">
            <input type="checkbox" checked={v[c.k] === true} onChange={(e) => setV({ ...v, [c.k]: e.target.checked })} />
            {c.etiqueta}
          </label>
        ) : c.tipo === "select" ? (
          <label key={c.k} className="grid gap-1 text-xs text-tenue">
            {c.etiqueta}
            <select value={String(v[c.k])} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} className={input}>
              {c.opciones.map(([id, t]) => (
                <option key={id} value={id}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <input
            key={c.k}
            autoFocus={i === 0}
            value={String(v[c.k])}
            onChange={(e) => setV({ ...v, [c.k]: e.target.value })}
            placeholder={c.etiqueta}
            aria-label={c.etiqueta}
            maxLength={c.max}
            className={input}
          />
        ),
      )}
      {error && <p className="text-xs text-red-300">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancelar} className="rounded-lg border border-borde px-3 py-1.5 font-semibold text-suave hover:bg-superficie-alta">
          Cancelar
        </button>
        <button
          disabled={guardando}
          autoFocus={!campos.length}
          className={`rounded-lg px-3 py-1.5 font-semibold disabled:opacity-50 ${peligro ? "bg-red-500 text-texto" : "bg-acento text-fondo"}`}
        >
          {guardando ? "Guardando…" : boton}
        </button>
      </div>
    </form>
  );
}
