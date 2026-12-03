"use client";

import { collection, deleteField, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { getDb } from "@/lib/firebase/client";
import type { Jugador } from "@/lib/types";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Estado {
  uid: string | null; // cuenta vinculada
  habilitadas: string[]; // emails con invitación habilitada
}

// Acceso del jugador a la app (solo admin). Habilitar NO envía ningún mail (regla de oro):
// el admin le avisa al jugador en persona.
export function AccesoJugador({ jugador, emailFicha }: { jugador: Jugador; emailFicha?: string }) {
  const sesion = useAuth();
  const confirmar = useConfirmar();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [email, setEmail] = useState(emailFicha ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    const db = getDb();
    Promise.all([
      getDoc(doc(db, "jugadores", jugador.id)),
      getDocs(query(collection(db, "invitaciones"), where("jugadorId", "==", jugador.id))),
    ])
      .then(([j, inv]) => {
        if (!vigente) return;
        setEstado({
          uid: (j.data()?.uid as string | undefined) ?? null,
          habilitadas: inv.docs.filter((d) => d.data().habilitada === true).map((d) => d.id),
        });
      })
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [jugador.id]);

  async function habilitar() {
    if (sesion.estado !== "conSesion") return;
    const limpio = email.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(limpio)) return setError("Email inválido.");
    setError(null);
    setOcupado(true);
    try {
      const db = getDb();
      const existente = await getDoc(doc(db, "invitaciones", limpio));
      // Solo se bloquea si está habilitado en otro jugador; uno deshabilitado (acceso quitado
      // o invitación importada sin habilitar) se pasa a este jugador.
      if (existente.exists() && existente.data().jugadorId !== jugador.id && existente.data().habilitada === true) {
        throw new Error("ese email tiene el acceso habilitado en otro jugador; quitáselo primero");
      }
      const lote = writeBatch(db);
      lote.set(
        doc(db, "invitaciones", limpio),
        { jugadorId: jugador.id, habilitada: true, habilitadaPor: sesion.user.uid, habilitadaEl: serverTimestamp() },
      );
      await lote.commit();
      setEstado((e) => (e ? { ...e, habilitadas: [...new Set([...e.habilitadas, limpio])] } : e));
    } catch (e) {
      setError(`No se pudo habilitar: ${(e as Error).message}`);
    } finally {
      setOcupado(false);
    }
  }

  async function quitar() {
    if (!estado) return;
    const ok = await confirmar({
      titulo: "Quitar acceso",
      mensaje: <p>{jugador.nombre} {jugador.apellido} no va a poder entrar más a la app. Sus datos no se borran.</p>,
      confirmar: "Quitar acceso",
      peligro: true,
    });
    if (!ok) return;
    setError(null);
    setOcupado(true);
    try {
      const db = getDb();
      const lote = writeBatch(db);
      for (const e of estado.habilitadas) lote.set(doc(db, "invitaciones", e), { habilitada: false }, { merge: true });
      if (estado.uid) {
        lote.delete(doc(db, "users", estado.uid));
        lote.update(doc(db, "jugadores", jugador.id), { uid: deleteField() });
      }
      await lote.commit();
      setEstado({ uid: null, habilitadas: [] });
    } catch (e) {
      setError(`No se pudo quitar el acceso: ${(e as Error).message}`);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="mt-6">
      <h3 className="border-b border-borde pb-1 text-sm font-semibold text-acento">Acceso a la app</h3>
      {!estado && !error && <p className="mt-2 text-sm text-tenue">Cargando…</p>}

      {estado && (estado.uid || estado.habilitadas.length > 0) && (
        <div className="mt-2 space-y-2 text-sm">
          {estado.uid ? (
            <p className="text-green-300">✓ Cuenta vinculada: ya ingresó a la app.</p>
          ) : (
            <p className="text-amber-200">Habilitado, esperando el primer ingreso.</p>
          )}
          {estado.habilitadas.length > 0 && (
            <p className="text-suave [overflow-wrap:anywhere]">Entra con Google: {estado.habilitadas.join(", ")}</p>
          )}
          <button
            onClick={quitar}
            disabled={ocupado}
            className="rounded-lg border border-red-400/50 px-3 py-1.5 text-red-300 hover:bg-red-500/10 disabled:opacity-50"
          >
            Quitar acceso
          </button>
        </div>
      )}

      {estado && !estado.uid && estado.habilitadas.length === 0 && (
        <div className="mt-2">
          <p className="text-sm text-suave">Sin acceso. Email de la cuenta de Google con la que va a entrar:</p>
          <div className="mt-2 flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nombre@gmail.com"
              aria-label="Email de Google del jugador"
              className="min-w-0 flex-1 rounded-lg border border-borde px-2 py-1.5 text-sm"
            />
            <button
              onClick={habilitar}
              disabled={ocupado || !email.trim()}
              className="rounded-lg bg-acento px-3 py-1.5 text-sm font-semibold text-fondo disabled:opacity-40"
            >
              Habilitar acceso
            </button>
          </div>
          <p className="mt-1 text-xs text-tenue">No se envía ningún mail: avisale al jugador en persona.</p>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  );
}
