"use client";

import { useEffect, useMemo, useState } from "react";

import type { DivisionDoc } from "@/components/divisiones/useDivisiones";
import { asignarPlantilla, borrarPlantilla, guardarPlantilla, leerResumenMes } from "@/components/entrenamientos/datos";
import { bloqueNuevo, EditorBloques, ListaBloques } from "@/components/entrenamientos/EditorBloques";
import { Opcion } from "@/components/lesiones/FormLesion";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { deFecha } from "@/lib/calendario";
import {
  DIAS_ASIGNAR,
  editaPlantilla,
  MAX_NOMBRE_PLANTILLA,
  nombreCategoria,
  resumenPlan,
  sesionesProximas,
  totalMinutos,
  validarPlantilla,
  type BloquePlan,
  type EjercicioCampo,
  type PlantillaPlan,
  type SesionDivision,
} from "@/lib/entrenamientos";
import { nombreDivision } from "@/lib/estructura";
import { fechaLocal } from "@/lib/presentismo";
import type { Perfil } from "@/lib/types";

// Plantillas de plan: se arman una vez y se asignan a sesiones de una o varias divisiones (se copian).

const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const textoFecha = (f: string) => {
  const d = deFecha(f);
  return `${DIAS_CORTOS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

function Panel({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);
  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-black/60" />
      <aside className="relative h-full w-full max-w-2xl overflow-y-auto bg-panel p-6 pb-12">
        <div className="flex items-start justify-between gap-3">
          <h2 className="titulo text-2xl text-texto">{titulo}</h2>
          <button onClick={onCerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
            ×
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export function Plantillas({
  perfil,
  uid,
  plantillas,
  biblioteca,
  divisiones,
  asignables,
  onCambio,
}: {
  perfil: Perfil;
  uid: string;
  plantillas: PlantillaPlan[] | null;
  biblioteca: EjercicioCampo[];
  divisiones: Record<string, DivisionDoc>;
  asignables: string[]; // divisiones donde puede cargar planes
  onCambio: () => void;
}) {
  const [editando, setEditando] = useState<PlantillaPlan | "nueva" | null>(null);
  const [viendo, setViendo] = useState<PlantillaPlan | null>(null);
  const [asignando, setAsignando] = useState<PlantillaPlan | null>(null);
  const arma = asignables.length > 0;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-suave">Armá un plan una vez y asignalo a los entrenamientos de tus divisiones.</p>
        {arma && (
          <button onClick={() => setEditando("nueva")} className="etiqueta corte-angulo bg-acento px-4 py-2 text-fondo hover:bg-acento/90">
            + Nueva plantilla
          </button>
        )}
      </div>

      {!plantillas ? (
        <p className="mt-6 text-tenue">Cargando…</p>
      ) : plantillas.length === 0 ? (
        <p className="mt-4 text-sm text-suave">Todavía no hay plantillas.</p>
      ) : (
        <ul className="mt-4 divide-y divide-borde rounded-2xl border border-borde bg-superficie">
          {plantillas.map((t) => {
            const r = resumenPlan(t.bloques);
            const propia = editaPlantilla(perfil, uid, t);
            return (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <button onClick={() => (propia ? setEditando(t) : setViendo(t))} className="min-w-0 text-left">
                  <span className="font-semibold text-texto">{t.nombre}</span>
                  {t.creadoPor === uid && <span className="ml-2 text-xs text-acento">Tuya</span>}
                  <span className="block text-xs text-tenue">
                    {t.bloques.length} bloque{t.bloques.length === 1 ? "" : "s"} · {totalMinutos(r)}′ ·{" "}
                    {Object.keys(r.minutos)
                      .map((c) => nombreCategoria(c))
                      .join(", ")}
                  </span>
                </button>
                {arma && (
                  <button onClick={() => setAsignando(t)} className="shrink-0 rounded-full bg-acento px-3 py-1 text-xs text-fondo hover:bg-acento/90">
                    Asignar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editando && (
        <EditorPlantilla
          plantilla={editando === "nueva" ? null : editando}
          biblioteca={biblioteca}
          uid={uid}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            onCambio();
          }}
        />
      )}

      {viendo && (
        <Panel titulo={viendo.nombre} onCerrar={() => setViendo(null)}>
          <ListaBloques bloques={viendo.bloques} biblioteca={biblioteca} />
        </Panel>
      )}

      {asignando && (
        <AsignarPlantilla
          plantilla={asignando}
          divisiones={divisiones}
          asignables={asignables}
          uid={uid}
          onCerrar={() => setAsignando(null)}
          onAsignado={() => {
            setAsignando(null);
            onCambio();
          }}
        />
      )}
    </>
  );
}

function EditorPlantilla({
  plantilla,
  biblioteca,
  uid,
  onCerrar,
  onGuardado,
}: {
  plantilla: PlantillaPlan | null;
  biblioteca: EjercicioCampo[];
  uid: string;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [nombre, setNombre] = useState(plantilla?.nombre ?? "");
  const [bloques, setBloques] = useState<BloquePlan[]>(plantilla ? plantilla.bloques.map((b) => ({ ...b })) : [bloqueNuevo()]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const confirmar = useConfirmar();
  const resumen = resumenPlan(bloques.filter((b) => b.minutos > 0));

  async function guardar() {
    const e = validarPlantilla(nombre, bloques);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await guardarPlantilla(plantilla?.id ?? null, nombre, bloques, uid);
      onGuardado();
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  async function borrar() {
    if (!plantilla) return;
    const ok = await confirmar({
      titulo: "Borrar plantilla",
      mensaje: `Se borra "${plantilla.nombre}". Los planes que ya asignaste no cambian.`,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    try {
      await borrarPlantilla(plantilla.id);
      onGuardado();
    } catch (x) {
      setError(`No se pudo borrar: ${(x as Error).message}`);
    }
  }

  return (
    <Panel titulo={plantilla ? "Editar plantilla" : "Nueva plantilla"} onCerrar={onCerrar}>
      <label className="mt-4 block text-sm text-suave">
        Nombre
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={MAX_NOMBRE_PLANTILLA}
          placeholder="Ej.: Defensa en línea · semana 1"
          className="mt-1 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-texto"
        />
      </label>
      <EditorBloques bloques={bloques} setBloques={setBloques} biblioteca={biblioteca} />
      {bloques.length > 0 && (
        <p className="mt-4 text-sm text-suave">
          <b className="text-texto">Total: {totalMinutos(resumen)}′</b>
          {" · "}
          {Object.entries(resumen.minutos)
            .map(([c, n]) => `${nombreCategoria(c)} ${n}′`)
            .join(" · ")}
        </p>
      )}
      {plantilla && <p className="mt-2 text-xs text-tenue">Los cambios no tocan los planes que ya asignaste.</p>}
      {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={guardar}
          disabled={guardando}
          className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          {guardando ? "Guardando…" : "Guardar plantilla"}
        </button>
        <button onClick={onCerrar} className="text-sm text-suave hover:underline">
          Cancelar
        </button>
        {plantilla && (
          <button onClick={borrar} className="ml-auto text-sm text-red-300 hover:underline">
            Borrar
          </button>
        )}
      </div>
    </Panel>
  );
}

function AsignarPlantilla({
  plantilla,
  divisiones,
  asignables,
  uid,
  onCerrar,
  onAsignado,
}: {
  plantilla: PlantillaPlan;
  divisiones: Record<string, DivisionDoc>;
  asignables: string[];
  uid: string;
  onCerrar: () => void;
  onAsignado: () => void;
}) {
  const hoy = fechaLocal();
  const [elegidas, setElegidas] = useState<string[]>(asignables.length === 1 ? asignables : []);
  const [conPlan, setConPlan] = useState<Set<string>>(new Set());
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const confirmar = useConfirmar();

  const sesiones = useMemo(
    () =>
      sesionesProximas(
        elegidas.map((id) => ({
          id,
          horarios: divisiones[id]?.horarios ?? [],
          libres: divisiones[id]?.diasLibres,
          temporadas: divisiones[id]?.temporadas,
        })),
        hoy,
      ),
    [elegidas, divisiones, hoy],
  );

  // Qué sesiones ya tienen plan (resumen del mes de cada división)
  const clave = elegidas.join(",");
  useEffect(() => {
    const ids = clave ? clave.split(",") : [];
    const meses = [...new Set(sesiones.map((s) => s.fecha.slice(0, 7)))];
    let vigente = true;
    Promise.all(ids.flatMap((d) => meses.map((m) => leerResumenMes(d, m).catch(() => ({})))))
      .then((rs) => vigente && setConPlan(new Set(rs.flatMap((r) => Object.keys(r)))))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [clave, sesiones]);

  const alternar = (id: string) =>
    setMarcadas((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const dias: [string, SesionDivision[]][] = [];
  for (const s of sesiones) {
    const ult = dias.at(-1);
    if (ult && ult[0] === s.fecha) ult[1].push(s);
    else dias.push([s.fecha, [s]]);
  }
  const elegidasSesiones = sesiones.filter((s) => marcadas.has(s.id));
  const pisa = elegidasSesiones.filter((s) => conPlan.has(s.id)).length;

  async function asignar() {
    if (!elegidasSesiones.length) return setError("Marcá al menos un entrenamiento.");
    if (pisa) {
      const ok = await confirmar({
        titulo: "Reemplazar planes",
        mensaje: `${pisa} de los entrenamientos marcados ya tienen plan. Se reemplazan por "${plantilla.nombre}".`,
        confirmar: "Reemplazar",
        peligro: true,
      });
      if (!ok) return;
    }
    setError(null);
    setGuardando(true);
    try {
      await asignarPlantilla(plantilla.bloques, elegidasSesiones, uid);
      onAsignado();
    } catch (x) {
      setError(`No se pudo asignar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  return (
    <Panel titulo="Asignar plantilla" onCerrar={onCerrar}>
      <p className="mt-1 text-sm text-acento">{plantilla.nombre}</p>

      <p className="etiqueta mt-5 text-xs text-tenue">Divisiones</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {asignables.map((id) => (
          <Opcion
            key={id}
            activo={elegidas.includes(id)}
            onClick={() => {
              setElegidas((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));
              setMarcadas((m) => new Set([...m].filter((s) => !s.startsWith(`${id}_`))));
            }}
          >
            {nombreDivision(id)}
          </Opcion>
        ))}
      </div>

      <p className="etiqueta mt-5 text-xs text-tenue">Entrenamientos · próximos {DIAS_ASIGNAR} días</p>
      {elegidas.length === 0 ? (
        <p className="mt-2 text-sm text-suave">Elegí una o más divisiones.</p>
      ) : sesiones.length === 0 ? (
        <p className="mt-2 text-sm text-suave">No hay entrenamientos en los próximos {DIAS_ASIGNAR} días.</p>
      ) : (
        <ul className="mt-2 divide-y divide-borde rounded-2xl border border-borde bg-superficie">
          {dias.map(([fecha, lista]) => (
            <li key={fecha} className="px-4 py-2">
              <p className="text-xs text-tenue">{textoFecha(fecha)}</p>
              {lista.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-center gap-3 py-1 text-sm text-texto">
                  <input type="checkbox" checked={marcadas.has(s.id)} onChange={() => alternar(s.id)} className="accent-acento" />
                  <span>
                    {s.hora} · {nombreDivision(s.divisionId)}
                    <span className="text-tenue"> · {s.lugar}</span>
                  </span>
                  {conPlan.has(s.id) && <span className="ml-auto text-xs text-amber-300">Ya tiene plan</span>}
                </label>
              ))}
            </li>
          ))}
        </ul>
      )}

      {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={asignar}
          disabled={guardando || elegidasSesiones.length === 0}
          className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          {guardando ? "Asignando…" : `Asignar a ${elegidasSesiones.length}`}
        </button>
        <button onClick={onCerrar} className="text-sm text-suave hover:underline">
          Cancelar
        </button>
      </div>
    </Panel>
  );
}
