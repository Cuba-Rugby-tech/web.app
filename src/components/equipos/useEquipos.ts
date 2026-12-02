"use client";

import { collection, getDocs } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";

import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

export interface Equipo {
  id: string;
  divisionId: string;
  nombre: string;
  orden: number;
}

// Equipos de la temporada actual (temporadas/{anio}/equipos), agrupados por división y ordenados
export function useEquipos(habilitado = true) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);

  const recargar = useCallback(async () => {
    const snap = await getDocs(collection(getDb(), "temporadas", String(TEMPORADA_ACTUAL), "equipos"));
    setEquipos(
      snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Equipo, "id">) }))
        .sort((a, b) => a.divisionId.localeCompare(b.divisionId) || (a.orden ?? 99) - (b.orden ?? 99)),
    );
  }, []);

  useEffect(() => {
    if (habilitado) recargar().catch(() => setEquipos([]));
  }, [habilitado, recargar]);

  const deDivision = useCallback(
    (divisionId: string) => (equipos ?? []).filter((e) => e.divisionId === divisionId),
    [equipos],
  );
  const nombreEquipo = useCallback(
    (equipoId: string | null | undefined) => (equipoId ? (equipos ?? []).find((e) => e.id === equipoId)?.nombre : undefined),
    [equipos],
  );

  return { equipos, deDivision, nombreEquipo, recargar };
}
