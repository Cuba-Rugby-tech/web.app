"use client";

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";

import { EQUIPOS_MAYORES } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { edad, textoPuesto } from "@/lib/plantel";
import type { Jugador } from "@/lib/types";

interface Privado {
  email?: string;
  celular?: string;
  obraSocial?: { nombre?: string; numero?: string };
  contactoEmergencia?: { nombre?: string; telefono?: string; vinculo?: string };
  ultimoFichajeUAR?: string;
}

interface Medicion {
  pesoKg: number | null;
  estaturaM: number | null;
  fuente?: string;
  fecha?: { toDate: () => Date };
}

interface Detalle {
  privado: Privado | null;
  medicion: Medicion | null;
  temporadas: { anio: string; divisionId: string }[];
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="py-1.5">
      <dt className="text-xs uppercase tracking-wide text-neutral-500">{etiqueta}</dt>
      <dd className="text-sm text-cuba-negro">{valor || "—"}</dd>
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="border-b border-neutral-200 pb-1 text-sm font-semibold text-cuba-azul">{titulo}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-x-4">{children}</dl>
    </section>
  );
}

export function FichaJugador({ jugador, onCerrar }: { jugador: Jugador; onCerrar: () => void }) {
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setDetalle(null);
    setError(false);
    const db = getDb();
    (async () => {
      try {
        const [priv, meds, temps] = await Promise.all([
          getDoc(doc(db, "jugadores", jugador.id, "privado", "datos")),
          getDocs(collection(db, "jugadores", jugador.id, "mediciones")),
          getDocs(collection(db, "jugadores", jugador.id, "temporadas")),
        ]);
        const mediciones = meds.docs
          .map((d) => d.data() as Medicion)
          .sort((a, b) => (b.fecha?.toDate().getTime() ?? 0) - (a.fecha?.toDate().getTime() ?? 0));
        if (!vigente) return;
        setDetalle({
          privado: priv.exists() ? (priv.data() as Privado) : null,
          medicion: mediciones[0] ?? null,
          temporadas: temps.docs
            .map((d) => ({ anio: d.id, divisionId: String(d.data().divisionId ?? "") }))
            .sort((a, b) => b.anio.localeCompare(a.anio)),
        });
      } catch {
        if (vigente) setError(true);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [jugador.id]);

  // Cerrar con Escape
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [onCerrar]);

  const anios = edad(jugador.fechaNac);
  const p = detalle?.privado;
  const m = detalle?.medicion;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Ficha del jugador">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/30" />
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-cuba-blanco p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
              {jugador.divisionActual.toUpperCase()}
              {jugador.divisionActual === "mayores" &&
                ` · ${EQUIPOS_MAYORES.find((e) => e.id === jugador.equipoActual)?.nombre ?? "Sin equipo"}`}
            </p>
            <h2 className="text-2xl font-bold text-cuba-azul">
              {jugador.apellido}, {jugador.nombre}
            </h2>
            <p className="text-sm text-neutral-600">{textoPuesto(jugador)}</p>
          </div>
          <button onClick={onCerrar} className="rounded-md px-2 py-1 text-xl text-neutral-500 hover:bg-neutral-100" aria-label="Cerrar">
            ×
          </button>
        </div>

        <Seccion titulo="Datos básicos">
          <Dato etiqueta={jugador.tipoDocumento === "PAS" ? "Pasaporte" : "DNI"} valor={<span className="font-mono">{jugador.id}</span>} />
          <Dato etiqueta="Edad" valor={anios !== null ? `${anios} años` : null} />
          <Dato etiqueta="Fecha de nacimiento" valor={jugador.fechaNac.split("-").reverse().join("/")} />
          <Dato etiqueta="Referee" valor={jugador.esReferee ? "Sí" : "No"} />
        </Seccion>

        {error && <p className="mt-6 text-sm text-red-600">No se pudo cargar el resto de la ficha.</p>}
        {!detalle && !error && <p className="mt-6 text-sm text-neutral-500">Cargando…</p>}

        {detalle && (
          <>
            <Seccion titulo="Contacto y salud">
              <Dato etiqueta="Email" valor={p?.email} />
              <Dato etiqueta="Celular" valor={p?.celular} />
              <Dato
                etiqueta="Contacto de emergencia"
                valor={
                  p?.contactoEmergencia?.telefono
                    ? `${p.contactoEmergencia.nombre ?? ""} (${p.contactoEmergencia.vinculo ?? ""}) ${p.contactoEmergencia.telefono}`
                    : <span className="text-amber-700">Sin cargar</span>
                }
              />
              <Dato etiqueta="Obra social" valor={[p?.obraSocial?.nombre, p?.obraSocial?.numero].filter(Boolean).join(" · ")} />
            </Seccion>

            <Seccion titulo="Última medición">
              <Dato etiqueta="Peso" valor={m?.pesoKg ? `${m.pesoKg} kg` : null} />
              <Dato etiqueta="Estatura" valor={m?.estaturaM ? `${m.estaturaM.toFixed(2)} m` : null} />
              <Dato
                etiqueta="Origen"
                valor={m ? `${m.fuente ?? "—"}${m.fecha ? ` · ${m.fecha.toDate().toLocaleDateString("es-AR")}` : ""}` : null}
              />
            </Seccion>

            <Seccion titulo="Historial">
              <Dato
                etiqueta="Divisiones por temporada"
                valor={detalle.temporadas.map((t) => `${t.anio}: ${t.divisionId.toUpperCase()}`).join(" · ")}
              />
              <Dato etiqueta="Último fichaje UAR" valor={p?.ultimoFichajeUAR} />
              <Dato etiqueta="Cuenta en la app" valor={jugador.uid ? "Vinculada" : "Sin vincular"} />
            </Seccion>
          </>
        )}
      </aside>
    </div>
  );
}
