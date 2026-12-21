"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { borrarEjercicioCampo, guardarEjercicioCampo, leerEjerciciosCampo } from "@/components/entrenamientos/datos";
import { FormEjercicio } from "@/components/entrenamientos/FormEjercicio";
import { Opcion } from "@/components/lesiones/FormLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  CATEGORIAS_ENTRENAMIENTO,
  cargaEjercicios,
  editaEjercicio,
  filtrarEjerciciosCampo,
  nombreCategoria,
  veEntrenamientos,
  type EjercicioCampo,
} from "@/lib/entrenamientos";

// Biblioteca de ejercicios de campo (módulo Entrenamientos), compartida por todo el club. Cargan AT, staff, manager,
// Capitanía y admin (cada uno edita lo suyo; Capitanía y admin, todo). Los videos se ven en la Videoteca.

export default function EjerciciosCampoPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const ve = veEntrenamientos(perfil);
  const carga = cargaEjercicios(perfil);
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
            <h1 className="titulo text-4xl text-texto">Ejercicios de cancha</h1>
            <p className="etiqueta mt-1 text-acento">Entrenamientos · biblioteca de cancha</p>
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
                        <Link
                          href={`/videoteca/?v=${e.id}`}
                          className="etiqueta corte-angulo bg-acento px-3 py-1.5 text-xs text-fondo hover:bg-acento/90"
                        >
                          ▶ Ver video
                        </Link>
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
