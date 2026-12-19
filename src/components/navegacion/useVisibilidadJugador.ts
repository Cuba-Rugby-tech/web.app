"use client";

import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";

import { getDb } from "@/lib/firebase/client";
import { visibilidadJugador, type ModulosDivision, type Visibilidad } from "@/lib/modulos";
import type { Perfil } from "@/lib/types";

// Qué módulos ve el jugador según su división. Una lectura por sesión (se guarda en memoria entre pantallas).
// null = cargando o no es jugador.
const cache = new Map<string, Promise<Visibilidad>>();

async function leer(jugadorId: string): Promise<Visibilidad> {
  const j = await getDoc(doc(getDb(), "jugadores", jugadorId));
  const div = String(j.data()?.divisionActual ?? "");
  const d = div ? (await getDoc(doc(getDb(), "divisiones", div))).data() : undefined;
  return visibilidadJugador(div, d as { modulosJugador?: ModulosDivision; qr?: boolean } | undefined);
}

export function useVisibilidadJugador(perfil: Perfil | null): Visibilidad | null {
  const jugadorId = perfil?.rol === "jugador" ? perfil.jugadorId : undefined;
  const [vis, setVis] = useState<{ id: string; v: Visibilidad } | null>(null);

  useEffect(() => {
    if (!jugadorId) return;
    let p = cache.get(jugadorId);
    if (!p) {
      p = leer(jugadorId);
      cache.set(jugadorId, p);
      p.catch(() => cache.delete(jugadorId));
    }
    let vivo = true;
    // Si falla la lectura, se muestra todo (ocultar es solo visual)
    p.then((v) => vivo && setVis({ id: jugadorId, v })).catch(
      () => vivo && setVis({ id: jugadorId, v: { gimnasio: true, nutricion: true, tests: true, presente: true } }),
    );
    return () => {
      vivo = false;
    };
  }, [jugadorId]);

  return jugadorId && vis?.id === jugadorId ? vis.v : null;
}
