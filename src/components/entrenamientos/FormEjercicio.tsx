"use client";

import { useEffect, useState } from "react";

import { Opcion } from "@/components/lesiones/FormLesion";
import {
  CATEGORIAS_ENTRENAMIENTO,
  LIMITES,
  validarEjercicioCampo,
  type CategoriaEntrenamiento,
  type DatosEjercicioCampo,
  type EjercicioCampo,
} from "@/lib/entrenamientos";

// Formulario de un ejercicio (lo usan la biblioteca de Entrenamientos y la Videoteca)
export function FormEjercicio({
  ejercicio,
  onCerrar,
  onGuardar,
  onBorrar,
}: {
  ejercicio: EjercicioCampo | null;
  onCerrar: () => void;
  onGuardar: (d: DatosEjercicioCampo) => Promise<void>;
  onBorrar?: () => void;
}) {
  const [nombre, setNombre] = useState(ejercicio?.nombre ?? "");
  const [categoria, setCategoria] = useState<CategoriaEntrenamiento | "">(ejercicio?.categoria ?? "");
  const [objetivo, setObjetivo] = useState(ejercicio?.objetivo ?? "");
  const [descripcion, setDescripcion] = useState(ejercicio?.descripcion ?? "");
  const [minutos, setMinutos] = useState(ejercicio?.minutos ? String(ejercicio.minutos) : "");
  const [jugadores, setJugadores] = useState(ejercicio?.jugadores ?? "");
  const [video, setVideo] = useState(ejercicio?.video ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  async function guardar() {
    const d = {
      nombre,
      categoria: categoria as CategoriaEntrenamiento,
      objetivo: objetivo.trim(),
      descripcion: descripcion.trim(),
      minutos: minutos.trim() ? Number(minutos) : null,
      jugadores: jugadores.trim(),
      video: video.trim() || null,
    };
    const e = validarEjercicioCampo(d);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(d);
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  const campo = "mt-1 block w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto";

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <aside className="relative h-full w-full max-w-lg overflow-y-auto bg-panel p-6">
        <div className="flex items-center justify-between">
          <h2 className="titulo text-2xl text-texto">{ejercicio ? "Editar ejercicio" : "Nuevo ejercicio"}</h2>
          <button onClick={onCerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
            ×
          </button>
        </div>

        <label className="mt-4 block text-sm text-suave">
          Nombre
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={LIMITES.nombre} className={campo} />
        </label>

        <p className="mt-4 text-sm text-suave">Categoría</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {CATEGORIAS_ENTRENAMIENTO.map((c) => (
            <Opcion key={c.id} activo={categoria === c.id} onClick={() => setCategoria(c.id)}>
              {c.texto}
            </Opcion>
          ))}
        </div>

        <label className="mt-4 block text-sm text-suave">
          Objetivo
          <input
            value={objetivo}
            onChange={(e) => setObjetivo(e.target.value)}
            maxLength={LIMITES.objetivo}
            placeholder="Ej.: pase bajo presión, toma de decisiones"
            className={campo}
          />
        </label>

        <label className="mt-4 block text-sm text-suave">
          Descripción <span className="text-tenue">(organización, reglas, variantes)</span>
          <textarea
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            maxLength={LIMITES.descripcion}
            rows={5}
            className={campo}
          />
        </label>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block text-sm text-suave">
            Duración (min)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              value={minutos}
              onChange={(e) => setMinutos(e.target.value)}
              className={campo}
            />
          </label>
          <label className="block text-sm text-suave">
            Jugadores
            <input
              value={jugadores}
              onChange={(e) => setJugadores(e.target.value)}
              maxLength={LIMITES.jugadores}
              placeholder="Ej.: 8 a 12"
              className={campo}
            />
          </label>
        </div>

        <label className="mt-4 block text-sm text-suave">
          Video <span className="text-tenue">(link de YouTube o Google Drive)</span>
          <input
            type="url"
            value={video}
            onChange={(e) => setVideo(e.target.value)}
            placeholder="https://youtu.be/…"
            className={campo}
          />
        </label>

        {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={guardar}
            disabled={guardando}
            className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
          <button onClick={onCerrar} className="text-sm text-suave hover:underline">
            Cancelar
          </button>
          {onBorrar && (
            <button onClick={onBorrar} className="ml-auto text-sm text-red-300 hover:underline">
              Borrar
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
