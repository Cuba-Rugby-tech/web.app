"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";

import { leerCitasDeTipos } from "@/components/citas/datos";
import type { Cita } from "@/lib/citas";
import { DIVISIONES, nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { lunesDe, type Rutina } from "@/lib/gimnasio";
import { diaISO, nombreDia } from "@/lib/horarios";
import { citasProximas, DIAS_AGENDA, rutinasDeLaSemana, type RutinaSemana } from "@/lib/inicioPF";
import { fechaLocal } from "@/lib/presentismo";

// Inicio del PF: próximas citas de test y rutinas de gimnasio de esta semana (todas las divisiones).
// Regla de oro: solo muestra datos, no envía nada.

interface Datos {
  citas: Cita[];
  rutinas: Record<string, RutinaSemana[]>;
}

async function leerDatos(hoy: string): Promise<Datos> {
  const [citas, rs] = await Promise.all([
    leerCitasDeTipos(["test"], false),
    getDocs(query(collection(getDb(), "gimnasioRutinas"), where("temporada", "==", String(TEMPORADA_ACTUAL)))),
  ]);
  const rutinas = rs.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Rutina, "id">) }));
  return { citas: citasProximas(citas, hoy), rutinas: rutinasDeLaSemana(rutinas, lunesDe(hoy)) };
}

const fechaCita = (f: string) => `${nombreDia(diaISO(new Date(`${f}T12:00:00`))).slice(0, 3)} ${f.split("-").reverse().slice(0, 2).join("/")}`;

export function AgendaPF() {
  const hoy = fechaLocal();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    leerDatos(hoy)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [hoy]);

  if (error) return <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">No se pudo cargar la agenda: {error}</p>;
  if (!datos) return <p className="mt-3 text-sm text-tenue">Cargando agenda…</p>;

  const divisiones = DIVISIONES.map((d) => d.id).filter((id) => datos.rutinas[id]?.length);

  return (
    <div className="mt-3 grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-borde bg-superficie p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="etiqueta text-tenue">Citas de test · próximos {DIAS_AGENDA} días</h3>
          <Link href="/citas/" className="text-xs text-acento hover:underline">
            Citas
          </Link>
        </div>
        {datos.citas.length === 0 ? (
          <p className="mt-3 text-sm text-suave">No hay citas de test.</p>
        ) : (
          <ul className="mt-3">
            {datos.citas.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3 border-t border-borde py-2 text-sm first:border-t-0">
                <span className="min-w-0">
                  <span className="block truncate text-texto">{c.jugadorNombre ?? `Toda la división ${nombreDivision(c.divisionId)}`}</span>
                  <span className="block truncate text-xs text-tenue">
                    {c.jugadorNombre ? `${nombreDivision(c.divisionId)} · ` : ""}
                    {c.lugar}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-suave">
                  {fechaCita(c.fecha)} · {c.hora}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-borde bg-superficie p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="etiqueta text-tenue">Rutinas de esta semana</h3>
          <Link href="/gimnasio/" className="text-xs text-acento hover:underline">
            Gimnasio
          </Link>
        </div>
        {divisiones.length === 0 ? (
          <p className="mt-3 text-sm text-suave">No hay rutinas con días asignados.</p>
        ) : (
          <ul className="mt-3">
            {divisiones.map((d) => (
              <li key={d} className="border-t border-borde py-2 first:border-t-0">
                <p className="etiqueta text-xs text-acento">{nombreDivision(d)}</p>
                <ul>
                  {datos.rutinas[d].map((r) => (
                    <li key={r.id} className="flex justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-texto">{r.nombre}</span>
                      <span className="shrink-0 text-xs text-suave">
                        {r.dias}
                        {r.plan && <span className="text-tenue"> · {r.plan}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
