"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { Arbol } from "@/components/organigrama/Arbol";
import { escucharOrganigrama, importarNodos } from "@/components/organigrama/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { editaOrganigrama, leerImportacion, type Nodos } from "@/lib/organigrama";

// Organigrama R-360: público (cualquiera con el link, sin login). Arranca en modo vista;
// Sebastián y Diego (admins iniciales) ven el botón "Editar".

export default function OrganigramaPage() {
  const sesion = useAuth();
  const user = sesion.estado === "conSesion" ? sesion.user : null;
  const puedeEditar = !!user?.emailVerified && editaOrganigrama(user.email);
  const [nodos, setNodos] = useState<Nodos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setError("Todavía no se pudo traer el organigrama."), 10000);
    const cortar = escucharOrganigrama(
      (n) => {
        clearTimeout(t);
        setError(null);
        setNodos(n);
      },
      () => {
        clearTimeout(t);
        setError("No se pudo traer el organigrama.");
      },
    );
    return () => {
      clearTimeout(t);
      cortar();
    };
  }, []);

  const editandoReal = editando && puedeEditar;

  return (
    <div className="flex min-h-screen flex-col">
      {user ? (
        <BarraApp />
      ) : (
        <header className="flex h-14 items-center border-b-2 border-acento px-4">
          <Link href="/" className="flex items-center gap-2">
            <Image src="/brand/r360-icono.svg" alt="" width={26} height={26} />
            <span className="titulo text-sm tracking-widest text-texto">R-360</span>
          </Link>
        </header>
      )}
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="titulo text-3xl text-texto sm:text-5xl">Organigrama R-360</h1>
          {puedeEditar && (
            <button
              type="button"
              aria-pressed={editandoReal}
              onClick={() => setEditando(!editando)}
              className={`whitespace-nowrap rounded-full border-[1.5px] border-acento px-4 py-1.5 text-sm font-semibold ${editandoReal ? "bg-acento text-fondo" : "text-acento hover:bg-acento/15"}`}
            >
              {editandoReal ? "✓ Listo" : "✎ Editar"}
            </button>
          )}
        </div>
        <p className="mt-2 max-w-[62ch] text-suave">
          Quiénes participan del proyecto de la capitanía de rugby del CUBA y de quién depende cada área.
        </p>
        <p className="mt-1 min-h-6 text-sm text-tenue" role="status">
          {error}
        </p>

        {nodos === null ? (
          !error && <p className="py-8 text-center text-tenue">Cargando…</p>
        ) : (
          <div className="mt-6">
            {editandoReal && Object.keys(nodos).length === 0 && <Importar onError={setError} />}
            <Arbol nodos={nodos} editando={editandoReal} onError={setError} />
          </div>
        )}

        <p className="mt-7 text-sm text-tenue">
          &quot;A definir&quot;: falta el nombre. Las divisiones muestran HC y Manager; tocá &quot;más&quot; para ver el resto del cuerpo técnico.
          {editandoReal &&
            ' Tocá ✎ para editar una caja o moverla a otra sección ("Mover a…"); en la computadora también podés arrastrarla (soltala sobre el título de otra y queda antes; las áreas principales se ordenan solas por nombre). Con ＋ sumás personas, sub-áreas, áreas o ramas, y con 🗑 las borrás. Tocá "✓ Listo" para volver a la vista.'}
        </p>
      </main>
    </div>
  );
}

// Carga inicial: importa el organigrama anterior (JSON exportado). Solo aparece con el organigrama vacío.
function Importar({ onError }: { onError: (m: string | null) => void }) {
  const confirmar = useConfirmar();
  const [cargando, setCargando] = useState(false);

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    try {
      const { nodos, descartados } = leerImportacion(await archivo.text());
      const n = Object.keys(nodos).length;
      if (!n) return onError("El archivo no tiene nodos válidos.");
      const ok = await confirmar({
        titulo: "Importar organigrama",
        mensaje: `Se cargan ${n} nodos${descartados ? ` (se descartan ${descartados} inválidos)` : ""}.`,
        confirmar: "Importar",
      });
      if (!ok) return;
      setCargando(true);
      await importarNodos(nodos);
      onError(null);
    } catch {
      onError("No se pudo importar el archivo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="mb-6 rounded-2xl border border-dashed border-acento/60 p-4 text-sm text-suave">
      <p>El organigrama está vacío. Podés importar el anterior (archivo JSON).</p>
      <label className="etiqueta corte-angulo mt-3 inline-block cursor-pointer bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
        {cargando ? "Importando…" : "Elegir archivo"}
        <input type="file" accept="application/json,.json" onChange={elegir} disabled={cargando} className="hidden" />
      </label>
    </div>
  );
}
