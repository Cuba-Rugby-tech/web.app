"use client";

import { useEffect, useState } from "react";

import { guardarCita } from "@/components/citas/datos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { leerJugadoresDivision } from "@/components/nutricion/datos";
import { MAX_LUGAR, MAX_NOTA, textoTipo, tiposDe, validarCita, type Cita, type DatosCita } from "@/lib/citas";
import { DIVISIONES } from "@/lib/estructura";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador, Perfil } from "@/lib/types";

// Nueva cita o edición. `jugador` fija el jugador (desde la ficha): se puede citar a él o a toda su división.
export function FormCita({
  perfil,
  uid,
  cita,
  jugador,
  onGuardada,
  onCancelar,
}: {
  perfil: Perfil;
  uid: string;
  cita?: Cita | null;
  jugador?: Pick<Jugador, "id" | "apellido" | "nombre" | "divisionActual"> | null;
  onGuardada: () => void;
  onCancelar: () => void;
}) {
  const tipos = tiposDe(perfil.rol);
  // El AT cita solo en sus divisiones
  const divisiones = perfil.rol === "at" ? DIVISIONES.filter((x) => (perfil.divisiones ?? []).includes(x.id)) : DIVISIONES;
  const hoy = fechaLocal();
  const [d, setD] = useState<DatosCita>(() =>
    cita
      ? { tipo: cita.tipo, divisionId: cita.divisionId, jugadorId: cita.jugadorId, jugadorNombre: cita.jugadorNombre, fecha: cita.fecha, hora: cita.hora, lugar: cita.lugar, nota: cita.nota }
      : {
          tipo: tipos[0],
          divisionId: jugador?.divisionActual ?? divisiones[0]?.id ?? "",
          jugadorId: jugador?.id ?? null,
          jugadorNombre: jugador ? `${jugador.apellido}, ${jugador.nombre}` : null,
          fecha: hoy,
          hora: "18:00",
          lugar: "",
          nota: "",
        },
  );
  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const poner = (p: Partial<DatosCita>) => setD((x) => ({ ...x, ...p }));

  // Jugadores de la división (solo cuando se elige uno a mano, fuera de la ficha)
  useEffect(() => {
    if (jugador) return;
    let vivo = true;
    setJugadores(null);
    leerJugadoresDivision(d.divisionId)
      .then((js) => vivo && setJugadores(js))
      .catch(() => vivo && setJugadores([]));
    return () => {
      vivo = false;
    };
  }, [d.divisionId, jugador]);

  async function guardar() {
    const e = validarCita(d, hoy);
    if (e) return setError(e);
    setGuardando(true);
    setError(null);
    try {
      await guardarCita(cita?.id ?? null, d, uid, perfil.nombre);
      onGuardada();
    } catch (x) {
      setError(`No se pudo guardar (${(x as Error).message}).`);
      setGuardando(false);
    }
  }

  const input = "mt-1 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto";
  return (
    <div className="mt-4 rounded-2xl border border-borde bg-superficie p-5">
      {tipos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {tipos.map((t) => (
            <Opcion key={t} activo={d.tipo === t} onClick={() => poner({ tipo: t })}>
              {textoTipo(t)}
            </Opcion>
          ))}
        </div>
      )}

      {jugador ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Opcion activo={d.jugadorId !== null} onClick={() => poner({ jugadorId: jugador.id, jugadorNombre: `${jugador.apellido}, ${jugador.nombre}` })}>
            {jugador.nombre} {jugador.apellido}
          </Opcion>
          <Opcion activo={d.jugadorId === null} onClick={() => poner({ jugadorId: null, jugadorNombre: null })}>
            Toda su división
          </Opcion>
        </div>
      ) : (
        <>
          <label className="mt-4 block text-sm text-suave">
            División
            <select
              value={d.divisionId}
              onChange={(e) => poner({ divisionId: e.target.value, jugadorId: null, jugadorNombre: null })}
              className={input}
              disabled={!!cita}
            >
              {divisiones.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm text-suave">
            Para
            <select
              value={d.jugadorId ?? ""}
              onChange={(e) => {
                const j = jugadores?.find((x) => x.id === e.target.value);
                poner({ jugadorId: j?.id ?? null, jugadorNombre: j ? `${j.apellido}, ${j.nombre}` : null });
              }}
              className={input}
            >
              <option value="">Toda la división</option>
              {d.jugadorId && !jugadores?.some((j) => j.id === d.jugadorId) && <option value={d.jugadorId}>{d.jugadorNombre}</option>}
              {(jugadores ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.apellido}, {j.nombre}
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block text-sm text-suave">
          Fecha
          <input type="date" min={hoy} value={d.fecha} onChange={(e) => poner({ fecha: e.target.value })} className={input} />
        </label>
        <label className="block text-sm text-suave">
          Hora
          <input type="time" value={d.hora} onChange={(e) => poner({ hora: e.target.value })} className={input} />
        </label>
      </div>
      <label className="mt-3 block text-sm text-suave">
        Lugar
        <input value={d.lugar} maxLength={MAX_LUGAR} onChange={(e) => poner({ lugar: e.target.value })} placeholder="Ej.: Gimnasio Núñez" className={input} />
      </label>
      <label className="mt-3 block text-sm text-suave">
        Nota para el jugador (opcional)
        <input value={d.nota} maxLength={MAX_NOTA} onChange={(e) => poner({ nota: e.target.value })} placeholder="Ej.: venir en ayunas" className={input} />
        <span className="mt-1 block text-xs text-tenue">La ve el jugador. No escribas diagnósticos ni datos médicos.</span>
      </label>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button onClick={guardar} disabled={guardando} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-50">
          {guardando ? "Guardando…" : "Guardar cita"}
        </button>
        <button onClick={onCancelar} className="text-sm text-suave hover:underline">
          Cancelar
        </button>
      </div>
      <p className="mt-3 text-xs text-tenue">La app no le avisa al jugador: la ve en su Inicio cuando entra.</p>
    </div>
  );
}
