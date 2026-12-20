"use client";

import { collection, doc, getDocs, query, where, writeBatch } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { useEquipos } from "@/components/equipos/useEquipos";
import { FichaJugador } from "@/components/plantel/FichaJugador";
import { agruparPorEquipo, registrarCambio, resumenPuestos, SIN_EQUIPO } from "@/lib/equipos";
import { DIVISIONES, RAMAS, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { filtrarJugadores, PRIMERA_LINEA, textoPuesto } from "@/lib/plantel";
import { esStaff, type Jugador } from "@/lib/types";

const MAX_POR_LOTE = 100;
const TIPO_ARRASTRE = "application/x-cuba-jugador";
const CLAVE_AUTOGUARDADO = "equipos.autoguardado";
const DEMORA_AUTOGUARDADO_MS = 1000;

export default function EquiposPage() {
  const sesion = useAuth();
  const confirmar = useConfirmar();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  // Divisiones que puede armar: admin y coordinación, todas; staff, las suyas
  const divisionesPermitidas = useMemo(
    () =>
      !perfil
        ? []
        : perfil.rol === "admin" || perfil.rol === "coordinacion"
          ? DIVISIONES
          : esStaff(perfil.rol)
            ? DIVISIONES.filter((d) => (perfil.divisiones ?? []).includes(d.id))
            : [],
    [perfil],
  );
  const puedeEditar = divisionesPermitidas.length > 0;
  const [division, setDivision] = useState("");
  useEffect(() => {
    if (!division && divisionesPermitidas.length) setDivision(divisionesPermitidas[0].id);
  }, [division, divisionesPermitidas]);
  const { deDivision, equipos } = useEquipos(puedeEditar);
  const columnas = useMemo(
    () => [{ id: SIN_EQUIPO, nombre: "Sin asignar" }, ...deDivision(division).map((e) => ({ id: e.id, nombre: e.nombreCompleto }))],
    [deDivision, division],
  );

  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [cambios, setCambios] = useState<Map<string, string | null>>(new Map());
  const [texto, setTexto] = useState("");
  const [puesto, setPuesto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ultimoGuardado, setUltimoGuardado] = useState<Date | null>(null);
  // Autoguardado activado por defecto; la preferencia se recuerda en este navegador
  const [autoguardado, setAutoguardado] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(CLAVE_AUTOGUARDADO) === "0") setAutoguardado(false);
    } catch {
      // sin almacenamiento local
    }
  }, []);
  const [seleccionado, setSeleccionado] = useState<Jugador | null>(null);
  const cerrarFicha = useCallback(() => setSeleccionado(null), []);

  const cargar = useCallback(async () => {
    if (!division) return;
    try {
      const snap = await getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "in", [division])));
      setJugadores(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) })).filter((j) => j.activo !== false),
      );
    } catch (e) {
      setMensaje({ tipo: "error", texto: `No se pudo cargar el plantel: ${(e as Error).message}` });
    }
  }, [division]);

  useEffect(() => {
    if (puedeEditar) {
      setJugadores(null);
      cargar();
    }
  }, [puedeEditar, cargar]);

  async function cambiarDivision(id: string) {
    if (
      cambios.size > 0 &&
      !(await confirmar({
        titulo: "Cambios sin guardar",
        mensaje: <p>Hay cambios sin guardar en esta división. Si cambiás de división se descartan.</p>,
        confirmar: "Descartar y cambiar",
        peligro: true,
      }))
    )
      return;
    setCambios(new Map());
    setDivision(id);
  }

  // Avisar si se intenta salir con cambios sin guardar
  useEffect(() => {
    if (cambios.size === 0) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [cambios.size]);

  const filtrados = useMemo(
    () => filtrarJugadores(jugadores ?? [], { division: "", puesto, texto }),
    [jugadores, puesto, texto],
  );
  const grupos = useMemo(
    () => agruparPorEquipo(filtrados, deDivision(division).map((e) => e.id), cambios),
    [filtrados, cambios, deDivision, division],
  );

  // Arrastrar y soltar (escritorio). En celular se usa el menú de cada tarjeta.
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [destinoActivo, setDestinoActivo] = useState<string | null>(null);

  function soltar(destino: string, e: React.DragEvent) {
    e.preventDefault();
    const id = e.dataTransfer.getData(TIPO_ARRASTRE);
    const j = jugadores?.find((x) => x.id === id);
    if (j) mover(j, destino);
    setArrastrando(null);
    setDestinoActivo(null);
  }

  function columna(col: { id: string; nombre: string }) {
    const lista = grupos[col.id] ?? [];
    const r = resumenPuestos(lista);
    const activo = destinoActivo === col.id;
    return (
      <section
        key={col.id}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(TIPO_ARRASTRE)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (destinoActivo !== col.id) setDestinoActivo(col.id);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDestinoActivo(null);
        }}
        onDrop={(e) => soltar(col.id, e)}
        className={`flex min-h-40 flex-col overflow-hidden rounded-2xl border bg-superficie transition ${
          activo ? "border-acento ring-2 ring-acento/50" : "border-borde"
        }`}
      >
        <header
          className={`border-b-2 px-3 py-2 ${col.id === SIN_EQUIPO ? "border-borde bg-superficie-alta" : "border-acento bg-cuba-azul"}`}
        >
          <p className="titulo text-texto">
            {col.nombre} · {lista.length}
          </p>
          <p className="text-xs text-suave">
            {r.forwards} forwards · {r.backs} backs{r.sinPuesto ? ` · ${r.sinPuesto} s/puesto` : ""}
          </p>
        </header>
        <ul className="flex-1 space-y-2 p-2">
          {lista.map((j) => {
            const cambiado = cambios.has(j.id);
            return (
              <li
                key={j.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(TIPO_ARRASTRE, j.id);
                  e.dataTransfer.effectAllowed = "move";
                  setArrastrando(j.id);
                }}
                onDragEnd={() => {
                  setArrastrando(null);
                  setDestinoActivo(null);
                }}
                className={`cursor-grab rounded-xl border bg-panel p-2 active:cursor-grabbing ${
                  arrastrando === j.id ? "opacity-40" : ""
                } ${cambiado ? "border-amber-400 ring-1 ring-amber-300/60" : "border-borde"}`}
              >
                <button onClick={() => setSeleccionado(j)} className="block w-full text-left">
                  <span className="block text-sm font-medium text-texto">
                    {j.apellido}, {j.nombre}
                  </span>
                  <span className="block text-xs text-tenue">{textoPuesto(j)}</span>
                </button>
                <select
                  value={col.id}
                  onChange={(e) => mover(j, e.target.value)}
                  className="mt-1 w-full rounded-lg border border-borde px-1 py-0.5 text-xs"
                  aria-label={`Equipo de ${j.apellido}`}
                >
                  {columnas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
          {lista.length === 0 && (
            <li className="rounded-xl border border-dashed border-borde p-4 text-center text-xs text-tenue">
              {arrastrando ? "Soltá aquí" : "Sin jugadores"}
            </li>
          )}
        </ul>
      </section>
    );
  }

  function mover(j: Jugador, destino: string) {
    setMensaje(null);
    setCambios((c) => registrarCambio(c, j, destino === SIN_EQUIPO ? null : destino));
  }

  const guardar = useCallback(async () => {
    const lote = new Map(cambios);
    if (lote.size === 0) return;
    setGuardando(true);
    setMensaje(null);
    try {
      const db = getDb();
      const temporada = String(TEMPORADA_ACTUAL);
      const lista = [...lote.entries()];
      for (let i = 0; i < lista.length; i += MAX_POR_LOTE / 2) {
        const batch = writeBatch(db);
        for (const [id, equipo] of lista.slice(i, i + MAX_POR_LOTE / 2)) {
          batch.update(doc(db, "jugadores", id), { equipoActual: equipo });
          // set con merge: al empezar el año la ficha de la temporada puede no existir todavía
          batch.set(doc(db, "jugadores", id, "temporadas", temporada), { divisionId: division, equipoId: equipo }, { merge: true });
        }
        await batch.commit();
      }
      // Aplicar lo guardado en memoria y quitar solo esos cambios (los nuevos siguen pendientes)
      setJugadores((js) => js?.map((j) => (lote.has(j.id) ? { ...j, equipoActual: lote.get(j.id) ?? null } : j)) ?? js);
      setCambios((c) => {
        const resto = new Map(c);
        for (const [id, equipo] of lote) if (resto.get(id) === equipo) resto.delete(id);
        return resto;
      });
      setUltimoGuardado(new Date());
      if (!autoguardado) setMensaje({ tipo: "ok", texto: `Guardado: ${lista.length} cambios de equipo.` });
    } catch (e) {
      setMensaje({ tipo: "error", texto: `No se pudo guardar: ${(e as Error).message}` });
      setAutoguardado(false); // ante un error, pasa a guardado manual para no reintentar sin fin
    } finally {
      setGuardando(false);
    }
  }, [cambios, autoguardado, division]);

  // Autoguardado: guarda 1 s después del último cambio
  useEffect(() => {
    if (!autoguardado || cambios.size === 0 || guardando) return;
    const t = setTimeout(guardar, DEMORA_AUTOGUARDADO_MS);
    return () => clearTimeout(t);
  }, [autoguardado, cambios, guardando, guardar]);

  function cambiarAutoguardado(valor: boolean) {
    setAutoguardado(valor);
    try {
      localStorage.setItem(CLAVE_AUTOGUARDADO, valor ? "1" : "0");
    } catch {
      // sin almacenamiento local: se mantiene solo en esta sesión
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Equipos</h1>
            <p className="etiqueta mt-1 text-acento">Temporada {TEMPORADA_ACTUAL}</p>
          </div>
          {puedeEditar && jugadores && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-suave">
                <input
                  type="checkbox"
                  role="switch"
                  checked={autoguardado}
                  onChange={(e) => cambiarAutoguardado(e.target.checked)}
                  className="peer sr-only"
                />
                <span className="relative h-6 w-11 rounded-full bg-superficie-alta transition peer-checked:bg-acento after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-texto after:transition peer-checked:after:translate-x-5" />
                Autoguardado
              </label>

              {autoguardado ? (
                <span className="min-w-28 text-sm" aria-live="polite">
                  {guardando || cambios.size > 0 ? (
                    <span className="text-amber-300">Guardando…</span>
                  ) : ultimoGuardado ? (
                    <span className="text-green-300">
                      ✓ Guardado {ultimoGuardado.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  ) : (
                    <span className="text-tenue">Sin cambios</span>
                  )}
                </span>
              ) : (
                <>
                  {cambios.size > 0 && (
                    <button
                      onClick={() => setCambios(new Map())}
                      disabled={guardando}
                      className="rounded-xl border border-borde px-3 py-2 text-sm text-suave hover:bg-superficie"
                    >
                      Descartar
                    </button>
                  )}
                  <button
                    onClick={guardar}
                    disabled={cambios.size === 0 || guardando}
                    className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-40"
                  >
                    {guardando ? "Guardando…" : `Guardar cambios (${cambios.size})`}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puedeEditar ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Los equipos los arman admins, Capitanía y el staff de cada división.{" "}
            <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
          </p>
        ) : !jugadores ? (
          <p className="mt-6 text-tenue">Cargando jugadores…</p>
        ) : (
          <>
            {mensaje && (
              <p className={`mt-4 rounded-xl p-3 text-sm ${mensaje.tipo === "ok" ? "bg-green-500/15 text-green-200" : "bg-red-500/15 text-red-300"}`}>
                {mensaje.texto}
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                type="search"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Buscar por apellido, nombre o DNI"
                aria-label="Buscar jugador"
                className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm"
              />
              <select
                value={puesto}
                onChange={(e) => setPuesto(e.target.value)}
                className="rounded-xl border border-borde bg-superficie px-3 py-2 text-sm"
                aria-label="Puesto"
              >
                <option value="">Todos los puestos</option>
                {Array.from({ length: 15 }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>
                    {i + 1}
                  </option>
                ))}
                <option value={PRIMERA_LINEA}>Primera línea (sin número)</option>
              </select>
            </div>

            {/* Selector de división */}
            <div className="mt-4 flex flex-wrap gap-2">
              {RAMAS.map((rama) => {
                const ds = divisionesPermitidas.filter((d) => rama.divisiones.includes(d.id));
                if (ds.length === 0) return null;
                return (
                  <span key={rama.id} className="flex flex-wrap items-center gap-2">
                    <span className="etiqueta ml-2 text-tenue">{rama.nombre}</span>
                    {ds.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => cambiarDivision(d.id)}
                        className={`etiqueta rounded-full border px-4 py-1.5 ${
                          division === d.id ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie"
                        }`}
                      >
                        {d.nombre}
                      </button>
                    ))}
                  </span>
                );
              })}
            </div>

            {equipos && deDivision(division).length === 0 && (
              <p className="mt-4 rounded-xl bg-amber-400/10 p-4 text-sm text-amber-200">
                Esta división todavía no tiene equipos.{" "}
                {perfil?.rol === "admin" || perfil?.rol === "coordinacion" ? (
                  <Link href="/admin/divisiones/" className="underline">
                    Crealos en Divisiones
                  </Link>
                ) : (
                  "Pedile a Capitanía que los cree."
                )}
              </p>
            )}

            <p className="mt-4 hidden text-xs text-tenue lg:block">
              Arrastrá a cada jugador hasta su equipo (o usá el menú de su tarjeta).
            </p>

            {/* "Sin asignar" a la izquierda; equipos a la derecha */}
            <div className="mt-3 grid gap-4 lg:grid-cols-[260px_1fr]">
              <div className="lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">
                {columna(columnas[0])}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {columnas.slice(1).map((c) => columna(c))}
              </div>
            </div>
          </>
        )}
      </main>
      {seleccionado && <FichaJugador jugador={seleccionado} onCerrar={cerrarFicha} />}
    </div>
  );
}
