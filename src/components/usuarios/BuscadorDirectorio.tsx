"use client";

import { useEffect, useState } from "react";

import { buscarEnDirectorio, conectarDirectorio, directorioConectado } from "@/lib/google/directorio";
import { emailValido, normalizarEmail, type PersonaDirectorio } from "@/lib/usuarios";

// Buscador de personas en el directorio de Google Workspace del club.
// Si se escribe un email que no está en el directorio (ej.: @gmail.com), ofrece autorizarlo igual (onExterno).
export function BuscadorDirectorio({
  onSeleccionar,
  onExterno,
}: {
  onSeleccionar: (p: PersonaDirectorio) => void;
  onExterno?: (email: string) => void;
}) {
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

  const email = normalizarEmail(consulta);
  const ofrecerExterno =
    onExterno && !buscando && emailValido(email) && !resultados.some((p) => p.email === email);

  if (!conectado) {
    return (
      <div>
        <button
          onClick={conectar}
          className="rounded-xl bg-acento px-4 py-2.5 font-semibold text-fondo hover:bg-acento/90"
        >
          Buscar en el directorio del club
        </button>
        <p className="mt-2 text-xs text-tenue">
          Google te va a pedir permiso de solo lectura del directorio de cuba.org.ar.
        </p>
        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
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
        className="w-full rounded-xl border border-borde px-3 py-2 text-sm bg-superficie"
      />
      {buscando && <p className="mt-2 text-sm text-tenue">Buscando…</p>}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {!buscando && consulta.trim().length >= 2 && resultados.length === 0 && !error && !ofrecerExterno && (
        <p className="mt-2 text-sm text-tenue">Sin resultados.</p>
      )}
      {ofrecerExterno && (
        <div className="mt-2 rounded-xl border border-borde bg-superficie p-3">
          <p className="text-sm text-tenue">No está en el directorio del club.</p>
          <button
            onClick={() => onExterno(email)}
            className="mt-2 rounded-xl bg-acento px-4 py-2 text-sm font-semibold text-fondo hover:bg-acento/90"
          >
            Autorizar a {email}
          </button>
        </div>
      )}
      <ul className="mt-2 divide-y divide-borde rounded-xl border border-borde empty:hidden bg-superficie">
        {resultados.map((p) => (
          <li key={p.email}>
            <button
              onClick={() => onSeleccionar(p)}
              className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-superficie"
            >
              {p.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.foto} alt="" className="h-9 w-9 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-acento text-sm font-bold text-fondo">
                  {p.nombre.charAt(0)}
                </span>
              )}
              <span>
                <span className="block text-sm font-medium text-texto">{p.nombre}</span>
                <span className="block text-xs text-tenue">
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
