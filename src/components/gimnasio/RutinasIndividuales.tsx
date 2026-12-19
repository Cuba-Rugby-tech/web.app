"use client";

import { useCallback, useEffect, useState } from "react";

import { borrarIndividual, crearEjercicio, guardarIndividual, leerEjercicios, leerIndividuales } from "@/components/gimnasio/datos";
import { FormRutina } from "@/components/gimnasio/FormRutina";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { cargaGimnasio, catalogo, idEjercicio, textoLinea, vigente, type Ejercicio, type RutinaIndividual } from "@/lib/gimnasio";
import { DIAS } from "@/lib/horarios";
import { fechaLocal } from "@/lib/presentismo";
import { porDivision, type Jugador, type Perfil } from "@/lib/types";

// Rutinas individuales en la ficha (readaptación, trabajo extra). Las asignan PF, médico / kine,
// AT de la división, Capitanía y admin; el staff / manager de la división las consulta.
// El jugador las ve en Mi gimnasio (sin avisos: regla de oro, se le dice en persona).

export const veIndividuales = (p: Perfil | null) =>
  !!p && (cargaGimnasio(p) || p.rol === "medico" || porDivision(p.rol));

const fechaCorta = (f: string) => f.split("-").reverse().join("/");

export function RutinasIndividuales({ perfil, uid, jugador }: { perfil: Perfil; uid: string; jugador: Jugador }) {
  const puede =
    cargaGimnasio(perfil) ||
    perfil.rol === "medico" ||
    (perfil.rol === "at" && (perfil.divisiones ?? []).includes(jugador.divisionActual));
  const [rutinas, setRutinas] = useState<RutinaIndividual[] | null>(null);
  const [ejercicios, setEjercicios] = useState<Ejercicio[]>([]);
  const [abierta, setAbierta] = useState<RutinaIndividual | "nueva" | null>(null);
  const [error, setError] = useState(false);
  const confirmar = useConfirmar();
  const hoy = fechaLocal();

  const cargar = useCallback(() => {
    // Staff, manager y AT filtran por la división (lo exigen las reglas)
    const div = porDivision(perfil.rol) ? jugador.divisionActual : undefined;
    Promise.all([leerIndividuales(jugador.id, div), leerEjercicios()])
      .then(([rs, propios]) => {
        setRutinas(rs);
        setEjercicios(catalogo(propios));
      })
      .catch(() => setError(true));
  }, [perfil.rol, jugador.id, jugador.divisionActual]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) return <p className="mt-2 text-sm text-red-400">No se pudieron cargar las rutinas individuales.</p>;
  if (!rutinas) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;

  if (abierta)
    return (
      <FormRutina
        key={abierta === "nueva" ? "nueva" : abierta.id}
        rutina={abierta === "nueva" ? null : abierta}
        individual={{ hasta: abierta === "nueva" ? null : abierta.hasta }}
        ejercicios={ejercicios}
        onCrearEjercicio={
          cargaGimnasio(perfil)
            ? async (nombre, grupo) => {
                await crearEjercicio(nombre, grupo, null, uid);
                setEjercicios(catalogo(await leerEjercicios()));
                return idEjercicio(nombre);
              }
            : undefined
        }
        onCancelar={() => setAbierta(null)}
        onGuardar={async (d, hasta) => {
          await guardarIndividual(abierta === "nueva" ? null : abierta.id, jugador, { ...d, grupo: "todos" }, hasta, uid);
          setAbierta(null);
          cargar();
        }}
        onBorrar={
          abierta === "nueva"
            ? undefined
            : async () => {
                const ok = await confirmar({
                  titulo: "Borrar rutina individual",
                  mensaje: `Se borra "${abierta.nombre}" de ${jugador.nombre} ${jugador.apellido}.`,
                  confirmar: "Borrar",
                  peligro: true,
                });
                if (!ok) return;
                await borrarIndividual(abierta.id);
                setAbierta(null);
                cargar();
              }
        }
      />
    );

  return (
    <div className="mt-2">
      {rutinas.length === 0 ? (
        <p className="text-sm text-suave">No tiene rutinas individuales.</p>
      ) : (
        <ul className="space-y-2">
          {rutinas.map((r) => (
            <li key={r.id} className="rounded-xl border border-borde bg-superficie p-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-texto">{r.nombre}</span>
                <span className={`text-xs ${vigente(r, hoy) ? "text-tenue" : "text-amber-300"}`}>
                  {r.hasta ? `${vigente(r, hoy) ? "Vence" : "Venció"} el ${fechaCorta(r.hasta)}` : "Sin vencimiento"}
                  {r.dias.length ? ` · ${r.dias.map((d) => DIAS[d - 1].slice(0, 3)).join(", ")}` : ""}
                </span>
              </div>
              <ul className="mt-1 text-suave">
                {r.ejercicios.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span className="truncate">{ejercicios.find((e) => e.id === l.ejercicioId)?.nombre ?? "Ejercicio"}</span>
                    <span className="shrink-0">{textoLinea(l)}</span>
                  </li>
                ))}
              </ul>
              {puede && (
                <button onClick={() => setAbierta(r)} className="mt-2 text-xs text-acento hover:underline">
                  Editar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {puede && (
        <button onClick={() => setAbierta("nueva")} className="mt-3 text-sm text-acento hover:underline">
          + Asignar rutina individual
        </button>
      )}
    </div>
  );
}
