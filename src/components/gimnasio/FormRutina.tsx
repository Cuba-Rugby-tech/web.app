"use client";

import { useState } from "react";

import { BuscadorEjercicio } from "@/components/gimnasio/BuscadorEjercicio";
import { Opcion } from "@/components/lesiones/FormLesion";
import {
  BLOQUES_SUGERIDOS,
  estructura,
  GRUPOS_RUTINA,
  lunesDe,
  MAX_BLOQUE,
  MAX_EJERCICIOS,
  MAX_SEMANAS_PLAN,
  validarHasta,
  validarPlan,
  validarRutina,
  type Ejercicio,
  type Grupo,
  type GrupoRutina,
  type LineaRutina,
  type Rutina,
} from "@/lib/gimnasio";
import { DIAS } from "@/lib/horarios";
import { fechaLocal } from "@/lib/presentismo";

// Formulario de una rutina: nombre, para quién (todos / forwards / backs), días y ejercicios
// (series × repeticiones con carga en kg, en % del 1RM o sin carga), agrupados en bloques y superseries.
// Opcional (rutinas de división): plan de 2 a 8 semanas con series, reps y carga de cada semana.

type Carga = "kg" | "pct" | "int" | "sin";
type Unidad = "reps" | "seg" | "m";
interface Fila {
  ejercicioId: string;
  series: string;
  reps: string; // "8" o un rango "8-10"
  carga: Carga;
  valor: string;
  bloque: string;
  junto: boolean;
  unidad: Unidad;
  lado: boolean;
  pausa: string; // segundos
  pausaDoble: boolean;
  prog: Semana[]; // semanas 2 a N del plan (la 1 son los campos de arriba)
}
interface Semana {
  series: string;
  reps: string;
  valor: string;
}

const aFila = (l: LineaRutina): Fila => ({
  ejercicioId: l.ejercicioId,
  series: String(l.series),
  reps: l.repsMax ? `${l.reps}-${l.repsMax}` : String(l.reps),
  bloque: l.bloque ?? "",
  junto: !!l.junto,
  unidad: l.m ? "m" : l.seg ? "seg" : "reps",
  lado: !!l.lado,
  pausa: l.pausa ? String(l.pausa) : "",
  pausaDoble: !!l.pausaDoble,
  carga: l.pct != null ? "pct" : l.int != null ? "int" : l.kg != null ? "kg" : "sin",
  valor:
    l.pct != null
      ? String(l.pct)
      : l.int != null
        ? String(l.int)
        : l.kg != null
        ? String(l.kg).replace(".", ",")
        : "",
  prog: (l.prog ?? []).slice(1).map((w) => ({
    series: String(w.series),
    reps: String(w.reps),
    valor: w.carga == null ? "" : String(w.carga).replace(".", ","),
  })),
});
const filaNueva = (bloque = ""): Fila => ({
  ejercicioId: "",
  series: "3",
  reps: "8",
  carga: "kg",
  valor: "",
  bloque,
  junto: false,
  unidad: "reps",
  lado: false,
  pausa: "",
  pausaDoble: false,
  prog: [],
});
// Deja la fila con n semanas: las que faltan copian la última (o la semana 1)
const completar = (f: Fila, n: number | null | undefined): Fila => {
  if (!n) return f;
  const ultima = f.prog[f.prog.length - 1] ?? { series: f.series, reps: f.reps.split("-")[0], valor: f.valor };
  return { ...f, prog: Array.from({ length: n - 1 }, (_, k) => f.prog[k] ?? { ...ultima }) };
};
const numero = (t: string) =>
  t.trim() === "" ? NaN : Number(t.trim().replace(",", "."));

