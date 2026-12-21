"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  actualizarLesion,
  borrarLesion,
  guardarNotas,
  leerLesiones,
  leerNotas,
  registrarLesion,
} from "@/components/lesiones/datos";
import { FormLesion, Opcion } from "@/components/lesiones/FormLesion";
import { ItemLesion } from "@/components/lesiones/ItemLesion";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { nombreDivision, vistaDe, VISTAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { CONTEXTOS, gestionaLesiones, ordenarLesiones, textoZona, ZONAS_CUERPO, type Contexto, type EstadoLesion, type Lesion, veNotasMedicas } from "@/lib/lesiones";
import { coincideJugador } from "@/lib/plantel";
import { porDivision, type Jugador, type Perfil } from "@/lib/types";

// Lesiones: las cargan y revisan el staff de la división, el médico / kine, coordinación y admin.
// ⚠️ Dato de salud (Ley 25.326). Regla de oro: no se envía nada a nadie.

type Filtro = "abiertas" | EstadoLesion | "todas";
const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "abiertas", texto: "Avisadas y activas" },
  { valor: "avisada", texto: "Avisadas" },
  { valor: "activa", texto: "Activas" },
  { valor: "alta", texto: "De alta" },
  { valor: "todas", texto: "Todas" },
];

type Panel =
  | { tipo: "elegir" }
  | { tipo: "nueva"; jugador: Jugador; zona?: string; contexto?: Contexto }
  | { tipo: "editar"; lesion: Lesion; notas: string };

const nombreDe = (j?: Jugador) => (j ? `${j.apellido}, ${j.nombre}` : "Jugador sin acceso o dado de baja");

async function leerJugadores(perfil: Perfil): Promise<Jugador[]> {
  const col = collection(getDb(), "jugadores");
  const q =
    porDivision(perfil.rol)
      ? query(col, where("divisionActual", "in", perfil.divisiones?.length ? perfil.divisiones : ["-"]))
      : query(col);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) })).filter((j) => j.activo !== false);
}

function ElegirJugador({ jugadores, onElegir }: { jugadores: Jugador[]; onElegir: (j: Jugador) => void }) {
  const [texto, setTexto] = useState("");
  const lista = texto.trim()
    ? jugadores.filter((j) => coincideJugador(j, texto)).slice(0, 30)
    : [];
  return (
    <div className="mt-4">
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar por apellido, nombre o DNI"
        className="w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
      />
      <ul className="mt-2 divide-y divide-borde">
        {lista.map((j) => (
          <li key={j.id}>
            <button onClick={() => onElegir(j)} className="w-full py-2 text-left text-sm hover:text-acento">
              <span className="text-texto">{nombreDe(j)}</span> <span className="text-tenue">· {nombreDivision(j.divisionActual)}</span>
            </button>
          </li>
        ))}
      </ul>
      {texto.trim() && lista.length === 0 && <p className="mt-2 text-sm text-tenue">Sin resultados.</p>}
    </div>
  );
}

