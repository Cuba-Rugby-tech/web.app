"use client";

import { collection, getDocs } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";

import { getDb } from "@/lib/firebase/client";
import type { DiasLibres, TemporadasDivision } from "@/lib/calendario";
import type { Horario } from "@/lib/horarios";
import type { ModulosDivision } from "@/lib/modulos";

export interface DivisionDoc {
  id: string;
  nombre: string;
  orden: number;
  horarios?: Horario[];
  diasLibres?: DiasLibres; // { "AAAA-MM-DD": motivo } (calendario)
  temporadas?: TemporadasDivision; // { "AAAA": { inicio, fin } }: fuera del rango es receso
  qr?: boolean; // presente por QR (sin definir = valor por defecto, ver usaQR)
  modulosJugador?: ModulosDivision; // módulos que ve el jugador (sin definir = valor por defecto, ver moduloActivo)
}

// Documentos de divisiones/{id} (nombre, orden, horarios)
export function useDivisiones(habilitado = true) {
  const [divisiones, setDivisiones] = useState<Record<string, DivisionDoc> | null>(null);

  const recargar = useCallback(async () => {
    const snap = await getDocs(collection(getDb(), "divisiones"));
    setDivisiones(Object.fromEntries(snap.docs.map((d) => [d.id, { id: d.id, ...(d.data() as Omit<DivisionDoc, "id">) }])));
  }, []);

  useEffect(() => {
    if (habilitado) recargar().catch(() => setDivisiones({}));
  }, [habilitado, recargar]);

  return { divisiones, recargar };
}
