"use client";

import { useMemo, useState } from "react";

import { VideoEjercicio } from "@/components/gimnasio/VideoEjercicio";
import { Opcion } from "@/components/lesiones/FormLesion";
import { videoEmbebido } from "@/lib/entrenamientos";
import { GRUPOS, videoteca, type Ejercicio, type Grupo } from "@/lib/gimnasio";

// Videoteca de gimnasio: todo el catálogo con buscador y grupo muscular, para sacarse la duda de cómo se hace un
// ejercicio. Los videos y las notas los carga el PF; no se mezcla con "Videos de cancha".
export function VideotecaGimnasio({ ejercicios }: { ejercicios: Ejercicio[] }) {
  const [texto, setTexto] = useState("");
  const [grupo, setGrupo] = useState<Grupo | "">("");
  const [viendo, setViendo] = useState<Ejercicio | null>(null);
  const visibles = useMemo(() => videoteca(ejercicios, texto, grupo), [ejercicios, texto, grupo]);

  return (
    <section aria-label="Ejercicios">
      <input
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar un ejercicio"
        aria-label="Buscar un ejercicio"
        className="mt-4 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-base text-texto"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Opcion activo={!grupo} onClick={() => setGrupo("")}>
          Todos
        </Opcion>
        {GRUPOS.map((g) => (
          <Opcion key={g.id} activo={grupo === g.id} onClick={() => setGrupo(g.id)}>
            {g.texto}
          </Opcion>
        ))}
      </div>
      {visibles.length === 0 ? (
        <p className="mt-6 text-sm text-suave">Ningún ejercicio coincide con la búsqueda.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {visibles.map((e) => (
            <li key={e.id}>
              <Fila ejercicio={e} onVer={() => setViendo(e)} />
            </li>
          ))}
        </ul>
      )}
      {viendo && <VideoEjercicio ejercicio={viendo} onCerrar={() => setViendo(null)} />}
    </section>
  );
}

function Fila({ ejercicio: e, onVer }: { ejercicio: Ejercicio; onVer: () => void }) {
  const miniatura = e.video ? videoEmbebido(e.video)?.miniatura : null;
  const texto = (
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-texto">{e.nombre}</span>
      <span className="block text-xs text-tenue">
        {GRUPOS.find((g) => g.id === e.grupo)?.texto}
        {!e.video && (e.nota ? " · Nota del PF" : " · Sin video todavía")}
      </span>
    </span>
  );
  if (!e.video && !e.nota) return <div className="rounded-2xl border border-borde px-3 py-2">{texto}</div>;
  return (
    <button
      type="button"
      onClick={onVer}
      className="flex w-full items-center gap-3 rounded-2xl border border-borde bg-superficie px-3 py-2 text-left hover:border-acento"
    >
      {e.video && (
        <span className="relative block aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-panel">
          {miniatura && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={miniatura} alt="" loading="lazy" className="h-full w-full object-cover" />
          )}
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-acento text-xs text-fondo">▶</span>
          </span>
        </span>
      )}
      {texto}
      {!e.video && <span className="ml-auto text-acento">ⓘ</span>}
    </button>
  );
}
