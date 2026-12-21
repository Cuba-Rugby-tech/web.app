"use client";

import { collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useEquipos } from "@/components/equipos/useEquipos";
import { aMedicionMes, PesoDelJugador, type MedicionGuardada } from "@/components/mediciones/PesoDelJugador";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { MiFoto } from "@/components/perfil/MiFoto";
import { leerControles } from "@/components/nutricion/datos";
import { nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { conControles } from "@/lib/mediciones";
import type { ControlAntropometrico } from "@/lib/nutricion";
import { iniciales, textoPuesto } from "@/lib/plantel";
import type { Jugador } from "@/lib/types";

// Mis datos: el jugador carga su foto (selfie o imagen), ve sus datos y su peso/altura, y edita su celular y su contacto de emergencia.
// ⚠️ Regla de oro: guardar no le envía nada a nadie. Autorizado por los admins (12/2026).

interface Contacto {
  nombre: string;
  vinculo: string;
  telefono: string;
}
interface Privado {
  email?: string;
  celular?: string;
  obraSocial?: { nombre?: string; numero?: string };
  contactoEmergencia?: Partial<Contacto>;
}

const TELEFONO = /^[+0-9 ()-]{0,25}$/; // igual que telefonoValido() en firestore.rules

function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="min-w-0 py-1.5">
      <dt className="text-xs uppercase tracking-wide text-tenue">{etiqueta}</dt>
      <dd className="text-sm text-texto [overflow-wrap:anywhere]">{valor || "—"}</dd>
    </div>
  );
}

function Campo({
  etiqueta,
  valor,
  onCambio,
  tipo = "text",
  max,
  placeholder,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  tipo?: "text" | "tel";
  max: number;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="text-xs uppercase tracking-wide text-tenue">{etiqueta}</span>
      <input
        type={tipo}
        inputMode={tipo === "tel" ? "tel" : undefined}
        value={valor}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => onCambio(e.target.value)}
        className="mt-1 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-texto"
      />
    </label>
  );
}

