"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { borrarEjercicioCampo, guardarEjercicioCampo, leerEjerciciosCampo } from "@/components/entrenamientos/datos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  CATEGORIAS_ENTRENAMIENTO,
  cargaEntrenamientos,
  editaEjercicio,
  filtrarEjerciciosCampo,
  LIMITES,
  nombreCategoria,
  validarEjercicioCampo,
  veEntrenamientos,
  type CategoriaEntrenamiento,
  type DatosEjercicioCampo,
  type EjercicioCampo,
} from "@/lib/entrenamientos";

// Biblioteca de ejercicios de campo (módulo Entrenamientos). Cargan el AT, Capitanía y admin;
// consultan el staff y el manager. Los videos son links (YouTube / Drive) que se abren en otra pestaña.

export default function EjerciciosCampoPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const ve = veEntrenamientos(perfil);
  const carga = cargaEntrenamientos(perfil);
  const [lista, setLista] = useState<EjercicioCampo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [abierto, setAbierto] = useState<EjercicioCampo | "nuevo" | null>(null);
  const [detalle, setDetalle] = useState<string | null>(null);
  const confirmar = useConfirmar();

  const cargar = useCallback(() => {
    leerEjerciciosCampo()
      .then(setLista)
      .catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    if (ve) cargar();
  }, [ve, cargar]);

  const visibles = useMemo(() => filtrarEjerciciosCampo(lista ?? [], texto, categoria), [lista, texto, categoria]);

  async function borrar(e: EjercicioCampo) {
    const ok = await confirmar({
      titulo: "Borrar ejercicio",
      mensaje: `Se borra "${e.nombre}" de la biblioteca.`,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    await borrarEjercicioCampo(e.id);
    setAbierto(null);
    cargar();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Ejercicios</h1>
            <p className="etiqueta mt-1 text-acento">Entrenamientos · biblioteca</p>
          </div>
          {carga && (
            <button
              onClick={() => setAbierto("nuevo")}
              className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90"
            >
              + Nuevo ejercicio
            </button>
          )}
        </div>

        {perfil && !ve ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el asistente táctico, el staff, Capitanía y admins.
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
              aria-label="Buscar ejercicio"
              className="mt-6 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Opcion activo={!categoria} onClick={() => setCategoria("")}>
                Todas ({lista.length})
              </Opcion>
              {CATEGORIAS_ENTRENAMIENTO.map((c) => {
                const n = lista.filter((e) => e.categoria === c.id).length;
                return (
                  <Opcion key={c.id} activo={categoria === c.id} onClick={() => setCategoria(c.id)}>
                    {c.texto} ({n})
                  </Opcion>
                );
              })}
            </div>

            {visibles.length === 0 ? (
              <p className="mt-6 text-sm text-suave">
                {lista.length === 0 ? "Todavía no hay ejercicios cargados." : "Ningún ejercicio coincide con la búsqueda."}
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {visibles.map((e) => (
                  <li key={e.id} className="rounded-2xl border border-borde bg-superficie p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="etiqueta text-xs text-acento">{nombreCategoria(e.categoria)}</p>
                        <h2 className="mt-1 font-semibold text-texto">{e.nombre}</h2>
                      </div>
                      <span className="shrink-0 text-right text-xs text-tenue">
                        {e.minutos ? `${e.minutos}′` : ""}
                        {e.jugadores ? <span className="block">{e.jugadores} jug.</span> : null}
                      </span>
                    </div>
                    {e.objetivo && <p className="mt-2 text-sm text-suave">{e.objetivo}</p>}
                    {e.descripcion &&
                      (detalle === e.id ? (
                        <p className="mt-2 whitespace-pre-line text-sm text-texto">{e.descripcion}</p>
                      ) : (
                        <button onClick={() => setDetalle(e.id)} className="mt-2 text-xs text-acento hover:underline">
                          Ver descripción
                        </button>
                      ))}
                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      {e.video && (
                        <a
                          href={e.video}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="etiqueta corte-angulo bg-acento px-3 py-1.5 text-xs text-fondo hover:bg-acento/90"
                        >
                          ▶ Ver video
                        </a>
                      )}
                      {editaEjercicio(perfil, uid, e) && (
                        <button onClick={() => setAbierto(e)} className="text-xs text-acento hover:underline">
                          Editar
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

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

function FormEjercicio({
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
