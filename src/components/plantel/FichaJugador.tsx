"use client";

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useEquipos } from "@/components/equipos/useEquipos";
import { EstadoDelJugador } from "@/components/disponibilidad/EstadoDelJugador";
import { LesionesDelJugador } from "@/components/lesiones/LesionesDelJugador";
import { PartidosDelJugador } from "@/components/partidos/PartidosDelJugador";
import { FotoJugador } from "@/components/perfil/FotoJugador";
import { AccesoJugador } from "@/components/plantel/AccesoJugador";
import { EditarJugador } from "@/components/plantel/EditarJugador";
import { TestsDelJugador } from "@/components/tests/TestsDelJugador";
import { aMedicionMes, PesoDelJugador } from "@/components/mediciones/PesoDelJugador";
import { leerControles } from "@/components/nutricion/datos";
import { GimnasioDelJugador } from "@/components/gimnasio/GimnasioDelJugador";
import { RutinasIndividuales, veIndividuales } from "@/components/gimnasio/RutinasIndividuales";
import { cargaGimnasio } from "@/lib/gimnasio";
import { AsistenciaDelJugador } from "@/components/presentismo/AsistenciaDelJugador";
import { CitasDelJugador } from "@/components/citas/CitasDelJugador";
import { gestionaCitas } from "@/lib/citas";
import { nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { veDisponibilidad } from "@/lib/lesiones";
import { conControles } from "@/lib/mediciones";
import type { ControlAntropometrico } from "@/lib/nutricion";
import { cargaPartidos } from "@/lib/partidos";
import { edad, iniciales, textoPuesto } from "@/lib/plantel";
import { porDivision, type Jugador } from "@/lib/types";
import { linkWhatsApp } from "@/lib/whatsapp";

interface Privado {
  email?: string;
  celular?: string;
  obraSocial?: { nombre?: string; numero?: string };
  contactoEmergencia?: { nombre?: string; telefono?: string; vinculo?: string };
  ultimoFichajeUAR?: string;
}

interface Medicion {
  mes?: string; // AAAA-MM (perfil mensual); la de BD.UAR no lo tiene
  pesoKg: number | null;
  estaturaM: number | null;
  fuente?: string;
  fecha?: { toDate: () => Date };
}

interface Detalle {
  privado: Privado | null;
  mediciones: Medicion[];
  controles: ControlAntropometrico[];
  temporadas: { anio: string; divisionId: string }[];
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="min-w-0 py-1.5">
      <dt className="text-xs uppercase tracking-wide text-tenue">{etiqueta}</dt>
      {/* Textos largos (emails, números) se cortan dentro de su columna */}
      <dd className="text-sm text-texto [overflow-wrap:anywhere]">{valor || "—"}</dd>
    </div>
  );
}

