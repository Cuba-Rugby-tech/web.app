"use client";

import { useEffect, useState } from "react";

import { leerKpisConfirmacion } from "@/components/confirmaciones/datos";
import { kpisConfirmacion, sumarResumenes, type ResumenConfirmacion } from "@/lib/confirmaciones";
import { fechaLocal } from "@/lib/presentismo";

// KPIs de la confirmación de las familias (infantiles), de los totales precalculados al cerrar la asistencia.
export function KpisConfirmacion({ divisionId }: { divisionId: string }) {
  const [porMes, setPorMes] = useState<Record<string, ResumenConfirmacion[]> | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setPorMes(null);
    leerKpisConfirmacion(divisionId)
      .then((d) => vigente && setPorMes(d))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [divisionId]);

  if (error || !porMes) return null;
  const mes = fechaLocal().slice(0, 7);
  const delMes = porMes[mes] ?? [];
  const deTemporada = Object.values(porMes).flat();
  if (deTemporada.length === 0)
    return (
      <p className="mt-6 text-sm text-tenue">
        Confirmación de familias: todavía no hay partidos con la asistencia cerrada (pestaña Familias del Día de partido).
      </p>
    );

  const columna = (titulo: string, rs: ResumenConfirmacion[]) => {
    const r = sumarResumenes(rs);
    const k = kpisConfirmacion(r);
    return (
      <div>
        <p className="etiqueta text-tenue">
          {titulo} · {rs.length} {rs.length === 1 ? "partido" : "partidos"}
        </p>
        {rs.length === 0 ? (
          <p className="mt-2 text-sm text-tenue">Sin partidos cerrados.</p>
        ) : (
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div>
              <dt className="text-xs text-suave">Confirmados</dt>
              <dd className="text-2xl font-bold text-texto">{k.confirmados ?? "–"}%</dd>
            </div>
            <div>
              <dt className="text-xs text-suave">Respondieron</dt>
              <dd className="text-2xl font-bold text-texto">{k.respuesta ?? "–"}%</dd>
            </div>
            <div>
              <dt className="text-xs text-suave">Bajas último momento</dt>
              <dd className="text-2xl font-bold text-texto">
                {k.bajas}
                {k.pctBajas !== null && <span className="ml-1 text-sm font-normal text-suave">({k.pctBajas}% de los Sí)</span>}
              </dd>
            </div>
          </dl>
        )}
      </div>
    );
  };

  return (
    <section className="mt-6 rounded-2xl border border-borde bg-superficie p-4">
      <p className="etiqueta text-acento">Confirmación de familias</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {columna("Este mes", delMes)}
        {columna("Temporada", deTemporada)}
      </div>
    </section>
  );
}