function aLinea(f: Fila, i: number, semanas: number | null = null): LineaRutina {
  const v = numero(f.valor);
  const [desde, hasta] = f.reps.split("-");
  const carga = (t: string) => (f.carga === "sin" ? null : numero(t));
  return {
    prog: semanas
      ? [
          { series: numero(f.series), reps: numero(desde), carga: carga(f.valor) },
          ...f.prog.slice(0, semanas - 1).map((w) => ({ series: numero(w.series), reps: numero(w.reps), carga: carga(w.valor) })),
        ]
      : null,
    ejercicioId: f.ejercicioId,
    series: numero(f.series),
    reps: numero(desde),
    repsMax: hasta === undefined ? null : numero(hasta),
    kg: f.carga === "kg" ? v : null,
    pct: f.carga === "pct" ? v : null,
    int: f.carga === "int" ? v : null,
    bloque: f.bloque.trim() || null,
    junto: i > 0 && f.junto,
    seg: f.unidad === "seg",
    m: f.unidad === "m",
    lado: f.lado,
    pausa: f.pausa.trim() && !f.pausaDoble ? numero(f.pausa) : null,
    pausaDoble: f.pausaDoble && f.unidad !== "reps",
  };
}

export function FormRutina({
  rutina,
  ejercicios,
  onGuardar,
  onCancelar,
  onBorrar,
  onCrearEjercicio,
  individual,
}: {
  rutina: Rutina | null;
  // Rutina individual: sin "Para" (siempre todos) y con vencimiento opcional
  individual?: { hasta: string | null };
  ejercicios: Ejercicio[];
  onGuardar: (
    d: Pick<Rutina, "nombre" | "grupo" | "dias" | "ejercicios" | "semanas" | "inicio">,
    hasta: string | null,
  ) => Promise<void>;
  onCancelar: () => void;
  onBorrar?: () => Promise<void>;
  // Crear un ejercicio desde el buscador (PF, Capitanía y admin); devuelve el id
  onCrearEjercicio?: (nombre: string, grupo: Grupo) => Promise<string>;
}) {
  const [nombre, setNombre] = useState(rutina?.nombre ?? "");
  const [grupo, setGrupo] = useState<GrupoRutina>(rutina?.grupo ?? "todos");
  const [dias, setDias] = useState<number[]>(rutina?.dias ?? []);
  const [hasta, setHasta] = useState(individual?.hasta ?? "");
  const [filas, setFilas] = useState<Fila[]>(
    rutina?.ejercicios.map((l) => completar(aFila(l), individual ? null : rutina.semanas)) ?? [filaNueva()],
  );
  const [semanas, setSemanas] = useState<number | null>(rutina?.semanas ?? null);
  const [inicio, setInicio] = useState(rutina?.inicio ?? lunesDe(fechaLocal()));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Fila nueva con el plan activo: las semanas 2 a N copian la 1
  const conPlan = (f: Fila): Fila => completar(f, semanas);

  // Cambia la cantidad de semanas: completa las nuevas copiando la última
  function cambiarSemanas(n: number | null) {
    setSemanas(n);
    if (!n) return;
    setFilas((fs) => fs.map((f) => completar(f, n)));
  }
  const cambiarSemana = (i: number, k: number, c: Partial<Semana>) =>
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, prog: f.prog.map((w, m) => (m === k ? { ...w, ...c } : w)) } : f)));

  const cambiar = (i: number, c: Partial<Fila>) =>
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...c } : f)));
  const mover = (i: number, d: -1 | 1) =>
    setFilas((fs) => {
      const n = [...fs];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  async function guardar() {
    const plan = individual ? null : semanas;
    const d = {
      nombre,
      grupo,
      dias,
      ejercicios: filas.map((f, i) => aLinea(f, i, plan)),
      semanas: plan,
      inicio: plan ? inicio : null,
    };
    const e = validarRutina(d, ejercicios) ?? validarPlan(d) ?? validarHasta(hasta || null);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(d, individual ? hasta || null : null);
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  const campo =
    "rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto [color-scheme:dark]";
  // Etiqueta de cada fila (A, B1, B2…) según las superseries
  const etiquetas: Record<number, string> = Object.fromEntries(
    estructura(filas.map((f, i) => ({ ...aLinea(f, i), bloque: null }))).flatMap((b) =>
      b.lineas.map((l) => [l.i, l.etiqueta]),
    ),
  );

  return (
    <div className="pb-8">
      <datalist id="bloques-gimnasio">
        {BLOQUES_SUGERIDOS.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
      <label className="mt-4 block text-sm text-suave">
        Nombre
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej.: Fuerza A · Tren inferior"
          maxLength={40}
          className={`mt-1 block w-full ${campo}`}
        />
      </label>

      {individual ? (
        <label className="mt-4 block text-sm text-suave">
          Vence el (opcional)
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className={`mt-1 block ${campo}`}
          />
        </label>
      ) : (
        <>
          <p className="mt-4 text-sm text-suave">Para</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {GRUPOS_RUTINA.map((g) => (
              <Opcion
                key={g.id}
                activo={grupo === g.id}
                onClick={() => setGrupo(g.id)}
              >
                {g.texto}
              </Opcion>
            ))}
          </div>
        </>
      )}

      <p className="mt-4 text-sm text-suave">Días (opcional)</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {DIAS.map((d, i) => (
          <Opcion
            key={d}
            activo={dias.includes(i + 1)}
            onClick={() =>
              setDias((ds) =>
                ds.includes(i + 1)
                  ? ds.filter((x) => x !== i + 1)
                  : [...ds, i + 1],
              )
            }
          >
            {d.slice(0, 3)}
          </Opcion>
        ))}
      </div>

      {!individual && (
        <>
          <p className="mt-4 text-sm text-suave">Plan en semanas (opcional)</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Opcion activo={!semanas} onClick={() => cambiarSemanas(null)}>
              Sin plan
            </Opcion>
            {Array.from({ length: MAX_SEMANAS_PLAN - 1 }, (_, k) => k + 2).map((n) => (
              <Opcion key={n} activo={semanas === n} onClick={() => cambiarSemanas(n)}>
                {n}
              </Opcion>
            ))}
          </div>
          {semanas && (
            <label className="mt-2 block text-sm text-suave">
              Empieza el lunes
              <input
                type="date"
                value={inicio}
                onChange={(e) => setInicio(e.target.value ? lunesDe(e.target.value) : "")}
                className={`mt-1 block ${campo}`}
              />
              <span className="mt-1 block text-xs text-tenue">
                Cada ejercicio lleva series, reps y carga de cada semana (la semana 1 es la de arriba). Los jugadores ven
                solo la semana en curso.
              </span>
            </label>
          )}
        </>
      )}

      <p className="mt-5 text-sm text-suave">Ejercicios</p>
      <ul className="mt-1 space-y-2">
        {filas.map((f, i) => (
          <li
            key={i}
            className={`rounded-xl border border-borde bg-superficie p-2 ${f.junto && i > 0 ? "-mt-1 ml-4 border-l-acento" : ""}`}
          >
            {(i === 0 || f.bloque !== filas[i - 1].bloque) && !f.junto && (
              <input
                aria-label={`Bloque ${i + 1}`}
                list="bloques-gimnasio"
                value={f.bloque}
                maxLength={MAX_BLOQUE}
                onChange={(e) => {
                  const viejo = f.bloque;
                  const nuevo = e.target.value;
                  // Renombra el bloque entero (las filas siguientes con el mismo nombre)
                  setFilas((fs) => {
                    let sigue = true;
                    return fs.map((x, j) => {
                      if (j < i) return x;
                      if (j > i && (!sigue || x.bloque !== viejo)) {
                        sigue = false;
                        return x;
                      }
                      return { ...x, bloque: nuevo };
                    });
                  });
                }}
                placeholder="Bloque (opcional): Entrada en calor, Fuerza…"
                className={`etiqueta mb-2 block w-full ${campo} text-acento`}
              />
            )}
            <div className="flex items-center gap-2">
              <span className="w-6 text-center text-xs font-semibold text-acento">
                {etiquetas[i]}
              </span>
              <BuscadorEjercicio
                etiqueta={`Ejercicio ${i + 1}`}
                ejercicios={ejercicios}
                valor={f.ejercicioId}
                onElegir={(id) => cambiar(i, { ejercicioId: id })}
                onCrear={onCrearEjercicio}
                className={campo}
              />
              <button
                type="button"
                disabled={i === 0}
                onClick={() => mover(i, -1)}
                aria-label="Subir"
                className="px-1 text-tenue disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === filas.length - 1}
                onClick={() => mover(i, 1)}
                aria-label="Bajar"
                className="px-1 text-tenue disabled:opacity-30"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilas((fs) =>
                    fs
                      .filter((_, j) => j !== i)
                      .map((x, j) => (j === 0 ? { ...x, junto: false } : x)),
                  )
                }
                aria-label="Quitar ejercicio"
                className="px-1 text-tenue hover:text-red-300"
              >
                ×
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 pl-7 text-sm text-suave">
              <input
                aria-label={`Series ${i + 1}`}
                inputMode="numeric"
                value={f.series}
                onChange={(e) => cambiar(i, { series: e.target.value })}
                className={`w-12 text-center ${campo}`}
              />
              ×
              <input
                aria-label={`Repeticiones ${i + 1}`}
                value={f.reps}
                onChange={(e) => cambiar(i, { reps: e.target.value.replace(/[^\d-]/g, "") })}
                title="Un número o un rango (8-10)"
                className={`w-16 text-center ${campo}`}
              />
              <select
                aria-label={`Unidad ${i + 1}`}
                value={f.unidad}
                onChange={(e) => {
                  const unidad = e.target.value as Unidad;
                  // Por metros va sin kg: pasa a "sin carga" (o queda el % de intensidad)
                  cambiar(i, {
                    unidad,
                    ...(unidad === "m" && (f.carga === "kg" || f.carga === "pct") ? { carga: "sin", valor: "" } : {}),
                    ...(unidad === "reps" ? { pausaDoble: false } : {}),
                  });
                }}
                className={campo}
              >
                <option value="reps">reps</option>
                <option value="seg">seg</option>
                <option value="m">metros</option>
              </select>
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={f.lado}
                  onChange={(e) => cambiar(i, { lado: e.target.checked })}
                  className="accent-acento"
                />
                por lado
              </label>
              <select
                aria-label={`Tipo de carga ${i + 1}`}
                value={f.carga}
                onChange={(e) =>
                  cambiar(i, { carga: e.target.value as Carga, valor: "" })
                }
                className={campo}
              >
                {f.unidad !== "m" && <option value="kg">kg</option>}
                {f.unidad !== "m" && (f.carga === "pct" ||
                  ejercicios.find((e) => e.id === f.ejercicioId)?.test) && (
                  <option value="pct">% del 1RM</option>
                )}
                <option value="int">% intensidad</option>
                <option value="sin">Sin carga</option>
              </select>
              {f.carga !== "sin" && (
                <input
                  aria-label={`Carga ${i + 1}`}
                  inputMode="decimal"
                  value={f.valor}
                  onChange={(e) => cambiar(i, { valor: e.target.value })}
                  placeholder={f.carga === "pct" ? "80" : f.carga === "int" ? "60" : "40"}
                  className={`w-16 text-center ${campo}`}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 pl-7 text-xs text-suave">
              Pausa
              <input
                aria-label={`Pausa ${i + 1}`}
                inputMode="numeric"
                value={f.pausaDoble ? "" : f.pausa}
                disabled={f.pausaDoble}
                onChange={(e) => cambiar(i, { pausa: e.target.value.replace(/\D/g, "") })}
                placeholder="—"
                className={`w-14 text-center ${campo} disabled:opacity-40`}
              />
              seg
              {f.unidad !== "reps" && (
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={f.pausaDoble}
                    onChange={(e) => cambiar(i, { pausaDoble: e.target.checked })}
                    className="accent-acento"
                  />
                  el doble de la pasada
                </label>
              )}
            </div>
            {semanas && !individual && (
              <div className="mt-2 space-y-1 pl-7 text-xs text-suave">
                {f.prog.slice(0, semanas - 1).map((w, k) => (
                  <div key={k} className="flex flex-wrap items-center gap-1.5">
                    <span className="w-10 text-tenue">Sem {k + 2}</span>
                    <input
                      aria-label={`Series ${i + 1} semana ${k + 2}`}
                      inputMode="numeric"
                      value={w.series}
                      onChange={(e) => cambiarSemana(i, k, { series: e.target.value })}
                      className={`w-10 text-center ${campo}`}
                    />
                    ×
                    <input
                      aria-label={`Repeticiones ${i + 1} semana ${k + 2}`}
                      inputMode="numeric"
                      value={w.reps}
                      onChange={(e) => cambiarSemana(i, k, { reps: e.target.value.replace(/\D/g, "") })}
                      className={`w-12 text-center ${campo}`}
                    />
                    {f.unidad === "reps" ? "" : f.unidad === "m" ? "m" : "seg"}
                    {f.carga !== "sin" && (
                      <>
                        <input
                          aria-label={`Carga ${i + 1} semana ${k + 2}`}
                          inputMode="decimal"
                          value={w.valor}
                          onChange={(e) => cambiarSemana(i, k, { valor: e.target.value })}
                          className={`w-14 text-center ${campo}`}
                        />
                        {f.carga === "kg" ? "kg" : "%"}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            {i > 0 && (
              <label className="mt-2 flex items-center gap-1.5 pl-7 text-xs text-suave">
                <input
                  type="checkbox"
                  checked={f.junto}
                  onChange={(e) =>
                    cambiar(i, {
                      junto: e.target.checked,
                      bloque: e.target.checked ? filas[i - 1].bloque : f.bloque,
                    })
                  }
                  className="accent-acento"
                />
                En superserie con el anterior
              </label>
            )}
          </li>
        ))}
      </ul>
      {filas.length < MAX_EJERCICIOS && (
        <div className="mt-2 flex gap-4">
          <button
            type="button"
            onClick={() => setFilas((fs) => [...fs, conPlan(filaNueva(fs[fs.length - 1]?.bloque ?? ""))])}
            className="text-sm text-acento hover:underline"
          >
            + Agregar ejercicio
          </button>
          <button
            type="button"
            onClick={() =>
              setFilas((fs) => {
                const usados = new Set(fs.map((f) => f.bloque));
                const libre = BLOQUES_SUGERIDOS.find((b) => !usados.has(b)) ?? `Bloque ${usados.size + 1}`;
                return [...fs, conPlan(filaNueva(libre))];
              })
            }
            className="text-sm text-acento hover:underline"
          >
            + Nuevo bloque
          </button>
        </div>
      )}
      <p className="mt-2 text-xs text-tenue">
        Repeticiones: un número o un rango (8-10). Con “seg” es tiempo (150 = 2′30″) y con “metros”, distancia (pasadas: elegí el
        ejercicio Pasadas, el % de intensidad y la pausa). La pausa es opcional. El % del 1RM se convierte en kg con el último test de Sentadilla o Press
        de banca de cada jugador.
      </p>

      {error && (
        <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          onClick={guardar}
          disabled={guardando}
          className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-60"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button
          onClick={onCancelar}
          className="rounded-xl px-4 py-2.5 text-suave hover:bg-superficie-alta"
        >
          Cancelar
        </button>
        {onBorrar && (
          <button
            onClick={onBorrar}
            className="ml-auto text-sm text-red-300 hover:underline"
          >
            Borrar rutina
          </button>
        )}
      </div>
    </div>
  );
}
