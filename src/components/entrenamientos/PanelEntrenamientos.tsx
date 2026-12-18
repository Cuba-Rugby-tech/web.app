"use client";

import { useEffect, useState } from "react";

import { leerEjerciciosCampo, leerResumenMes } from "@/components/entrenamientos/datos";
import { useDivisiones } from "@/components/divisiones/useDivisiones";
import { kpisEntrenamiento, nombreCategoria, sesionesDelMes, type KpisEntrenamiento } from "@/lib/entrenamientos";
import { nombreDivision } from "@/lib/estructura";
import { fechaLocal } from "@/lib/presentismo";

// KPIs de entrenamientos del mes por división: % de entrenamientos planificados (hasta hoy),
// minutos por categoría y ejercicios más usados. Lee el resumen precalculado (entrenamientoMes).

export function KpisDivision({ k, nombres }: { k: KpisEntrenamiento; nombres: Record<string, string> }) {
  const max = Math.max(1, ...k.minutos.map((m) => m.minutos));
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border border-borde bg-superficie p-4">
        <p className="etiqueta text-xs text-tenue">Planificados</p>
        <p className="titulo mt-1 text-4xl text-texto">{k.pct == null ? "—" : `${k.pct}%`}</p>
        <p className="mt-1 text-xs text-suave">
          {k.planificados} de {k.programados} entrenamientos del mes hasta hoy
        </p>
      </div>
      <div className="rounded-2xl border border-borde bg-superficie p-4">
        <p className="etiqueta text-xs text-tenue">Minutos por categoría</p>
        {k.minutos.length === 0 ? (
          <p className="mt-2 text-sm text-suave">Sin planes este mes.</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-xs">
            {k.minutos.map((m) => (
              <li key={m.categoria}>
                <div className="flex justify-between gap-2 text-suave">
                  <span className="truncate">{nombreCategoria(m.categoria)}</span>
                  <span className="shrink-0 text-texto">
                    {m.minutos}′ · {Math.round((m.minutos / k.total) * 100)}%
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 rounded-full bg-superficie-alta">
                  <div className="h-1.5 rounded-full bg-acento" style={{ width: `${(m.minutos / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded-2xl border border-borde bg-superficie p-4">
        <p className="etiqueta text-xs text-tenue">Ejercicios más usados</p>
        {k.masUsados.length === 0 ? (
          <p className="mt-2 text-sm text-suave">Todavía no hay ejercicios de la biblioteca en los planes.</p>
        ) : (
          <ol className="mt-2 space-y-1 text-sm">
            {k.masUsados.map((u) => (
              <li key={u.ejercicioId} className="flex justify-between gap-2">
                <span className="truncate text-texto">{nombres[u.ejercicioId] ?? "Ejercicio borrado"}</span>
                <span className="shrink-0 text-tenue">{u.veces}×</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

// Para el Inicio: una fila de KPIs por división (mes en curso)
export function PanelEntrenamientos({ divisiones }: { divisiones: string[] }) {
  const { divisiones: docs } = useDivisiones();
  const [datos, setDatos] = useState<{ kpis: Record<string, KpisEntrenamiento>; nombres: Record<string, string> } | null>(null);
  const [error, setError] = useState(false);
  const clave = divisiones.join(",");

  useEffect(() => {
    if (!docs) return;
    const hoy = fechaLocal();
    const mes = hoy.slice(0, 7);
    const ids = clave.split(",").filter(Boolean);
    Promise.all([Promise.all(ids.map((d) => leerResumenMes(d, mes))), leerEjerciciosCampo()])
      .then(([resumenes, ejercicios]) =>
        setDatos({
          kpis: Object.fromEntries(
            ids.map((d, i) => [
              d,
              kpisEntrenamiento(
                resumenes[i],
                sesionesDelMes(d, docs[d]?.horarios ?? [], docs[d]?.diasLibres, mes, hoy, docs[d]?.temporadas).map((s) => s.id),
              ),
            ]),
          ),
          nombres: Object.fromEntries(ejercicios.map((e) => [e.id, e.nombre])),
        }),
      )
      .catch(() => setError(true));
  }, [clave, docs]);

  if (error) return <p className="mt-3 text-sm text-red-400">No se pudieron cargar los entrenamientos.</p>;
  if (!datos) return <p className="mt-3 text-sm text-tenue">Cargando…</p>;
  return (
    <div className="mt-3 space-y-4">
      {divisiones.map((d) => (
        <div key={d}>
          {divisiones.length > 1 && <p className="etiqueta mb-2 text-xs text-suave">{nombreDivision(d)}</p>}
          <KpisDivision k={datos.kpis[d]} nombres={datos.nombres} />
        </div>
      ))}
    </div>
  );
}
