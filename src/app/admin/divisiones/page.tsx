"use client";

import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  aplicarMigracion,
  planificarMigracion,
  planVacio,
  type PlanMigracion,
} from "@/components/divisiones/migrarEstructura";
import { HorariosDeDivision } from "@/components/divisiones/HorariosDeDivision";
import { ModulosDeDivision } from "@/components/divisiones/ModulosDeDivision";
import { TemporadaDeDivision } from "@/components/divisiones/TemporadaDeDivision";
import { QRDeDivision } from "@/components/divisiones/QRDeDivision";
import { GenerarAsistenciaJugadores } from "@/components/presentismo/GenerarAsistenciaJugadores";
import { useDivisiones } from "@/components/divisiones/useDivisiones";
import { copiarEquipos } from "@/components/equipos/datos";
import { useEquipos, type Equipo } from "@/components/equipos/useEquipos";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { DIVISIONES, EQUIPOS_INICIALES, nombreDivision, RAMAS, slug, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

// Constante para no crear un arreglo nuevo en cada render (el editor se reinicia si cambia)
const SIN_HORARIOS: never[] = [];
const SIN_TEMPORADAS = {};

const rutaDe = (anio: number, id: string) => doc(getDb(), "temporadas", String(anio), "equipos", id);
const ANIOS_EQUIPOS = [TEMPORADA_ACTUAL, TEMPORADA_ACTUAL + 1];

function EquiposDeDivision({
  divisionId,
  anio,
  equipos,
  soloLectura,
  onCambio,
}: {
  divisionId: string;
  anio: number;
  equipos: Equipo[];
  soloLectura: boolean; // equipos heredados del año anterior: primero hay que copiarlos
  onCambio: () => Promise<void>;
}) {
  const rutaEquipo = (id: string) => rutaDe(anio, id);
  const confirmar = useConfirmar();
  const [nuevo, setNuevo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function ejecutar(accion: () => Promise<unknown>) {
    setError(null);
    setOcupado(true);
    try {
      await accion();
      await onCambio();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  function agregar() {
    const nombre = nuevo.trim();
    if (!nombre) return;
    let id = `${divisionId}-${slug(nombre)}`;
    for (let i = 2; equipos.some((e) => e.id === id); i++) id = `${divisionId}-${slug(nombre)}-${i}`;
    const orden = Math.max(0, ...equipos.map((e) => e.orden ?? 0)) + 1;
    ejecutar(() => setDoc(rutaEquipo(id), { divisionId, nombre, orden })).then(() => setNuevo(""));
  }

  function renombrar(e: Equipo, nombre: string) {
    if (!nombre.trim() || nombre.trim() === e.nombre) return;
    ejecutar(() => updateDoc(rutaEquipo(e.id), { nombre: nombre.trim() }));
  }

  function mover(i: number, delta: -1 | 1) {
    const a = equipos[i];
    const b = equipos[i + delta];
    if (!a || !b) return;
    ejecutar(async () => {
      const batch = writeBatch(getDb());
      batch.update(rutaEquipo(a.id), { orden: b.orden ?? i + delta + 1 });
      batch.update(rutaEquipo(b.id), { orden: a.orden ?? i + 1 });
      await batch.commit();
    });
  }

  async function borrar(e: Equipo) {
    const ok = await confirmar({
      titulo: `Borrar ${e.nombre}`,
      mensaje: <p>Sus jugadores van a quedar &quot;Sin asignar&quot;.</p>,
      confirmar: "Borrar equipo",
      peligro: true,
    });
    if (!ok) return;
    ejecutar(() => deleteDoc(rutaEquipo(e.id)));
  }

  function crearIniciales() {
    const lista = EQUIPOS_INICIALES[divisionId] ?? [];
    ejecutar(async () => {
      const batch = writeBatch(getDb());
      for (const e of lista) batch.set(rutaEquipo(e.id), { divisionId, nombre: e.nombre, orden: e.orden });
      await batch.commit();
    });
  }

  if (soloLectura)
    return (
      <p className="text-sm text-suave">
        {equipos.length ? equipos.map((e) => e.nombre).join(" · ") : "Sin equipos."}{" "}
        <span className="text-tenue">({anio - 1})</span>
      </p>
    );

  return (
    <div>
      {equipos.length === 0 ? (
        <p className="text-sm text-tenue">
          Sin equipos.{" "}
          {EQUIPOS_INICIALES[divisionId] && (
            <button onClick={crearIniciales} disabled={ocupado} className="text-acento underline">
              Crear {EQUIPOS_INICIALES[divisionId].map((e) => e.nombre).join(", ")}
            </button>
          )}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {equipos.map((e, i) => (
            <li key={e.id} className="flex items-center gap-2">
              <input
                defaultValue={e.nombre}
                onBlur={(ev) => renombrar(e, ev.target.value)}
                onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
                disabled={ocupado}
                aria-label={`Nombre del equipo ${e.nombre}`}
                className="min-w-0 flex-1 rounded-lg border border-borde px-2 py-1 text-sm"
              />
              <button
                onClick={() => mover(i, -1)}
                disabled={ocupado || i === 0}
                aria-label="Subir"
                className="rounded-lg border border-borde px-2 py-1 text-xs text-suave disabled:opacity-30"
              >
                ↑
              </button>
              <button
                onClick={() => mover(i, 1)}
                disabled={ocupado || i === equipos.length - 1}
                aria-label="Bajar"
                className="rounded-lg border border-borde px-2 py-1 text-xs text-suave disabled:opacity-30"
              >
                ↓
              </button>
              <button
                onClick={() => borrar(e)}
                disabled={ocupado}
                aria-label={`Borrar ${e.nombre}`}
                className="rounded-lg border border-red-400/50 px-2 py-1 text-xs text-red-300 hover:bg-red-500/10"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <input
          value={nuevo}
          onChange={(e) => setNuevo(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && agregar()}
          placeholder="Nuevo equipo (ej.: M17 A)"
          className="min-w-0 flex-1 rounded-lg border border-borde px-2 py-1 text-sm"
        />
        <button
          onClick={agregar}
          disabled={ocupado || !nuevo.trim()}
          className="rounded-lg bg-acento px-3 py-1 text-sm font-semibold text-fondo disabled:opacity-40"
        >
          Agregar
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}

function Migracion() {
  const confirmar = useConfirmar();
  const [plan, setPlan] = useState<PlanMigracion | null>(null);
  const [estado, setEstado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function revisar() {
    setError(null);
    setEstado("Revisando…");
    try {
      setPlan(await planificarMigracion());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEstado(null);
    }
  }

  async function aplicar() {
    if (!plan) return;
    const ok = await confirmar({
      titulo: "Aplicar nueva estructura",
      mensaje: (
        <>
          <p>Se van a actualizar los datos reales de la base.</p>
          <p className="text-acento">No se envía ninguna comunicación.</p>
        </>
      ),
      confirmar: "Aplicar",
    });
    if (!ok) return;
    setError(null);
    try {
      const total = await aplicarMigracion(plan, (h, t) => setEstado(`Aplicando… ${h} de ${t}`));
      setEstado(`Listo: ${total} escrituras.`);
      setPlan(await planificarMigracion());
    } catch (e) {
      setError(`No se pudo completar: ${(e as Error).message}. Podés volver a revisar y aplicar (es seguro repetirlo).`);
    }
  }

  const porDivision = (plan?.jugadores ?? []).reduce<Record<string, number>>((acc, j) => {
    acc[j.a] = (acc[j.a] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section className="mt-10 rounded-2xl border border-acento/40 bg-superficie p-5">
      <h2 className="titulo text-xl text-texto">Aplicar nueva estructura</h2>
      <p className="mt-1 text-sm text-suave">
        Pasa los datos cargados con las categorías UAR (Mayores, M22…) a las divisiones del club. Primero revisá qué cambia.
      </p>
      {!plan ? (
        <button onClick={revisar} disabled={!!estado} className="mt-4 rounded-xl border border-acento px-4 py-2 text-sm font-semibold text-acento">
          Revisar cambios
        </button>
      ) : planVacio(plan) ? (
        <p className="mt-4 rounded-xl bg-green-500/15 p-3 text-sm text-green-200">✓ La estructura ya está actualizada.</p>
      ) : (
        <div className="mt-4 space-y-3 text-sm">
          <ul className="space-y-1 text-suave">
            <li>
              <b className="text-texto">{plan.jugadores.length}</b> jugadores cambian de división:{" "}
              {Object.entries(porDivision)
                .map(([d, n]) => `${n} a ${nombreDivision(d)}`)
                .join(" · ")}
              . Se guarda su categoría UAR.
            </li>
            <li>
              <b className="text-texto">{plan.jugadores.filter((j) => j.equipoA).length}</b> conservan su equipo
              (Primera, Intermedia, Pre…).
            </li>
            <li>
              <b className="text-texto">{plan.equiposCrear.length}</b> equipos nuevos:{" "}
              {plan.equiposCrear.map((e) => e.nombre).join(", ") || "—"}
            </li>
            <li>
              <b className="text-texto">{plan.usuarios.length}</b> usuarios de staff y{" "}
              <b className="text-texto">{plan.autorizaciones.length}</b> autorizaciones actualizan sus divisiones.
            </li>
            <li>
              Se borran divisiones viejas: {plan.divisionesBorrar.join(", ") || "—"} · equipos viejos:{" "}
              {plan.equiposBorrar.length}
            </li>
          </ul>
          <button
            onClick={aplicar}
            disabled={!!estado && estado.startsWith("Aplicando")}
            className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
          >
            Aplicar cambios
          </button>
        </div>
      )}
      {estado && <p className="mt-3 text-sm text-amber-300">{estado}</p>}
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    </section>
  );
}

// Equipos por año: pasan solos del año anterior; se pueden copiar antes (año próximo) o rehacer
function CopiaEquipos({
  anio,
  setAnio,
  heredado,
  onCambio,
}: {
  anio: number;
  setAnio: (a: number) => void;
  heredado: boolean;
  onCambio: () => Promise<void>;
}) {
  const confirmar = useConfirmar();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copiar() {
    if (
      !heredado &&
      !(await confirmar({
        titulo: `¿Rehacer los equipos ${anio}?`,
        mensaje: `Se borran los equipos ${anio} y se copian de nuevo los de ${anio - 1}. Los cambios que hiciste en ${anio} se pierden.`,
        confirmar: "Rehacer",
        peligro: true,
      }))
    )
      return;
    setError(null);
    setOcupado(true);
    try {
      await copiarEquipos(anio - 1, anio, true);
      await onCambio();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-borde bg-superficie p-3 text-sm">
      <span className="etiqueta text-tenue">Equipos de</span>
      {ANIOS_EQUIPOS.map((a) => (
        <button
          key={a}
          onClick={() => setAnio(a)}
          className={`rounded-lg px-3 py-1 font-semibold ${a === anio ? "bg-acento text-fondo" : "border border-borde text-suave"}`}
        >
          {a}
        </button>
      ))}
      <span className="flex-1 text-tenue">
        {heredado ? `Todavía usa los de ${anio - 1}: se copian solos el 1/1.` : "Se copiaron del año anterior; podés editarlos."}
      </span>
      <button onClick={copiar} disabled={ocupado} className="rounded-lg border border-borde px-3 py-1 text-acento disabled:opacity-40">
        {heredado ? `Copiar ahora de ${anio - 1}` : `Rehacer desde ${anio - 1}`}
      </button>
      {error && <p className="w-full text-xs text-red-400">{error}</p>}
    </div>
  );
}

export default function DivisionesPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const puedeEditar = perfil?.rol === "admin" || perfil?.rol === "coordinacion";
  const [anio, setAnio] = useState(TEMPORADA_ACTUAL);
  const { equipos, deDivision, recargar, heredado } = useEquipos(puedeEditar, anio);
  const { divisiones } = useDivisiones(puedeEditar);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Divisiones</h1>
        <p className="etiqueta mt-1 text-acento">Temporada {TEMPORADA_ACTUAL}</p>
        {puedeEditar && <CopiaEquipos anio={anio} setAnio={setAnio} heredado={heredado} onCambio={recargar} />}

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puedeEditar ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta página es para admins y Capitanía. <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
          </p>
        ) : !equipos ? (
          <p className="mt-6 text-tenue">Cargando equipos…</p>
        ) : (
          <>
            {RAMAS.map((rama) => (
              <section key={rama.id} className="mt-8">
                <h2 className="etiqueta text-tenue">{rama.nombre}</h2>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  {DIVISIONES.filter((d) => rama.divisiones.includes(d.id)).map((d) => (
                    <article key={d.id} className="rounded-2xl border border-borde bg-superficie p-5">
                      <h3 className="titulo text-2xl text-texto">{d.nombre}</h3>
                      <p className="etiqueta mt-1 mb-3 text-tenue">Equipos {anio}</p>
                      <EquiposDeDivision
                        divisionId={d.id}
                        anio={anio}
                        equipos={deDivision(d.id)}
                        soloLectura={heredado}
                        onCambio={recargar}
                      />
                      <p className="etiqueta mt-6 mb-3 text-tenue">Entrenamientos</p>
                      {divisiones?.[d.id] ? (
                        <>
                          <HorariosDeDivision divisionId={d.id} horarios={divisiones[d.id].horarios ?? SIN_HORARIOS} />
                          <p className="etiqueta mt-6 mb-2 text-tenue">Inicio y fin de temporada</p>
                          <TemporadaDeDivision divisionId={d.id} temporadas={divisiones[d.id].temporadas ?? SIN_TEMPORADAS} />
                          <p className="etiqueta mt-6 mb-2 text-tenue">Presente por QR</p>
                          <QRDeDivision divisionId={d.id} qr={divisiones[d.id].qr} editable={perfil?.rol === "admin"} />
                          <p className="etiqueta mt-6 mb-2 text-tenue">Qué ve el jugador</p>
                          <ModulosDeDivision divisionId={d.id} modulos={divisiones[d.id].modulosJugador} />
                        </>
                      ) : (
                        <p className="text-sm text-tenue">
                          {divisiones ? "Primero aplicá la nueva estructura (abajo)." : "Cargando…"}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))}

            {perfil?.rol === "admin" && <GenerarAsistenciaJugadores />}
            {perfil?.rol === "admin" && <Migracion />}
          </>
        )}
      </main>
    </div>
  );
}
