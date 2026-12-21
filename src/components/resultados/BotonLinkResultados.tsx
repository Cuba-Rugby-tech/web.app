"use client";

import { useState } from "react";

import {
  asegurarResultados,
  cambiarLinkResultados,
  urlResultados,
  type ResultadosDelStaff,
} from "@/components/resultados/datos";
import { useConfirmar } from "@/components/ui/Confirmacion";
import type { Partido } from "@/lib/partidos";

// Genera (o actualiza) el link de RESULTADOS EN VIVO del día de la división y lo copia. Lo ven las familias sin
// login: marcador, reloj y anotaciones, sin nombres de jugadores. ⚠️ Regla de oro: la app no envía nada; el staff lo
// pega a mano.
export function BotonLinkResultados({
  divisionId,
  fecha,
  division,
  partidosDelDia,
  nombreEquipo,
  uid,
}: {
  divisionId: string;
  fecha: string;
  division: string;
  partidosDelDia: Partido[];
  nombreEquipo: (id: string | null | undefined) => string | undefined;
  uid: string;
}) {
  const confirmar = useConfirmar();
  const [estado, setEstado] = useState<"listo" | "ocupado" | "copiado" | "error">("listo");
  const [actual, setActual] = useState<ResultadosDelStaff | null>(null);

  async function mostrar(r: ResultadosDelStaff) {
    setActual(r);
    try {
      await navigator.clipboard.writeText(urlResultados(r.token));
      setEstado("copiado");
    } catch {
      setEstado("listo"); // se muestra el link para copiarlo a mano
    }
  }

  async function obtener() {
    setEstado("ocupado");
    try {
      await mostrar(await asegurarResultados(divisionId, fecha, division, partidosDelDia, nombreEquipo, uid));
    } catch {
      setEstado("error");
    }
  }

  async function cambiar() {
    if (!actual) return;
    const ok = await confirmar({
      titulo: "Cambiar el link de resultados",
      mensaje: <p>El link anterior deja de funcionar. Vas a tener que pasar el nuevo a mano.</p>,
      confirmar: "Cambiar link",
      peligro: true,
    });
    if (!ok) return;
    setEstado("ocupado");
    try {
      await mostrar(await cambiarLinkResultados(actual, divisionId, fecha, division, partidosDelDia, nombreEquipo, uid));
    } catch {
      setEstado("error");
    }
  }

  return (
    <>
      <button
        onClick={obtener}
        disabled={estado === "ocupado"}
        className="etiqueta corte-angulo mt-3 inline-block border border-acento px-4 py-2 text-acento hover:bg-acento/10 disabled:opacity-50"
      >
        {estado === "ocupado" ? "Generando…" : estado === "copiado" ? "Link copiado ✓" : "Link resultados"}
      </button>
      {actual && (
        <p className="mt-2 basis-full break-all text-xs text-tenue">
          {urlResultados(actual.token)} · resultados en vivo de {division} de ese día, sin nombres de jugadores. Pegalo a
          mano donde quieras.{" "}
          <button onClick={cambiar} className="text-acento hover:underline">
            Cambiar link
          </button>
        </p>
      )}
      {estado === "error" && <p className="mt-2 basis-full text-xs text-red-300">No se pudo generar el link.</p>}
    </>
  );
}