// Número + botón que abre WhatsApp (no envía nada: escribe una persona). Si el número no se puede armar, solo el texto.
function ConWhatsApp({ telefono }: { telefono: string }) {
  const link = linkWhatsApp(telefono);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {telefono}
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir WhatsApp con ${telefono}`}
          title="Abrir WhatsApp"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-borde text-acento hover:bg-superficie-alta"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-4.1-1.1L4 20z" />
            <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1a3.5 3.5 0 01-2-2l1-1-1-2L9 9.5z" />
          </svg>
        </a>
      )}
    </span>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">{titulo}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-x-4">{children}</dl>
    </section>
  );
}

export function FichaJugador({
  jugador,
  onCerrar,
  onApto,
  onEditado,
}: {
  jugador: Jugador;
  onCerrar: () => void;
  onApto?: (aptoHasta: string | null) => void;
  onEditado?: (jugador: Jugador) => void;
}) {
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [error, setError] = useState(false);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    let vigente = true;
    setDetalle(null);
    setError(false);
    const db = getDb();
    (async () => {
      try {
        const [priv, meds, controles, temps] = await Promise.all([
          // El preparador físico no ve los datos privados (contacto, obra social)
          getDoc(doc(db, "jugadores", jugador.id, "privado", "datos")).catch(() => null),
          // El asistente táctico no ve peso y altura
          getDocs(collection(db, "jugadores", jugador.id, "mediciones")).catch(() => ({ docs: [] })),
          // Peso y estatura actuales: controles de Nutrición (12/2026)
          leerControles(jugador.id).catch(() => []),
          // El preparador físico no ve el historial
          getDocs(collection(db, "jugadores", jugador.id, "temporadas")).catch(() => ({ docs: [] })),
        ]);
        const mediciones = meds.docs
          .map((d) => d.data() as Medicion)
          .sort((a, b) => (b.fecha?.toDate().getTime() ?? 0) - (a.fecha?.toDate().getTime() ?? 0));
        if (!vigente) return;
        setDetalle({
          privado: priv?.exists() ? (priv.data() as Privado) : null,
          mediciones,
          controles,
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

  const { deDivision, nombreEquipo } = useEquipos();
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const esAdmin = perfil?.rol === "admin";
  const esAT = perfil?.rol === "at"; // asistente táctico: datos básicos, asistencia, partidos, disponibilidad, lesiones (sin notas), tests y gimnasio
  const anios = edad(jugador.fechaNac);
  const p = detalle?.privado;
  const ce = p?.contactoEmergencia;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Ficha del jugador">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-panel p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <FotoJugador jugadorId={jugador.id} iniciales={iniciales(jugador)} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-tenue">
              {nombreDivision(jugador.divisionActual)}
              {deDivision(jugador.divisionActual).length > 0 && ` · ${nombreEquipo(jugador.equipoActual) ?? "Sin equipo"}`}
            </p>
            <h2 className="text-2xl font-bold text-acento">
              {jugador.apellido}, {jugador.nombre}
            </h2>
            <p className="text-sm text-tenue">{textoPuesto(jugador)}</p>
          </div>
          <button onClick={onCerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
            ×
          </button>
        </div>

        {/* Admin: editar la ficha completa */}
        {esAdmin && detalle && !editando && (
          <button
            onClick={() => setEditando(true)}
            className="mt-4 rounded-xl border border-borde px-3 py-1.5 text-sm text-acento hover:bg-superficie-alta"
          >
            Editar ficha
          </button>
        )}
        {esAdmin && detalle && editando && (
          <EditarJugador
            jugador={jugador}
            privado={detalle.privado}
            onCancelar={() => setEditando(false)}
            onGuardado={(j, priv) => {
              setDetalle((d) =>
                d && {
                  ...d,
                  privado: priv,
                  temporadas:
                    j.divisionActual !== jugador.divisionActual
                      ? [
                          { anio: String(TEMPORADA_ACTUAL), divisionId: j.divisionActual },
                          ...d.temporadas.filter((t) => t.anio !== String(TEMPORADA_ACTUAL)),
                        ]
                      : d.temporadas,
                },
              );
              setEditando(false);
              onEditado?.(j);
            }}
          />
        )}

        {/* Disponibilidad y apto médico (dato de salud) */}
        {perfil && veDisponibilidad(perfil) && sesion.estado === "conSesion" && (
          <EstadoDelJugador perfil={perfil} uid={sesion.user.uid} jugador={jugador} onApto={onApto} />
        )}

        <Seccion titulo="Datos básicos">
          <Dato etiqueta={jugador.tipoDocumento === "PAS" ? "Pasaporte" : "DNI"} valor={<span className="font-mono">{jugador.id}</span>} />
          <Dato etiqueta="Edad" valor={anios !== null ? `${anios} años` : null} />
          <Dato etiqueta="Fecha de nacimiento" valor={jugador.fechaNac.split("-").reverse().join("/")} />
          <Dato etiqueta="Categoría UAR" valor={jugador.categoriaUAR} />
          <Dato etiqueta="Referee" valor={jugador.esReferee ? "Sí" : "No"} />
        </Seccion>

        {/* Médico y preparador físico no ven el presentismo */}
        {perfil && perfil.rol !== "medico" && perfil.rol !== "preparador" && (
          <section className="mt-6">
            <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Asistencia</h3>
            <AsistenciaDelJugador jugadorId={jugador.id} compacta />
          </section>
        )}

        {(cargaPartidos(perfil) || esAT) && (
          <section className="mt-6">
            <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Partidos de la temporada</h3>
            <PartidosDelJugador jugadorId={jugador.id} divisionId={jugador.divisionActual} />
          </section>
        )}

        {perfil && perfil.rol !== "preparador" && <LesionesDelJugador perfil={perfil} jugadorId={jugador.id} />}

        {perfil && (
          <section className="mt-6">
            <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Tests físicos</h3>
            <TestsDelJugador jugadorId={jugador.id} divisionId={jugador.divisionActual} puestoNumero={jugador.puestoNumero ?? null} />
          </section>
        )}

        {(cargaGimnasio(perfil) || porDivision(perfil?.rol) || perfil?.rol === "medico") && (
          <section className="mt-6">
            <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Gimnasio</h3>
            <GimnasioDelJugador jugadorId={jugador.id} divisionId={jugador.divisionActual} />
          </section>
        )}

        {perfil && veIndividuales(perfil) && sesion.estado === "conSesion" && (
          <section className="mt-6">
            <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Rutinas individuales</h3>
            <RutinasIndividuales perfil={perfil} uid={sesion.user.uid} jugador={jugador} />
          </section>
        )}

        {perfil && gestionaCitas(perfil) && sesion.estado === "conSesion" && (
          <CitasDelJugador perfil={perfil} uid={sesion.user.uid} jugador={jugador} />
        )}

        {error && <p className="mt-6 text-sm text-red-400">No se pudo cargar el resto de la ficha.</p>}
        {!detalle && !error && <p className="mt-6 text-sm text-tenue">Cargando…</p>}

        {detalle && (
          <>
            {perfil?.rol !== "preparador" && !esAT && (
            <Seccion titulo="Contacto y salud">
              <Dato etiqueta="Email" valor={p?.email} />
              <Dato etiqueta="Celular" valor={p?.celular && <ConWhatsApp telefono={p.celular} />} />
              <Dato
                etiqueta="Contacto de emergencia"
                valor={ce?.nombre ? `${ce.nombre}${ce.vinculo ? ` (${ce.vinculo})` : ""}` : <span className="text-amber-300">Sin cargar</span>}
              />
              <Dato
                etiqueta="Celular de emergencia"
                valor={ce?.telefono ? <ConWhatsApp telefono={ce.telefono} /> : <span className="text-amber-300">Sin cargar</span>}
              />
              <Dato etiqueta="Obra social" valor={[p?.obraSocial?.nombre, p?.obraSocial?.numero].filter(Boolean).join(" · ")} />
            </Seccion>
            )}

            {!esAT && (
              <section className="mt-6">
                <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Peso y altura</h3>
                <PesoDelJugador mediciones={conControles(detalle.mediciones.map(aMedicionMes), detalle.controles)} />
              </section>
            )}

            {perfil?.rol !== "preparador" && (
            <Seccion titulo="Historial">
              <Dato
                etiqueta="Divisiones por temporada"
                valor={detalle.temporadas.map((t) => `${t.anio}: ${nombreDivision(t.divisionId)}`).join(" · ")}
              />
              <Dato etiqueta="Último fichaje UAR" valor={p?.ultimoFichajeUAR} />
              {!esAdmin && <Dato etiqueta="Cuenta en la app" valor={jugador.uid ? "Vinculada" : "Sin vincular"} />}
            </Seccion>
            )}

            {esAdmin && <AccesoJugador jugador={jugador} emailFicha={p?.email} />}
          </>
        )}
      </aside>
    </div>
  );
}
