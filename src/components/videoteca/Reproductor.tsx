"use client";

import { useEffect } from "react";

import { nombreCategoria, videoEmbebido, type EjercicioCampo } from "@/lib/entrenamientos";

// Ventana con el video del ejercicio (YouTube o Drive embebido) y su ficha: objetivo, jugadores y descripción.
export function Reproductor({
  ejercicio: e,
  onCerrar,
  onEditar,
}: {
  ejercicio: EjercicioCampo;
  onCerrar: () => void;
  onEditar?: () => void;
}) {
  const v = videoEmbebido(e.video ?? "");

  useEffect(() => {
    const cerrar = (k: KeyboardEvent) => k.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-0 sm:p-6">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/80" />
      <div className="relative max-h-full w-full max-w-4xl overflow-y-auto bg-panel sm:rounded-2xl">
        {v ? (
          <iframe
            src={v.embed}
            title={e.nombre}
            className="block aspect-video w-full bg-fondo"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <p className="p-6 text-sm text-suave">Este link no se puede reproducir acá; abrilo en otra pestaña.</p>
        )}
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="etiqueta text-xs text-acento">{nombreCategoria(e.categoria)}</p>
              <h2 className="mt-1 text-lg font-semibold text-texto">{e.nombre}</h2>
            </div>
            <button
              onClick={onCerrar}
              className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta"
              aria-label="Cerrar"
            >
              ×
            </button>
          </div>
          <p className="mt-1 text-xs text-tenue">
            {[e.minutos ? `${e.minutos} min` : "", e.jugadores ? `${e.jugadores} jugadores` : ""].filter(Boolean).join(" · ")}
          </p>
          {e.objetivo && <p className="mt-3 text-sm text-suave">{e.objetivo}</p>}
          {e.descripcion && <p className="mt-3 whitespace-pre-line text-sm text-texto">{e.descripcion}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <a href={e.video ?? "#"} target="_blank" rel="noopener noreferrer" className="text-xs text-acento hover:underline">
              Abrir en {v?.fuente === "drive" ? "Google Drive" : "YouTube"} ↗
            </a>
            {onEditar && (
              <button onClick={onEditar} className="text-xs text-acento hover:underline">
                Editar
              </button>
            )}
          </div>
          {v?.fuente === "drive" && (
            <p className="mt-3 text-xs text-tenue">
              Si no se ve, el archivo de Drive tiene que estar compartido con “Cualquier persona con el link”.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
