"use client";

import { useEffect, useState } from "react";

import { videoEmbebido } from "@/lib/entrenamientos";
import type { Ejercicio } from "@/lib/gimnasio";

// Nombre del ejercicio en una rutina: si tiene video o nota del PF, se toca y se abre la ventana con el video.
export function NombreEjercicio({ ejercicio: e }: { ejercicio: Ejercicio | undefined }) {
  const [abierto, setAbierto] = useState(false);
  if (!e) return <span className="min-w-0 truncate text-texto">Ejercicio borrado</span>;
  if (!e.video && !e.nota) return <span className="min-w-0 truncate text-texto">{e.nombre}</span>;
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="min-w-0 truncate text-left text-texto hover:text-acento hover:underline"
        title={e.video ? "Ver el video" : "Ver la nota del PF"}
      >
        {e.nombre} <span className="text-xs text-acento">{e.video ? "▶" : "ⓘ"}</span>
      </button>
      {abierto && <VideoEjercicio ejercicio={e} onCerrar={() => setAbierto(false)} />}
    </>
  );
}

// Ventana con el video (YouTube o Drive embebido) y la nota técnica del PF
export function VideoEjercicio({ ejercicio: e, onCerrar }: { ejercicio: Ejercicio; onCerrar: () => void }) {
  const v = e.video ? videoEmbebido(e.video) : null;

  useEffect(() => {
    const cerrar = (k: KeyboardEvent) => k.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={e.nombre}>
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/80" />
      <div className="relative max-h-full w-full max-w-3xl overflow-y-auto bg-panel sm:rounded-2xl">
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
          e.video && <p className="p-5 text-sm text-suave">Este link no se puede reproducir acá; abrilo en otra pestaña.</p>
        )}
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="titulo text-2xl text-texto">{e.nombre}</h2>
            <button onClick={onCerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
              ×
            </button>
          </div>
          {e.nota && (
            <div className="mt-3 border-l-2 border-acento pl-3">
              <p className="etiqueta text-xs text-acento">Nota del PF</p>
              <p className="mt-1 whitespace-pre-line text-sm text-texto">{e.nota}</p>
            </div>
          )}
          {e.video && (
            <a href={e.video} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-xs text-acento hover:underline">
              Abrir en {v?.fuente === "drive" ? "Google Drive" : "YouTube"} ↗
            </a>
          )}
          {v?.fuente === "drive" && (
            <p className="mt-2 text-xs text-tenue">
              Si no se ve, el archivo de Drive tiene que estar compartido con “Cualquier persona con el link”.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
