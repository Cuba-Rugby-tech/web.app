"use client";

import { doc, getDoc } from "firebase/firestore";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ingresarConGoogle, salir } from "@/components/auth/acciones";
import { useAuth } from "@/components/auth/AuthProvider";
import type { DivisionDoc } from "@/components/divisiones/useDivisiones";
import { darPresente, leerMiCheckin, type Checkin } from "@/components/presentismo/datos";
import { enReceso, esLibre } from "@/lib/calendario";
import { nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { entrenamientosDelDia, type Horario } from "@/lib/horarios";
import {
  encuestaValida,
  fechaLocal,
  idSesion,
  OPCIONES_ENCUESTA,
  preguntaEncuesta,
  sesionEnVentana,
  usaQR,
  ZONAS_CUERPO,
  type Encuesta,
} from "@/lib/presentismo";

// Página a la que lleva el QR del vestuario. El jugador da su propio presente (y responde la
// mini encuesta, en todos los entrenamientos). ⚠️ Regla de oro: no se envía nada a nadie.

type Estado =
  | { tipo: "cargando" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "sinQR"; divisionId: string }
  | { tipo: "sinSesion"; divisionId: string; hoy: Horario[] }
  | { tipo: "libre"; divisionId: string; motivo: string }
  | { tipo: "listo"; divisionId: string; horario: Horario; sesionId: string; checkin: Checkin | null };

function Caja({ children }: { children: React.ReactNode }) {
  return <div className="mt-6 rounded-2xl border border-borde bg-superficie p-6">{children}</div>;
}

export default function DarPresentePage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;

  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const [encuesta, setEncuesta] = useState<Encuesta | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ahora = new Date();
  const pregunta = preguntaEncuesta(ahora);

  useEffect(() => {
    if (!jugadorId) return;
    (async () => {
      try {
        const db = getDb();
        const j = await getDoc(doc(db, "jugadores", jugadorId));
        const divisionId = String(j.data()?.divisionActual ?? "");
        const d = await getDoc(doc(db, "divisiones", divisionId));
        const div = (d.data() ?? {}) as Partial<DivisionDoc>;
        if (!usaQR(divisionId, div.qr)) return setEstado({ tipo: "sinQR", divisionId });
        const momento = new Date();
        if (esLibre(div.diasLibres, fechaLocal(momento)))
          return setEstado({ tipo: "libre", divisionId, motivo: div.diasLibres?.[fechaLocal(momento)] ?? "" });
        if (enReceso(div.temporadas, fechaLocal(momento))) return setEstado({ tipo: "libre", divisionId, motivo: "Receso de temporada" });
        const horario = sesionEnVentana(div.horarios ?? [], momento);
        if (!horario)
          return setEstado({ tipo: "sinSesion", divisionId, hoy: entrenamientosDelDia(div.horarios ?? [], momento) });
        const sesionId = idSesion(divisionId, fechaLocal(momento), horario.hora);
        setEstado({ tipo: "listo", divisionId, horario, sesionId, checkin: await leerMiCheckin(sesionId, jugadorId) });
      } catch (e) {
        setEstado({ tipo: "error", mensaje: (e as Error).message });
      }
    })();
  }, [jugadorId]);

  async function confirmar() {
    if (estado.tipo !== "listo" || !jugadorId || sesion.estado !== "conSesion") return;
    setError(null);
    setEnviando(true);
    try {
      await darPresente({
        sesionId: estado.sesionId,
        jugadorId,
        divisionId: estado.divisionId,
        hora: estado.horario.hora,
        uid: sesion.user.uid,
        encuesta,
      });
      setEstado({ ...estado, checkin: await leerMiCheckin(estado.sesionId, jugadorId) });
    } catch (e) {
      setError(`No se pudo registrar: ${(e as Error).message}`);
    } finally {
      setEnviando(false);
    }
  }

  let contenido: React.ReactNode;
  if (sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando")) {
    contenido = <p className="mt-6 text-tenue">Cargando…</p>;
  } else if (sesion.estado === "sinSesion") {
    contenido = (
      <Caja>
        <p className="text-suave">Ingresá con tu cuenta de Google para dar el presente.</p>
        <button
          onClick={() => ingresarConGoogle().catch(() => setError("No se pudo ingresar. Probá de nuevo."))}
          className="mt-4 w-full rounded-xl bg-acento px-4 py-3 font-semibold text-fondo hover:bg-acento/90"
        >
          Ingresar con Google
        </button>
      </Caja>
    );
  } else if (!perfil) {
    contenido = (
      <Caja>
        <p className="text-amber-200">
          Tu cuenta ({sesion.user.email}) no tiene acceso. Pedile a tu staff que te habilite.
        </p>
        <button onClick={() => salir()} className="mt-4 w-full rounded-xl border border-borde px-4 py-2.5 text-suave">
          Probar con otra cuenta
        </button>
      </Caja>
    );
  } else if (!jugadorId) {
    contenido = (
      <Caja>
        <p className="text-suave">Esta página es para que los jugadores den el presente con el QR.</p>
        <Link href="/presentismo/" className="mt-4 inline-block text-acento underline">
          Ir a Presentismo
        </Link>
      </Caja>
    );
  } else if (estado.tipo === "cargando") {
    contenido = <p className="mt-6 text-tenue">Buscando el entrenamiento…</p>;
  } else if (estado.tipo === "error") {
    contenido = <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({estado.mensaje}).</p>;
  } else if (estado.tipo === "sinQR") {
    contenido = (
      <Caja>
        <p className="text-suave">En {nombreDivision(estado.divisionId)} el presente lo toma el staff.</p>
      </Caja>
    );
  } else if (estado.tipo === "libre") {
    contenido = (
      <Caja>
        <p className="text-texto">🌴 Hoy es día libre en {nombreDivision(estado.divisionId)}.</p>
        <p className="mt-2 text-sm text-suave">{estado.motivo ? `${estado.motivo}. ` : ""}No hay presente para dar.</p>
      </Caja>
    );
  } else if (estado.tipo === "sinSesion") {
    contenido = (
      <Caja>
        <p className="text-texto">No hay un entrenamiento de {nombreDivision(estado.divisionId)} ahora.</p>
        <p className="mt-2 text-sm text-suave">
          Podés dar el presente desde 1 hora antes hasta 2 horas después del inicio.
          {estado.hoy.length > 0 && ` Hoy: ${estado.hoy.map((h) => `${h.hora} (${h.lugar})`).join(", ")}.`}
        </p>
      </Caja>
    );
  } else if (estado.checkin) {
    const e = estado.checkin.encuesta && OPCIONES_ENCUESTA.find((o) => o.estado === estado.checkin?.encuesta?.estado);
    contenido = (
      <Caja>
        <p className="titulo text-3xl text-green-300">✓ Presente</p>
        <p className="mt-2 text-suave">
          {nombreDivision(estado.divisionId)} · {estado.horario.hora} · {estado.horario.lugar}
          {estado.checkin.momento && ` · registrado a las ${estado.checkin.momento.toDate().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`}
        </p>
        {e && (
          <p className="mt-2 text-sm text-suave">
            {e.emoji} {e.texto}
            {estado.checkin.encuesta?.zona && ` · ${estado.checkin.encuesta.zona}`}
          </p>
        )}
        <p className="mt-4 text-xs text-tenue">El staff lo confirma al revisar la lista.</p>
      </Caja>
    );
  } else {
    const ok = encuestaValida(encuesta, true);
    contenido = (
      <Caja>
        <p className="titulo text-3xl text-texto">{nombreDivision(estado.divisionId)}</p>
        <p className="etiqueta mt-1 text-acento">
          Hoy · {estado.horario.hora} · {estado.horario.lugar}
        </p>

        {pregunta && (
          <div className="mt-6">
            <p className="font-semibold text-texto">{pregunta}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {OPCIONES_ENCUESTA.map((o) => {
                const on = encuesta?.estado === o.estado;
                return (
                  <button
                    key={o.estado}
                    onClick={() => setEncuesta(o.estado === "bien" ? { estado: o.estado } : { estado: o.estado, zona: encuesta?.zona })}
                    aria-pressed={on}
                    className={`rounded-2xl border p-3 text-center transition ${on ? "border-acento bg-acento/20" : "border-borde hover:bg-superficie-alta"}`}
                  >
                    <span className="block text-4xl">{o.emoji}</span>
                    <span className="mt-1 block text-sm text-texto">{o.texto}</span>
                  </button>
                );
              })}
            </div>
            {encuesta && encuesta.estado !== "bien" && (
              <div className="mt-4">
                <p className="text-sm text-suave">¿Dónde?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ZONAS_CUERPO.map((z) => (
                    <button
                      key={z}
                      onClick={() => setEncuesta({ ...encuesta, zona: z })}
                      aria-pressed={encuesta.zona === z}
                      className={`rounded-full border px-3 py-1.5 text-sm ${encuesta.zona === z ? "border-acento bg-acento text-fondo" : "border-borde text-suave"}`}
                    >
                      {z}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          onClick={confirmar}
          disabled={!ok || enviando}
          className="etiqueta corte-angulo mt-6 w-full bg-acento px-5 py-4 text-lg text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          {enviando ? "Registrando…" : "Estoy presente"}
        </button>
      </Caja>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-8">
      <div className="flex items-center gap-3">
        <Image src="/brand/r360-icono.svg" alt="R-360" width={40} height={40} />
        <h1 className="titulo text-3xl text-texto">Dar el presente</h1>
      </div>
      {contenido}
      {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
    </main>
  );
}
