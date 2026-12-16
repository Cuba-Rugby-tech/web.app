"use client";

import { doc, getDoc } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { avisarLesion, borrarAviso, leerLesiones } from "@/components/lesiones/datos";
import { FormLesion } from "@/components/lesiones/FormLesion";
import { ItemLesion } from "@/components/lesiones/ItemLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { getDb } from "@/lib/firebase/client";
import { ordenarLesiones, type Lesion } from "@/lib/lesiones";

// Mis lesiones: el jugador ve su historial (sin las notas médicas) y avisa una lesión en cualquier momento.
// ⚠️ Regla de oro: avisar no le envía nada a nadie; el staff lo ve al entrar a la app.

export default function MisLesionesPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const confirmar = useConfirmar();

  const [lesiones, setLesiones] = useState<Lesion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [avisando, setAvisando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!perfil || !jugadorId) return;
    try {
      setLesiones(ordenarLesiones(await leerLesiones(perfil)));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [perfil, jugadorId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // ?avisar=1 (desde el Inicio): abre el formulario
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).get("avisar")) return;
    setAvisando(true);
    window.history.replaceState(null, "", window.location.pathname); // al recargar, vuelve al historial
  }, []);

  async function descartar(l: Lesion) {
    const ok = await confirmar({
      titulo: "Borrar aviso",
      mensaje: <p>¿Borrás este aviso? Todavía no lo revisó el staff.</p>,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    try {
      await borrarAviso(l, (lesiones ?? []).some((o) => o.id !== l.id && o.estado === "avisada" && o.divisionId === l.divisionId));
      cargar();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  let contenido: React.ReactNode;
  if (sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando")) {
    contenido = <p className="mt-6 text-tenue">Cargando…</p>;
  } else if (!jugadorId) {
    contenido = (
      <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
        Esta página es para jugadores. <Link href="/lesiones/" className="underline">Ir a Lesiones</Link>
      </p>
    );
  } else if (avisando) {
    contenido = (
      <section className="mt-6 rounded-2xl border border-borde bg-superficie p-5">
        <h2 className="titulo text-2xl text-texto">Avisar una lesión</h2>
        <p className="mt-1 text-sm text-suave">La revisa tu staff o el médico del club.</p>
        <FormLesion
          modo="jugador"
          onCancelar={() => setAvisando(false)}
          onGuardar={async (datos) => {
            const j = await getDoc(doc(getDb(), "jugadores", jugadorId));
            await avisarLesion({
              jugadorId,
              divisionId: String(j.data()?.divisionActual ?? ""),
              uid,
              fecha: datos.fecha,
              contexto: datos.contexto,
              zona: datos.zona,
              lado: datos.lado,
              comentario: datos.comentario,
            });
            setAvisando(false);
            setMensaje("Listo, tu aviso quedó registrado. Tu staff lo va a ver al entrar a la app.");
            cargar();
          }}
        />
      </section>
    );
  } else {
    contenido = (
      <>
        <button
          onClick={() => {
            setMensaje(null);
            setAvisando(true);
          }}
          className="etiqueta corte-angulo mt-6 w-full bg-acento px-5 py-4 text-lg text-fondo hover:bg-acento/90 sm:w-auto"
        >
          🩹 Avisar una lesión
        </button>
        {mensaje && <p className="mt-4 rounded-xl bg-green-500/15 p-3 text-sm text-green-300">{mensaje}</p>}

        <h2 className="etiqueta mt-8 text-tenue">Tu historial</h2>
        {!lesiones ? (
          <p className="mt-3 text-tenue">Cargando…</p>
        ) : lesiones.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-borde bg-superficie p-5 text-sm text-suave">No tenés lesiones registradas. 💪</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {lesiones.map((l) => (
              <li key={l.id} className="rounded-2xl border border-borde bg-superficie p-4">
                <ItemLesion lesion={l} />
                {l.estado === "avisada" && (
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-tenue">
                    <span>Pendiente de revisión</span>
                    <button onClick={() => descartar(l)} className="text-red-300 hover:underline">
                      Borrar aviso
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Mis lesiones</h1>
        {contenido}
        {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudo completar ({error}).</p>}
      </main>
    </div>
  );
}
