"use client";

import { useState } from "react";

import { guardarNotaPrivada, leerNotaPrivada } from "@/components/citas/datos";
import { MAX_NOTA_PRIVADA, rolTipo, validarNotaPrivada, type Cita } from "@/lib/citas";

// Comentario privado del profesional sobre la cita. Se carga al abrirlo. Lo ven solo su rol y el admin; el jugador nunca.
export function NotaPrivada({ cita }: { cita: Cita }) {
  const [abierta, setAbierta] = useState(false);
  const [guardado, setGuardado] = useState<string | null>(null); // null = cargando
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"" | "guardando" | "ok">("");
  const [error, setError] = useState<string | null>(null);

  async function abrir() {
    setAbierta(true);
    if (guardado !== null) return;
    try {
      const t = await leerNotaPrivada(cita.id);
      setGuardado(t);
      setTexto(t);
    } catch (x) {
      setError(`No se pudo cargar (${(x as Error).message}).`);
    }
  }

  async function guardar() {
    const e = validarNotaPrivada(texto);
    if (e) return setError(e);
    setEstado("guardando");
    setError(null);
    try {
      await guardarNotaPrivada(cita.id, texto);
      setGuardado(texto.trim());
      setEstado("ok");
    } catch (x) {
      setError(`No se pudo guardar (${(x as Error).message}).`);
      setEstado("");
    }
  }

  if (!abierta)
    return (
      <button onClick={abrir} className="mt-2 text-sm text-acento hover:underline">
        🔒 Comentario privado
      </button>
    );
  const cambio = guardado !== null && texto.trim() !== guardado;
  return (
    <div className="mt-2 w-full">
      <label htmlFor={`priv-${cita.id}`} className="etiqueta text-xs text-tenue">
        🔒 Comentario privado (solo {rolTipo(cita.tipo)} y admin)
      </label>
      {guardado === null && !error ? (
        <p className="mt-1 text-sm text-tenue">Cargando…</p>
      ) : (
        <>
          <textarea
            id={`priv-${cita.id}`}
            value={texto}
            maxLength={MAX_NOTA_PRIVADA}
            onChange={(e) => (setTexto(e.target.value), setEstado(""))}
            rows={3}
            className="mt-1 w-full rounded-xl border border-borde bg-fondo p-2 text-sm text-texto"
          />
          <p className="text-xs text-tenue">
            {texto.trim().length} / {MAX_NOTA_PRIVADA} · el jugador no lo ve.
          </p>
          <div className="mt-2 flex items-center gap-3">
            <button
              onClick={guardar}
              disabled={!cambio || estado === "guardando"}
              className="etiqueta corte-angulo bg-acento px-4 py-2 text-xs text-fondo hover:bg-acento/90 disabled:opacity-40"
            >
              {estado === "guardando" ? "Guardando…" : estado === "ok" && !cambio ? "✓ Guardado" : "Guardar comentario"}
            </button>
            <button onClick={() => setAbierta(false)} className="text-sm text-suave hover:underline">
              Cerrar
            </button>
          </div>
        </>
      )}
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  );
}
