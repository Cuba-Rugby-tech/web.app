"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// Cuadro de confirmación con la estética de la app (reemplaza window.confirm).
// Uso: const confirmar = useConfirmar(); if (!(await confirmar({ titulo, mensaje }))) return;

export interface OpcionesConfirmacion {
  titulo: string;
  mensaje?: React.ReactNode;
  confirmar?: string; // texto del botón principal
  cancelar?: string;
  peligro?: boolean; // acción destructiva: botón rojo
}

type Pendiente = OpcionesConfirmacion & { resolver: (ok: boolean) => void };

const ConfirmacionContext = createContext<(o: OpcionesConfirmacion) => Promise<boolean>>(async () => false);

export function ConfirmacionProvider({ children }: { children: React.ReactNode }) {
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const botonConfirmar = useRef<HTMLButtonElement>(null);

  const confirmar = useCallback(
    (o: OpcionesConfirmacion) => new Promise<boolean>((resolver) => setPendiente({ ...o, resolver })),
    [],
  );

  const cerrar = useCallback(
    (ok: boolean) => {
      pendiente?.resolver(ok);
      setPendiente(null);
    },
    [pendiente],
  );

  useEffect(() => {
    if (!pendiente) return;
    botonConfirmar.current?.focus();
    const f = (e: KeyboardEvent) => e.key === "Escape" && cerrar(false);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [pendiente, cerrar]);

  return (
    <ConfirmacionContext.Provider value={confirmar}>
      {children}
      {pendiente && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirmacion-titulo">
          <button aria-label="Cancelar" onClick={() => cerrar(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-borde bg-panel shadow-2xl shadow-black/60">
            <div className={`h-1 ${pendiente.peligro ? "bg-red-500" : "bg-acento"}`} />
            <div className="p-6">
              <h2 id="confirmacion-titulo" className="titulo text-xl text-texto">
                {pendiente.titulo}
              </h2>
              {pendiente.mensaje && <div className="mt-3 space-y-2 text-sm leading-relaxed text-suave">{pendiente.mensaje}</div>}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  onClick={() => cerrar(false)}
                  className="rounded-xl border border-borde px-4 py-2.5 text-sm font-medium text-suave hover:bg-superficie-alta"
                >
                  {pendiente.cancelar ?? "Cancelar"}
                </button>
                <button
                  ref={botonConfirmar}
                  onClick={() => cerrar(true)}
                  className={`etiqueta corte-angulo px-6 py-2.5 ${
                    pendiente.peligro ? "bg-red-500 text-texto hover:bg-red-500/90" : "bg-acento text-fondo hover:bg-acento/90"
                  }`}
                >
                  {pendiente.confirmar ?? "Confirmar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ConfirmacionContext.Provider>
  );
}

export function useConfirmar() {
  return useContext(ConfirmacionContext);
}
