"use client";

import { useEffect, useState } from "react";

import { leerAsistenciaJugador, type AsistenciaJugador } from "@/components/presentismo/datos";
import { mesAnterior, OBJETIVO_ASISTENCIA, pct } from "@/lib/kpis";
import { fechaLocal, mesDe } from "@/lib/presentismo";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const conteo = (m?: { sesiones?: number; presentes?: number }) => ({ sesiones: m?.sesiones ?? 0, presentes: m?.presentes ?? 0 });

// % de asistencia de un jugador (temporada y mes). La usan el Inicio del jugador y su ficha.
export function AsistenciaDelJugador({ jugadorId, compacta = false }: { jugadorId: string; compacta?: boolean }) {
  const [datos, setDatos] = useState<AsistenciaJugador | null | undefined>(undefined);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setDatos(undefined);
    leerAsistenciaJugador(jugadorId)
      .then((d) => vigente && setDatos(d))
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [jugadorId]);

  if (error) return <p className="mt-2 text-sm text-red-400">No se pudo cargar la asistencia.</p>;
  if (datos === undefined) return <p className="mt-2 text-sm text-tenue">Cargando…</p>;
  if (!datos || datos.sesiones === 0)
    return <p className="mt-2 text-sm text-suave">Todavía no hay listas tomadas esta temporada.</p>;

  const temporada = pct(datos)!;
  const mes = mesDe(fechaLocal());
  const delMes = conteo(datos.porMes[mes]);
  const anterior = conteo(datos.porMes[mesAnterior(mes)]);
  const pMes = pct(delMes);
  const pAnt = pct(anterior);
  const nombreMes = MESES[Number(mes.slice(5)) - 1];

  return (
    <div className={compacta ? "mt-2" : "mt-4"}>
      <div className="flex items-end justify-between gap-3">
        <p>
          <span className={`titulo ${compacta ? "text-3xl" : "text-6xl"} ${temporada >= OBJETIVO_ASISTENCIA ? "text-green-300" : "text-texto"}`}>
            {temporada}%
          </span>
          <span className="ml-2 text-sm text-suave">
            temporada · {datos.presentes} de {datos.sesiones}
          </span>
        </p>
      </div>
      <div className="relative mt-2 h-3 rounded bg-superficie-alta" title={`Objetivo ${OBJETIVO_ASISTENCIA}%`}>
        <span className="absolute inset-y-0 left-0 rounded-r bg-acento" style={{ width: `${temporada}%` }} />
        <span className="absolute -inset-y-1 w-0.5 bg-tenue" style={{ left: `${OBJETIVO_ASISTENCIA}%` }} aria-hidden="true" />
      </div>
      <p className="mt-1 text-xs text-tenue">La línea marca el objetivo ({OBJETIVO_ASISTENCIA}%).</p>

      <p className="mt-3 text-sm text-suave">
        {nombreMes[0].toUpperCase() + nombreMes.slice(1)}:{" "}
        {pMes === null ? (
          "sin listas todavía"
        ) : (
          <>
            <b className="text-texto">{pMes}%</b> ({delMes.presentes} de {delMes.sesiones})
            {pAnt !== null && (
              <span className={pMes > pAnt ? "text-green-300" : pMes < pAnt ? "text-red-300" : ""}>
                {" "}
                {pMes > pAnt ? "▲" : pMes < pAnt ? "▼" : "="} {pMes !== pAnt && `${Math.abs(pMes - pAnt)} pts`} vs. {MESES[(Number(mes.slice(5)) + 10) % 12]}
              </span>
            )}
          </>
        )}
      </p>
      {datos.justificados > 0 && (
        <p className="mt-1 text-xs text-tenue">
          Incluye {datos.justificados} {datos.justificados === 1 ? "ausencia justificada (cuenta" : "ausencias justificadas (cuentan"} como falta).
        </p>
      )}
    </div>
  );
}
