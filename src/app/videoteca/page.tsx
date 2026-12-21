"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { borrarEjercicioCampo, guardarEjercicioCampo, leerEjerciciosCampo } from "@/components/entrenamientos/datos";
import { FormEjercicio } from "@/components/entrenamientos/FormEjercicio";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { Reproductor } from "@/components/videoteca/Reproductor";
import {
  CATEGORIAS_ENTRENAMIENTO,
  cargaEjercicios,
  editaEjercicio,
  filtrarEjerciciosCampo,
  nombreCategoria,
  veEntrenamientos,
  videoEmbebido,
  type EjercicioCampo,
} from "@/lib/entrenamientos";

// Videoteca: los ejercicios de la biblioteca que tienen video, para verlos dentro de la app. Compartida por todo el
// club; la ve el cuerpo técnico. Los videos no se guardan en la app: son links de YouTube o Google Drive.

export default function VideotecaPage() {
  return (
    <Suspense>
      <Videoteca />
    </Suspense>
  );
}

function Videoteca() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const ve = veEntrenamientos(perfil);
  const carga = cargaEjercicios(perfil);
  const inicial = useSearchParams().get("v");
  const [lista, setLista] = useState<EjercicioCampo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [viendo, setViendo] = useState<string | null>(inicial);
  const [abierto, setAbierto] = useState<EjercicioCampo | "nuevo" | null>(null);
  const confirmar = useConfirmar();

  const cargar = useCallback(() => {
    leerEjerciciosCampo()
      .then(setLista)
      .catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    if (ve) cargar();
  }, [ve, cargar]);

  const conVideo = useMemo(() => (lista ?? []).filter((e) => e.video), [lista]);
  const visibles = useMemo(() => filtrarEjerciciosCampo(conVideo, texto, categoria), [conVideo, texto, categoria]);
  const actual = conVideo.find((e) => e.id === viendo) ?? null;

  async function borrar(e: EjercicioCampo) {
    const ok = await confirmar({
      titulo: "Borrar ejercicio",
      mensaje: `Se borra "${e.nombre}" de los ejercicios y de los videos de cancha.`,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    await borrarEjercicioCampo(e.id);
    setAbierto(null);
    setViendo(null);
    cargar();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Videos de cancha</h1>
            <p className="etiqueta mt-1 text-acento">Entrenamientos · ejercicios de cancha en video</p>
          </div>
          {carga && (
            <button
              onClick={() => setAbierto("nuevo")}
              className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90"
            >
              + Nuevo video
            </button>
          )}
        </div>

        {perfil && !ve ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el cuerpo técnico, Capitanía y admins.
          </p>
        ) : error ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">{error}</p>
        ) : !lista ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <>
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Buscar por nombre, objetivo o descripción"
              aria-label="Buscar video"
              className="mt-6 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Opcion activo={!categoria} onClick={() => setCategoria("")}>
                Todas ({conVideo.length})
              </Opcion>
              {CATEGORIAS_ENTRENAMIENTO.map((c) => {
                const n = conVideo.filter((e) => e.categoria === c.id).length;
                return n === 0 ? null : (
                  <Opcion key={c.id} activo={categoria === c.id} onClick={() => setCategoria(c.id)}>
                    {c.texto} ({n})
                  </Opcion>
                );
              })}
            </div>

            {visibles.length === 0 ? (
              <p className="mt-6 text-sm text-suave">
                {conVideo.length === 0
                  ? "Todavía no hay ejercicios con video. Cargá uno con el link de YouTube o Google Drive."
                  : "Ningún video coincide con la búsqueda."}
              </p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {visibles.map((e) => (
                  <li key={e.id}>
                    <Tarjeta ejercicio={e} onVer={() => setViendo(e.id)} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      {actual && !abierto && (
        <Reproductor
          ejercicio={actual}
          onCerrar={() => setViendo(null)}
          onEditar={editaEjercicio(perfil, uid, actual) ? () => setAbierto(actual) : undefined}
        />
      )}

      {abierto && (
        <FormEjercicio
          key={abierto === "nuevo" ? "nuevo" : abierto.id}
          ejercicio={abierto === "nuevo" ? null : abierto}
          onCerrar={() => setAbierto(null)}
          onGuardar={async (d) => {
            await guardarEjercicioCampo(abierto === "nuevo" ? null : abierto.id, d, uid);
            setAbierto(null);
            cargar();
          }}
          onBorrar={abierto === "nuevo" ? undefined : () => borrar(abierto)}
        />
      )}
    </div>
  );
}

function Tarjeta({ ejercicio: e, onVer }: { ejercicio: EjercicioCampo; onVer: () => void }) {
  const v = videoEmbebido(e.video ?? "");
  return (
    <button
      onClick={onVer}
      className="block w-full overflow-hidden rounded-2xl border border-borde bg-superficie text-left hover:border-acento"
    >
      <span className="relative block aspect-video bg-panel">
        {v?.miniatura ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.miniatura} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="etiqueta flex h-full items-center justify-center text-xs text-tenue">
            {v?.fuente === "drive" ? "Google Drive" : "Video"}
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-acento text-fondo">▶</span>
        </span>
        {e.minutos ? (
          <span className="absolute right-2 bottom-2 rounded bg-fondo/80 px-1.5 text-xs text-texto">{e.minutos}′</span>
        ) : null}
      </span>
      <span className="block p-3">
        <span className="etiqueta block text-[11px] text-acento">{nombreCategoria(e.categoria)}</span>
        <span className="mt-0.5 block text-sm font-semibold text-texto">{e.nombre}</span>
      </span>
    </button>
  );
}
