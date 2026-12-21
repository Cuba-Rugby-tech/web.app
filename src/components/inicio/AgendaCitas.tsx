"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { leerCitasDeTipos } from "@/components/citas/datos";
import { DIAS_PASADAS, iconoTipo, sinDevolucion, type Cita, type TipoCita } from "@/lib/citas";
import { nombreDivision } from "@/lib/estructura";
import { sumarDias } from "@/lib/gimnasio";
import { diaISO, nombreDia } from "@/lib/horarios";
import { citasProximas, DIAS_AGENDA } from "@/lib/inicioPF";
import { fechaLocal } from "@/lib/presentismo";

// Agenda del Inicio del médico / kine y de la nutricionista: sus citas de los próximos 14 días y las individuales
// que ya pasaron sin devolución. Regla de oro: solo muestra datos, no envía nada (la cita no se le avisa al jugador).

const fechaCita = (f: string) => `${nombreDia(diaISO(new Date(`${f}T12:00:00`))).slice(0, 3)} ${f.split("-").reverse().slice(0, 2).join("/")}`;

function Fila({ c }: { c: Cita }) {
  return (
    <li className="flex items-start justify-between gap-3 border-t border-borde py-2 text-sm first:border-t-0">
      <span className="min-w-0">
        <span className="block truncate text-texto">
          {iconoTipo(c.tipo)} {c.jugadorNombre ?? `Toda la división ${nombreDivision(c.divisionId)}`}
        </span>
        <span className="block truncate text-xs text-tenue">
          {c.jugadorNombre ? `${nombreDivision(c.divisionId)} · ` : ""}
          {c.lugar}
        </span>
      </span>
      <span className="shrink-0 text-xs text-suave">
        {fechaCita(c.fecha)} · {c.hora}
      </span>
    </li>
  );
}

export function AgendaCitas({ tipo }: { tipo: TipoCita }) {
  const hoy = fechaLocal();
  const [datos, setDatos] = useState<{ proximas: Cita[]; pendientes: Cita[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    leerCitasDeTipos([tipo], false)
      .then((cs) => vigente && setDatos({ proximas: citasProximas(cs, hoy), pendientes: sinDevolucion(cs, hoy, sumarDias(hoy, -DIAS_PASADAS)) }))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [tipo, hoy]);

  if (error) return <p className="mt-3 text-sm text-red-400">No se pudo cargar la agenda.</p>;
  if (!datos) return <p className="mt-3 text-sm text-tenue">Cargando agenda…</p>;

  return (
    <div className="mt-3 grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-borde bg-superficie p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="etiqueta text-tenue">Citas · próximos {DIAS_AGENDA} días</h3>
          <Link href="/citas/" className="text-xs text-acento hover:underline">
            Citas
          </Link>
        </div>
        {datos.proximas.length === 0 ? (
          <p className="mt-3 text-sm text-suave">No hay citas.</p>
        ) : (
          <ul className="mt-3">
            {datos.proximas.map((c) => (
              <Fila key={c.id} c={c} />
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-borde bg-superficie p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="etiqueta text-tenue">Sin devolución · últimos {DIAS_PASADAS} días</h3>
          <Link href="/citas/" className="text-xs text-acento hover:underline">
            Escribir
          </Link>
        </div>
        {datos.pendientes.length === 0 ? (
          <p className="mt-3 text-sm text-green-300">Todas con devolución.</p>
        ) : (
          <ul className="mt-3">
            {datos.pendientes.map((c) => (
              <Fila key={c.id} c={c} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
