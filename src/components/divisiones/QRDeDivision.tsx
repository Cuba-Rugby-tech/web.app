"use client";

import { doc, updateDoc } from "firebase/firestore";
import { useState } from "react";

import { getDb } from "@/lib/firebase/client";
import { usaQR } from "@/lib/presentismo";

// Presente por QR en la división (solo admin lo cambia; ver usaQR para el valor por defecto)
export function QRDeDivision({ divisionId, qr, editable }: { divisionId: string; qr?: boolean; editable: boolean }) {
  const [activo, setActivo] = useState(usaQR(divisionId, qr));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cambiar(valor: boolean) {
    setGuardando(true);
    setError(null);
    try {
      await updateDoc(doc(getDb(), "divisiones", divisionId), { qr: valor });
      setActivo(valor);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <label className="flex items-center gap-2 text-sm text-texto">
        <input
          type="checkbox"
          checked={activo}
          disabled={!editable || guardando}
          onChange={(e) => cambiar(e.target.checked)}
          className="h-4 w-4 accent-acento"
        />
        Los jugadores dan el presente con el QR
      </label>
      {!editable && <p className="mt-1 text-xs text-tenue">Lo cambia un admin.</p>}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