export default function MisDatosPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const { nombreEquipo, deDivision } = useEquipos(!!jugadorId);

  const [jugador, setJugador] = useState<Jugador | null>(null);
  const [privado, setPrivado] = useState<Privado | null>(null);
  const [mediciones, setMediciones] = useState<MedicionGuardada[]>([]);
  const [controles, setControles] = useState<ControlAntropometrico[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [celular, setCelular] = useState("");
  const [contacto, setContacto] = useState<Contacto>({ nombre: "", vinculo: "", telefono: "" });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    if (!jugadorId) return;
    const db = getDb();
    Promise.all([
      getDoc(doc(db, "jugadores", jugadorId)),
      getDoc(doc(db, "jugadores", jugadorId, "privado", "datos")),
      getDocs(collection(db, "jugadores", jugadorId, "mediciones")),
      leerControles(jugadorId),
    ])
      .then(([j, p, m, cs]) => {
        setJugador(j.exists() ? ({ id: j.id, ...j.data() } as Jugador) : null);
        const priv = (p.exists() ? p.data() : {}) as Privado;
        setPrivado(priv);
        setCelular(priv.celular ?? "");
        setContacto({
          nombre: priv.contactoEmergencia?.nombre ?? "",
          vinculo: priv.contactoEmergencia?.vinculo ?? "",
          telefono: priv.contactoEmergencia?.telefono ?? "",
        });
        setMediciones(m.docs.map((d) => d.data() as MedicionGuardada));
        setControles(cs);
      })
      .catch((e) => setError((e as Error).message));
  }, [jugadorId]);

  const cambiado =
    !!privado &&
    (celular !== (privado.celular ?? "") ||
      contacto.nombre !== (privado.contactoEmergencia?.nombre ?? "") ||
      contacto.vinculo !== (privado.contactoEmergencia?.vinculo ?? "") ||
      contacto.telefono !== (privado.contactoEmergencia?.telefono ?? ""));

  async function guardar() {
    if (!jugadorId || !privado) return;
    const c = celular.trim();
    const ce = { nombre: contacto.nombre.trim(), vinculo: contacto.vinculo.trim(), telefono: contacto.telefono.trim() };
    if (!TELEFONO.test(c) || !TELEFONO.test(ce.telefono)) {
      setMensaje("Los teléfonos solo pueden tener números, espacios, +, ( ) y guiones.");
      return;
    }
    setGuardando(true);
    setMensaje(null);
    try {
      const cambioCelular = c !== (privado.celular ?? "");
      await updateDoc(doc(getDb(), "jugadores", jugadorId, "privado", "datos"), {
        celular: c,
        contactoEmergencia: ce,
        ...(cambioCelular ? { celularPropio: true } : {}),
      });
      setPrivado({ ...privado, celular: c, contactoEmergencia: ce });
      setCelular(c);
      setContacto(ce);
      setMensaje("✓ Guardado");
    } catch (e) {
      setMensaje(`No se pudo guardar: ${(e as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
        <h1 className="titulo text-4xl text-texto">Mis datos</h1>
        <p className="etiqueta mt-1 text-acento">Tu información en R-360</p>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !jugadorId ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para jugadores.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : error ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudieron cargar tus datos ({error}).</p>
        ) : !jugador || !privado ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <>
            {/* Foto de perfil: selfie o imagen (solo él la sube o la borra; también está en Mi cuenta) */}
            <MiFoto jugadorId={jugador.id} iniciales={iniciales(jugador)} />
            <section className="mt-3 rounded-2xl border border-borde bg-superficie p-4">
              <h2 className="etiqueta text-tenue">Datos básicos</h2>
              <dl className="mt-2 grid grid-cols-2 gap-x-4">
                <Dato etiqueta="Apellido y nombre" valor={`${jugador.apellido}, ${jugador.nombre}`} />
                <Dato
                  etiqueta={jugador.tipoDocumento === "PAS" ? "Pasaporte" : "DNI"}
                  valor={<span className="font-mono">{jugador.id}</span>}
                />
                <Dato etiqueta="Fecha de nacimiento" valor={jugador.fechaNac?.split("-").reverse().join("/")} />
                <Dato etiqueta="División" valor={nombreDivision(jugador.divisionActual)} />
                {deDivision(jugador.divisionActual).length > 0 && (
                  <Dato etiqueta="Equipo" valor={nombreEquipo(jugador.equipoActual) ?? "Sin asignar"} />
                )}
                <Dato etiqueta="Puesto" valor={textoPuesto(jugador)} />
                <Dato etiqueta="Email" valor={privado.email} />
                <Dato
                  etiqueta="Obra social"
                  valor={[privado.obraSocial?.nombre, privado.obraSocial?.numero].filter(Boolean).join(" · ")}
                />
              </dl>
              <p className="mt-2 text-xs text-tenue">Estos datos vienen de la UAR. Si hay un error, avisale al staff.</p>
            </section>

            <section className="mt-4 rounded-2xl border border-borde bg-superficie p-4">
              <h2 className="etiqueta text-tenue">Contacto</h2>
              <div className="mt-3 space-y-3">
                <Campo etiqueta="Mi celular" tipo="tel" valor={celular} onCambio={setCelular} max={25} placeholder="11 5555-5555" />
                <p className="pt-2 text-sm font-semibold text-texto">Contacto de emergencia</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Campo etiqueta="Nombre" valor={contacto.nombre} onCambio={(v) => setContacto({ ...contacto, nombre: v })} max={60} />
                  <Campo
                    etiqueta="Vínculo"
                    valor={contacto.vinculo}
                    onCambio={(v) => setContacto({ ...contacto, vinculo: v })}
                    max={30}
                    placeholder="Madre, padre, pareja…"
                  />
                </div>
                <Campo
                  etiqueta="Teléfono"
                  tipo="tel"
                  valor={contacto.telefono}
                  onCambio={(v) => setContacto({ ...contacto, telefono: v })}
                  max={25}
                />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button
                  onClick={guardar}
                  disabled={!cambiado || guardando}
                  className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
                >
                  {guardando ? "Guardando…" : "Guardar"}
                </button>
                {mensaje && (
                  <span className={`text-sm ${mensaje.startsWith("✓") ? "text-green-300" : "text-red-300"}`}>{mensaje}</span>
                )}
              </div>
              <p className="mt-2 text-xs text-tenue">
                Los ve el staff de tu división, Capitanía y el cuerpo médico, para una emergencia. No se te envía nada.
              </p>
            </section>

            <section className="mt-4 rounded-2xl border border-borde bg-superficie p-4">
              <h2 className="etiqueta text-tenue">Peso y altura</h2>
              <PesoDelJugador mediciones={conControles(mediciones.map(aMedicionMes), controles)} soloUltimo />
              <p className="mt-2 text-xs text-tenue">
                Los cargás vos o la nutricionista en el consultorio.{" "}
                <Link href="/nutricion/" className="text-acento underline">
                  Ver en Mi nutrición
                </Link>
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
