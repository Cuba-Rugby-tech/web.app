"use client";

import { useId, useMemo, useState } from "react";

import { buscarEjercicios, GRUPOS, MAX_NOMBRE, validarEjercicio, type Ejercicio, type Grupo } from "@/lib/gimnasio";
import { normalizarBusqueda } from "@/lib/plantel";

// Elegir un ejercicio escribiendo: filtra la lista (sin tildes ni mayúsculas). Si no está y `onCrear` existe
// (PF, Capitanía y admin), se crea ahí mismo eligiendo el grupo.
export function BuscadorEjercicio({
  ejercicios,
  valor,
  onElegir,
  onCrear,
  etiqueta,
  className,
}: {
  ejercicios: Ejercicio[];
  valor: string; // id elegido ("" = ninguno)
  onElegir: (id: string) => void;
  onCrear?: (nombre: string, grupo: Grupo) => Promise<string>; // devuelve el id creado
  etiqueta: string;
  className: string;
}) {
  const idLista = useId();
  const elegido = ejercicios.find((e) => e.id === valor);
  const [texto, setTexto] = useState<string | null>(null); // null = mostrando el elegido
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const [creando, setCreando] = useState<string | null>(null); // nombre a crear (eligiendo grupo)
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const q = texto ?? "";
  const lista = useMemo(() => buscarEjercicios(ejercicios, q).slice(0, 30), [ejercicios, q]);
  const exacto = ejercicios.some((e) => normalizarBusqueda(e.nombre) === normalizarBusqueda(q));
  const puedeCrear = !!onCrear && q.trim().length > 0 && !exacto;
  const total = lista.length + (puedeCrear ? 1 : 0);
  const grupo = (g: Grupo) => GRUPOS.find((x) => x.id === g)?.texto ?? g;

  function elegir(id: string) {
    onElegir(id);
    setTexto(null);
    setAbierto(false);
  }

  function opcion(i: number) {
    if (i < lista.length) elegir(lista[i].id);
    else if (puedeCrear) {
      const err = validarEjercicio(q, ejercicios);
      if (err) return setError(err);
      setError(null);
      const n = q.trim();
      setCreando(n.charAt(0).toUpperCase() + n.slice(1));
      setAbierto(false);
    }
  }

  async function crear(g: Grupo) {
    if (!onCrear || !creando) return;
    setGuardando(true);
    setError(null);
    try {
      elegir(await onCrear(creando, g));
      setCreando(null);
    } catch (x) {
      setError(`No se pudo crear: ${(x as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <input
        aria-label={etiqueta}
        role="combobox"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-autocomplete="list"
        value={texto ?? elegido?.nombre ?? ""}
        placeholder="Escribí para buscar…"
        maxLength={MAX_NOMBRE}
        onFocus={(e) => {
          e.target.select();
          setAbierto(true);
          setActivo(0);
        }}
        onBlur={() => {
          setAbierto(false);
          setTexto(null);
        }}
        onChange={(e) => {
          setTexto(e.target.value);
          setAbierto(true);
          setActivo(0);
          setCreando(null);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAbierto(true);
            setActivo((a) => Math.min(a + 1, total - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActivo((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && abierto && total > 0) {
            e.preventDefault();
            opcion(activo);
          } else if (e.key === "Escape") {
            setAbierto(false);
            setTexto(null);
          }
        }}
        className={`w-full ${className}`}
      />
      {abierto && total > 0 && (
        <ul id={idLista} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-borde bg-panel py-1 text-sm shadow-lg">
          {lista.map((e, i) => (
            <li
              key={e.id}
              role="option"
              aria-selected={i === activo}
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => elegir(e.id)}
              onMouseEnter={() => setActivo(i)}
              className={`flex cursor-pointer justify-between gap-3 px-3 py-1.5 ${i === activo ? "bg-superficie-alta" : ""}`}
            >
              <span className="truncate text-texto">{e.nombre}</span>
              <span className="shrink-0 text-xs text-tenue">{grupo(e.grupo)}</span>
            </li>
          ))}
          {puedeCrear && (
            <li
              role="option"
              aria-selected={activo === lista.length}
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => opcion(lista.length)}
              onMouseEnter={() => setActivo(lista.length)}
              className={`cursor-pointer border-t border-borde px-3 py-1.5 text-acento ${activo === lista.length ? "bg-superficie-alta" : ""}`}
            >
              + Crear «{q.trim()}»
            </li>
          )}
        </ul>
      )}
      {creando && (
        <div className="mt-2 rounded-lg border border-borde bg-superficie p-2 text-sm">
          <p className="text-suave">
            Grupo de «<span className="text-texto">{creando}</span>»:
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {GRUPOS.map((g) => (
              <button
                key={g.id}
                type="button"
                disabled={guardando}
                onClick={() => crear(g.id)}
                className="rounded-full border border-borde px-3 py-1 text-xs text-suave hover:border-acento hover:text-acento disabled:opacity-50"
              >
                {g.texto}
              </button>
            ))}
            <button type="button" onClick={() => setCreando(null)} className="px-2 text-xs text-tenue hover:underline">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