export default function LesionesPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const sinNotas = !veNotasMedicas(perfil); // solo médico / kine y admin ven las notas médicas
  const edita = gestionaLesiones(perfil);
  const puede = edita || perfil?.rol === "at"; // el AT consulta las de su división, sin notas ni edición
  const confirmar = useConfirmar();

  const [jugadores, setJugadores] = useState<Map<string, Jugador> | null>(null);
  const [lesiones, setLesiones] = useState<Lesion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("abiertas");
  const [division, setDivision] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const deLaUrl = useRef(false);

  const cargar = useCallback(async () => {
    if (!perfil) return;
    try {
      const [js, ls] = await Promise.all([leerJugadores(perfil), leerLesiones(perfil)]);
      setJugadores(new Map(js.map((j) => [j.id, j])));
      setLesiones(ls);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [perfil]);

  useEffect(() => {
    if (puede) cargar();
  }, [puede, cargar]);

  // Desde la ficha o la lista de presentismo:
  //  ?jugador=ID[&zona=…&contexto=…] abre el registro para ese jugador (con la zona de la encuesta)
  //  ?lesion=ID abre esa lesión
  useEffect(() => {
    if (!jugadores || !lesiones || deLaUrl.current || !edita) return;
    deLaUrl.current = true;
    const p = new URLSearchParams(window.location.search);
    const l = lesiones.find((x) => x.id === p.get("lesion"));
    const j = jugadores.get(p.get("jugador") ?? "");
    const zona = ZONAS_CUERPO.find((z) => z === p.get("zona"));
    const contexto = CONTEXTOS.find((c) => c.valor === p.get("contexto"))?.valor;
    if (l) abrir(l);
    else if (j) setPanel({ tipo: "nueva", jugador: j, zona, contexto });
    // Corre una sola vez (deLaUrl); abrir solo depende de sinNotas, que no cambia
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jugadores, lesiones, edita]);

  // Filtro por vista (Plantel incluye M22)
  const divisionesConLesiones = useMemo(
    () => VISTAS.filter((v) => (lesiones ?? []).some((l) => v.divisiones.includes(l.divisionId))),
    [lesiones],
  );
  const visibles = useMemo(
    () =>
      ordenarLesiones(
        (lesiones ?? []).filter(
          (l) =>
            (!division || vistaDe(l.divisionId).id === division) &&
            (filtro === "todas" || (filtro === "abiertas" ? l.estado !== "alta" : l.estado === filtro)),
        ),
      ),
    [lesiones, filtro, division],
  );
  const avisadas = (lesiones ?? []).filter((l) => l.estado === "avisada").length;

  async function abrir(l: Lesion) {
    try {
      setPanel({ tipo: "editar", lesion: l, notas: sinNotas ? "" : await leerNotas(l.id).catch(() => "") });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function borrar(l: Lesion) {
    const aviso = l.estado === "avisada";
    const ok = await confirmar({
      titulo: aviso ? "Descartar aviso" : "Borrar lesión",
      mensaje: (
        <p>
          {aviso ? "Se borra el aviso" : "Se borra la lesión"} de <b className="text-texto">{nombreDe(jugadores?.get(l.jugadorId))}</b> ({textoZona(l)}). No se le avisa nada.
        </p>
      ),
      confirmar: aviso ? "Descartar" : "Borrar",
      peligro: true,
    });
    if (!ok) return;
    await borrarLesion(l);
    setPanel(null);
    cargar();
  }

  const cerrar = () => setPanel(null);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="titulo text-4xl text-texto">Lesiones</h1>
            <p className="etiqueta mt-1 text-acento">Dato de salud · acceso restringido</p>
          </div>
          {edita && jugadores && (
            <button onClick={() => setPanel({ tipo: "elegir" })} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
              + Registrar lesión
            </button>
          )}
        </div>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puede ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para staff, médicos, asistentes tácticos, Capitanía y admins.{" "}
            {perfil?.rol === "jugador" ? (
              <Link href="/lesiones/mias/" className="underline">Ir a Mis lesiones</Link>
            ) : (
              <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
            )}
          </p>
        ) : error ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">No se pudo cargar ({error}).</p>
        ) : !lesiones || !jugadores ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <>
            {edita && avisadas > 0 && (
              <button
                onClick={() => setFiltro("avisada")}
                className="mt-6 w-full rounded-2xl border border-acento/50 bg-acento/10 p-4 text-left text-sm text-texto hover:bg-acento/20"
              >
                🩹 <b>{avisadas}</b> {avisadas === 1 ? "lesión avisada" : "lesiones avisadas"} por jugadores para revisar →
              </button>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {FILTROS.map((f) => (
                <Opcion key={f.valor} activo={filtro === f.valor} onClick={() => setFiltro(f.valor)}>
                  {f.texto}
                </Opcion>
              ))}
              {divisionesConLesiones.length > 1 && (
                <select
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  aria-label="División"
                  className="ml-auto rounded-xl border border-borde bg-superficie px-2 py-1.5 text-sm text-texto"
                >
                  <option value="">Todas las divisiones</option>
                  {divisionesConLesiones.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {visibles.length === 0 ? (
              <p className="mt-6 rounded-2xl border border-borde bg-superficie p-5 text-sm text-suave">
                {lesiones.length === 0 ? "Todavía no hay lesiones registradas." : "No hay lesiones con este filtro."}
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {visibles.map((l) => {
                  const item = (
                    <ItemLesion
                      lesion={l}
                      titulo={
                        <>
                          {nombreDe(jugadores.get(l.jugadorId))} <span className="text-sm font-normal text-tenue">· {nombreDivision(l.divisionId)}</span>
                        </>
                      }
                    />
                  );
                  return (
                    <li key={l.id}>
                      {edita ? (
                        <button
                          onClick={() => abrir(l)}
                          className="w-full rounded-2xl border border-borde bg-superficie p-4 text-left hover:bg-superficie-alta"
                        >
                          {item}
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-borde bg-superficie p-4">{item}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </main>

      {panel && perfil && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Lesión">
          <button aria-label="Cerrar" onClick={cerrar} className="absolute inset-0 bg-black/60" />
          <aside className="relative h-full w-full max-w-md overflow-y-auto bg-panel p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="titulo text-2xl text-texto">
                {panel.tipo === "elegir" ? "Registrar lesión" : panel.tipo === "nueva" ? "Nueva lesión" : panel.lesion.estado === "avisada" ? "Revisar aviso" : "Lesión"}
              </h2>
              <button onClick={cerrar} className="rounded-xl px-2 py-1 text-xl text-tenue hover:bg-superficie-alta" aria-label="Cerrar">
                ×
              </button>
            </div>

            {panel.tipo === "elegir" && jugadores && (
              <ElegirJugador jugadores={[...jugadores.values()]} onElegir={(j) => setPanel({ tipo: "nueva", jugador: j })} />
            )}

            {panel.tipo === "nueva" && (
              <>
                <p className="mt-1 text-sm text-acento">
                  {nombreDe(panel.jugador)} · {nombreDivision(panel.jugador.divisionActual)}
                </p>
                <FormLesion
                  modo="staff"
                  sinNotas={sinNotas}
                  zonaInicial={panel.zona}
                  contextoInicial={panel.contexto}
                  onCancelar={cerrar}
                  onGuardar={async (datos, notas) => {
                    await registrarLesion({ jugadorId: panel.jugador.id, divisionId: panel.jugador.divisionActual, uid, datos, notas });
                    cerrar();
                    cargar();
                  }}
                />
              </>
            )}

            {panel.tipo === "editar" && (
              <>
                <p className="mt-1 text-sm text-acento">
                  {nombreDe(jugadores?.get(panel.lesion.jugadorId))} · {nombreDivision(panel.lesion.divisionId)}
                </p>
                {panel.lesion.estado === "avisada" && (
                  <p className="mt-3 rounded-xl bg-acento/10 p-3 text-sm text-suave">
                    La avisó el jugador. Completá el tipo y el estado, y guardá para que cuente en los KPIs; o descartala si no corresponde.
                  </p>
                )}
                <FormLesion
                  key={panel.lesion.id}
                  modo="staff"
                  sinNotas={sinNotas}
                  lesion={panel.lesion}
                  notasIniciales={panel.notas}
                  onCancelar={cerrar}
                  onGuardar={async (datos, notas) => {
                    await actualizarLesion(panel.lesion, uid, datos);
                    if (notas.trim() !== panel.notas.trim()) await guardarNotas(panel.lesion, uid, notas);
                    cerrar();
                    cargar();
                  }}
                  onBorrar={() => borrar(panel.lesion)}
                  textoBorrar={panel.lesion.estado === "avisada" ? "Descartar aviso" : "Borrar"}
                />
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
