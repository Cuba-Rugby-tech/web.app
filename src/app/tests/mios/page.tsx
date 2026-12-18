"use client";

import { doc, getDoc } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { TestsDelJugador } from "@/components/tests/TestsDelJugador";
import { getDb } from "@/lib/firebase/client";

// Mis tests: el jugador ve sus propios resultados (solo lectura). No se envía nada (regla de oro).
export default function MisTestsPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const [divisionId, setDivisionId] = useState<string | null>(null);
  const [puestoNumero, setPuestoNumero] = useState<number | null>(null);

  useEffect(() => {
    if (!jugadorId) return;
    getDoc(doc(getDb(), "jugadores", jugadorId))
      .then((j) => {
        setPuestoNumero(typeof j.data()?.puestoNumero === "number" ? j.data()!.puestoNumero : null);
        setDivisionId(String(j.data()?.divisionActual ?? ""));
      })
      .catch(() => setDivisionId(""));
  }, [jugadorId]);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Mis tests</h1>
        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !jugadorId ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta página es para jugadores. <Link href="/tests/" className="underline">Ir a Tests físicos</Link>
          </p>
        ) : divisionId === null ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <section className="mt-6 rounded-2xl border border-borde bg-superficie p-5">
            <p className="text-sm text-suave">Tu último resultado en cada test, cómo cambió y el estándar de tu puesto (o, si no hay, el de tu división).</p>
            <TestsDelJugador jugadorId={jugadorId} divisionId={divisionId} puestoNumero={puestoNumero} />
          </section>
        )}
      </main>
    </div>
  );
}
