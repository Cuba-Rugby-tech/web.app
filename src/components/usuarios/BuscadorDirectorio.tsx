"use client";

import { useEffect, useState } from "react";

import { buscarEnDirectorio, conectarDirectorio, directorioConectado } from "@/lib/google/directorio";
import type { PersonaDirectorio } from "@/lib/usuarios";

// Buscador de personas en el directorio de Google Workspace del club
export function BuscadorDirectorio({ onSeleccionar }: { onSeleccionar: (p: PersonaDirectorio) => void }) {
  const [conectado, setConectado] = useState(directorioConectado());
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<PersonaDirectorio[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function conectar() {
    setError(null);
    try {
      await conectarDirectorio();
      setConectado(true);
    } catch (e) {
      setError(`No se pudo conectar con el directorio: ${(e as Error).message}`);
    }
  }

  // Búsqueda con demora para no consultar en cada tecla
  useEffect(() => {
    if (!conectado || consulta.trim().length < 2) {
      setResultados([]);
      return;
    }
    const t = setTimeout(async () => {
      setBuscando(true);
      setError(null);
      try {
        setResultados(await buscarEnDirectorio(consulta.trim()));
      } catch (e) {
        if ((e as Error).message === "directorio-desconectado") setConectado(false);
        else setError((e as Error).message);
      } finally {
        setBuscando(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [consulta, conectado]);

  if (!conectado) {
    return (
      <div>
        <button
          onClick={conectar}
          className="rounded-md bg-cuba-azul px-4 py-2.5 font-semibold text-cuba-blanco hover:bg-cuba-azul/90"
        >
          Buscar en el directorio del club
        </button>
        <p className="mt-2 text-xs text-neutral-500">
          Google te va a pedir permiso de solo lectura del directorio de cuba.org.ar.
        </p>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      <input
        type="search"
        autoFocus
        value={consulta}
        onChange={(e) => setConsulta(e.target.value)}
        placeholder="Nombre, apellido o email (mínimo 2 letras)"
        className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
      />
      {buscando && <p className="mt-2 text-sm text-neutral-500">Buscando…</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {!buscando && consulta.trim().length >= 2 && resultados.length === 0 && !error && (
        <p className="mt-2 text-sm text-neutral-500">Sin resultados.</p>
      )}
      <ul className="mt-2 divide-y divide-neutral-100 rounded-md border border-neutral-200 empty:hidden">
        {resultados.map((p) => (
          <li key={p.email}>
            <button
              onClick={() => onSeleccionar(p)}
              className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-cuba-azul/5"
            >
              {p.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.foto} alt="" className="h-9 w-9 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cuba-azul text-sm font-bold text-cuba-blanco">
                  {p.nombre.charAt(0)}
                </span>
              )}
              <span>
                <span className="block text-sm font-medium text-cuba-negro">{p.nombre}</span>
                <span className="block text-xs text-neutral-500">
                  {p.email}
                  {p.cargo ? ` · ${p.cargo}` : ""}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
