"use client";

import {
  CATEGORIAS_ENTRENAMIENTO,
  MAX_BLOQUES,
  MAX_NOTA,
  nombreCategoria,
  type BloquePlan,
  type CategoriaEntrenamiento,
  type EjercicioCampo,
} from "@/lib/entrenamientos";

// Bloques de un plan (sesión o plantilla): edición y solo lectura.

export const bloqueNuevo = (): BloquePlan => ({ ejercicioId: null, nombre: "", categoria: "fisica", minutos: 10, nota: "" });

const campo = "rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto";

export function ListaBloques({ bloques, biblioteca }: { bloques: BloquePlan[]; biblioteca: EjercicioCampo[] }) {
  return (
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
  );
}

export function EditorBloques({
  bloques,
  setBloques,
  biblioteca,
}: {
  bloques: BloquePlan[];
  setBloques: (bs: BloquePlan[]) => void;
  biblioteca: EjercicioCampo[];
}) {
  const cambiar = (i: number, c: Partial<BloquePlan>) => setBloques(bloques.map((b, j) => (j === i ? { ...b, ...c } : b)));
  const mover = (i: number, d: -1 | 1) => {
    const n = [...bloques];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    setBloques(n);
  };
  function elegir(i: number, valor: string) {
    if (!valor) return cambiar(i, { ejercicioId: null, nombre: "" });
    const e = biblioteca.find((x) => x.id === valor);
    if (e) cambiar(i, { ejercicioId: e.id, nombre: e.nombre, categoria: e.categoria, minutos: e.minutos ?? 10 });
  }

  return (
    <>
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
  );
}
