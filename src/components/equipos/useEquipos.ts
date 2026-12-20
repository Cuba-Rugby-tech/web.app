"use client";

import { collection, getDocs } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";

import { nombreCompletoEquipo } from "@/lib/equipos";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

export interface Equipo {
  id: string;
  divisionId: string;
  nombre: string; // como lo cargó el admin ("B")
  nombreCompleto: string; // para mostrar ("M22-B"; en Plantel, "Primera")
  orden: number;
}

const leer = (anio: number) => getDocs(collection(getDb(), "temporadas", String(anio), "equipos"));

// Equipos de una temporada (temporadas/{anio}/equipos), agrupados por división y ordenados.
// Si el año todavía no tiene equipos, muestra los del año anterior (heredado = true) hasta que se copien.
export function useEquipos(habilitado = true, anio: number = TEMPORADA_ACTUAL) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [heredado, setHeredado] = useState(false);

  const recargar = useCallback(async () => {
    let snap = await leer(anio);
    const vacio = snap.empty;
    if (vacio) snap = await leer(anio - 1);
    setHeredado(vacio && !snap.empty);
    setEquipos(
      snap.docs
        .map((d) => {
          const e = d.data() as Omit<Equipo, "id" | "nombreCompleto">;
          return { id: d.id, ...e, nombreCompleto: nombreCompletoEquipo(e.divisionId, e.nombre) };
        })
        .sort((a, b) => a.divisionId.localeCompare(b.divisionId) || (a.orden ?? 99) - (b.orden ?? 99)),
    );
  }, [anio]);

  useEffect(() => {
    if (habilitado) recargar().catch(() => setEquipos([]));
  }, [habilitado, recargar]);

  const deDivision = useCallback(
    (divisionId: string) => (equipos ?? []).filter((e) => e.divisionId === divisionId),
    [equipos],
  );
  const nombreEquipo = useCallback(
    (equipoId: string | null | undefined) => (equipoId ? (equipos ?? []).find((e) => e.id === equipoId)?.nombreCompleto : undefined),
    [equipos],
  );

  return { equipos, deDivision, nombreEquipo, recargar, heredado };
}
