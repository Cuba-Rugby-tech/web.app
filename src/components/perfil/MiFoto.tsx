"use client";

import { useEffect, useRef, useState } from "react";

import {
  borrarFoto,
  guardarFoto,
  leerFoto,
  prepararFoto,
} from "@/components/perfil/datos";
import { FotoJugador } from "@/components/perfil/FotoJugador";
import { useConfirmar } from "@/components/ui/Confirmacion";

// El jugador saca una selfie o sube una imagen para su perfil. Ve la vista previa antes de guardar.
export function MiFoto({
  jugadorId,
  iniciales,
}: {
  jugadorId: string;
  iniciales: string;
}) {
  const confirmar = useConfirmar();
  const camara = useRef<HTMLInputElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const [actual, setActual] = useState<string | null | undefined>(undefined);
  const [previa, setPrevia] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    leerFoto(jugadorId)
      .then(setActual)
      .catch(() => setActual(null));
  }, [jugadorId]);

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // permite elegir la misma imagen otra vez
    if (!f) return;
    setError(null);
    try {
      setPrevia(await prepararFoto(f));
    } catch (x) {
      setError((x as Error).message);
    }
  }

  async function guardar() {
    if (!previa) return;
    setOcupado(true);
    try {
      await guardarFoto(jugadorId, previa);
      setActual(previa);
      setPrevia(null);
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
    } finally {
      setOcupado(false);
    }
  }

  async function quitar() {
    const ok = await confirmar({
      titulo: "Borrar foto",
      mensaje: <p>¿Borrar tu foto de perfil?</p>,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    setOcupado(true);
    try {
      await borrarFoto(jugadorId);
      setActual(null);
    } catch (x) {
      setError(`No se pudo borrar: ${(x as Error).message}`);
    } finally {
      setOcupado(false);
    }
  }

  const boton =
    "rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto hover:bg-superficie-alta disabled:opacity-40";

  return (
    <section className="mt-6 rounded-2xl border border-borde bg-superficie p-4">
      <h2 className="etiqueta text-tenue">Foto de perfil</h2>
      <div className="mt-3 flex items-center gap-4">
        {actual === undefined && !previa ? (
          <div className="h-20 w-20 animate-pulse rounded-full bg-superficie-alta" />
        ) : (
          <FotoJugador
            jugadorId={jugadorId}
            iniciales={iniciales}
            foto={previa ?? actual ?? null}
            tamano="h-20 w-20 text-2xl"
          />
        )}
        <div className="flex flex-1 flex-wrap gap-2">
          {previa ? (
            <>
              <button
                onClick={guardar}
                disabled={ocupado}
                className="etiqueta corte-angulo bg-acento px-4 py-2 text-fondo hover:bg-acento/90 disabled:opacity-40"
              >
                {ocupado ? "Guardando…" : "Usar esta foto"}
              </button>
              <button
                onClick={() => setPrevia(null)}
                disabled={ocupado}
                className={boton}
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => camara.current?.click()}
                disabled={ocupado}
                className={boton}
              >
                📷 Sacar selfie
              </button>
              <button
                onClick={() => archivo.current?.click()}
                disabled={ocupado}
                className={boton}
              >
                🖼️ Subir imagen
              </button>
              {actual && (
                <button
                  onClick={quitar}
                  disabled={ocupado}
                  className="px-2 py-2 text-sm text-red-300 hover:underline disabled:opacity-40"
                >
                  Borrar
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      <p className="mt-2 text-xs text-tenue">
        La ven quienes ven tu ficha (staff de tu división, Capitanía, médicos y
        preparadores físicos). Podés cambiarla o borrarla cuando quieras.
      </p>
      {/* En el celular "capture" abre la cámara frontal; en la computadora abre el selector de archivos */}
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="user"
        onChange={elegir}
        className="hidden"
      />
      <input
        ref={archivo}
        type="file"
        accept="image/*"
        onChange={elegir}
        className="hidden"
      />
    </section>
  );
}
