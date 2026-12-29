"use client";

import { useEffect, useState } from "react";

import { guardarApto, leerDisponibilidadDeJugador } from "@/components/disponibilidad/datos";
import { COLOR_APTO, Semaforo, TEXTO_APTO } from "@/components/disponibilidad/Semaforo";
import { leerLesionesDeJugador } from "@/components/lesiones/datos";
import { disponibilidad, DIAS_AVISO_APTO, ESTADOS_DISPONIBILIDAD, validarApto } from "@/lib/disponibilidad";
import { textoZona, type Lesion } from "@/lib/lesiones";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador, Perfil } from "@/lib/types";

// Disponibilidad y apto médico en la ficha (quienes gestionan lesiones).
// El apto lo cargan médico / kine, coordinación y admin. Regla de oro: no se envía nada.

const fechaCorta = (f: string) => f.split("-").reverse().join("/");
const cargaApto = (p: Perfil) => ["admin", "coordinacion", "medico"].includes(p.rol);

export function EstadoDelJugador({
  perfil,
  uid,
  jugador,
  onApto,
}: {
  perfil: Perfil;
  uid: string;
  jugador: Jugador;
  onApto?: (aptoHasta: string | null) => void;
}) {
  const [lesiones, setLesiones] = useState<Lesion[] | null>(null);
  const [apto, setApto] = useState<string | null>(jugador.aptoHasta ?? null);
  const [editando, setEditando] = useState(false);
  const [fecha, setFecha] = useState(jugador.aptoHasta ?? "");
  const [error, setError] = useState<string | null>(null);
  const hoy = fechaLocal();

  useEffect(() => {
    let vigente = true;
    // El preparador físico no ve las lesiones: lee el estado del resumen de disponibilidad
    (perfil.rol === "preparador"
      ? leerDisponibilidadDeJugador(jugador.id, jugador.divisionActual)
      : leerLesionesDeJugador(perfil, jugador.id)
    )
      .then((ls) => vigente && setLesiones(ls.filter((l) => l.estado !== "alta")))
      .catch(() => vigente && setLesiones([]));
    return () => {
      vigente = false;
    };
  }, [perfil, jugador.id, jugador.divisionActual]);

  if (!lesiones) return <p className="mt-4 text-sm text-tenue">Cargando disponibilidad…</p>;
  const d = disponibilidad(lesiones, apto, hoy);

  async function guardar(valor: string | null) {
    if (valor !== null) {
      const e = validarApto(valor, hoy);
      if (e) return setError(e);
    }
    setError(null);
    try {
      await guardarApto(jugador.id, valor, uid);
      setApto(valor);
      setEditando(false);
      onApto?.(valor);
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
    }
  }

  return (
    <section className="mt-4 rounded-2xl border border-borde bg-superficie p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Semaforo estado={d.estado} conTexto />
        <span className="text-xs text-suave">{ESTADOS_DISPONIBILIDAD[d.estado].ayuda}</span>
      </div>
      {d.lesion && d.lesion.zona && (
        <p className="mt-1 text-xs text-tenue">
          {d.lesion.estado === "avisada" ? "Aviso" : "Lesión"}: {textoZona(d.lesion)} desde el {fechaCorta(d.lesion.fecha)}
          {d.estado === "tocado" && d.lesion.condicion ? ` · juega ${d.lesion.condicion}` : ""}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-suave">Apto médico:</span>
        {editando ? (
          <>
            <input
              type="date"
              aria-label="Vencimiento del apto"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="rounded-lg border border-borde bg-superficie px-2 py-1 text-sm text-texto [color-scheme:dark]"
            />
            <button onClick={() => guardar(fecha)} className="rounded-lg bg-acento px-2.5 py-1 text-sm text-fondo">
              Guardar
            </button>
            {apto && (
              <button onClick={() => guardar(null)} className="text-sm text-red-300 hover:underline">
                Borrar
              </button>
            )}
            <button onClick={() => setEditando(false)} className="text-sm text-suave">
              Cancelar
            </button>
          </>
        ) : (
          <>
            <span className={COLOR_APTO[d.apto]}>
              {apto ? `${d.apto === "vencido" ? "venció" : "vence"} el ${fechaCorta(apto)} · ` : ""}
              {TEXTO_APTO[d.apto]}
            </span>
            {cargaApto(perfil) && (
              <button
                onClick={() => {
                  setFecha(apto ?? "");
                  setEditando(true);
                }}
                className="text-sm text-acento hover:underline"
              >
                {apto ? "Cambiar" : "Cargar"}
              </button>
            )}
          </>
        )}
      </div>
      {d.apto === "porVencer" && !editando && <p className="mt-1 text-xs text-amber-300">Vence en los próximos {DIAS_AVISO_APTO} días.</p>}
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </section>
  );
}
