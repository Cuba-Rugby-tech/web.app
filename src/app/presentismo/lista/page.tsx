"use client";

import { collection, getDocs, query, where } from "firebase/firestore";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useEquipos } from "@/components/equipos/useEquipos";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { leerLesionesDeDivision } from "@/components/lesiones/datos";
import { borrarCheckin, borrarSesion, guardarCambios, leerCheckins, leerSesion, type Checkin, type Sesion } from "@/components/presentismo/datos";
import { borrarCheckin, guardarCambios, leerCheckins, leerSesion, type Checkin, type Sesion } from "@/components/presentismo/datos";
import { FotoJugador } from "@/components/perfil/FotoJugador";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { diaISO, nombreDia } from "@/lib/horarios";
import { textoZona, type Lesion } from "@/lib/lesiones";
import { filtrarJugadores, iniciales, textoPuesto } from "@/lib/plantel";
import {
  grupoDePuesto,
  MOTIVO_LESION,
  OPCIONES_ENCUESTA,
  ordenarParaLista,
  totalesSesion,
  type Grupo,
  type Asistencia,
  type EstadoAsistencia,
  type MarcaAsistencia,
} from "@/lib/presentismo";
import { esStaff, type Jugador } from "@/lib/types";

const DEMORA_GUARDADO_MS = 800;

// Lesiones abiertas de la división por jugador (la activa antes que la avisada; la más reciente)
async function leerLesionesAbiertas(divisionId: string): Promise<Map<string, Lesion>> {
  const ls = await leerLesionesDeDivision(divisionId).catch(() => [] as Lesion[]);
  const por = new Map<string, Lesion>();
  for (const l of ls) {
    if (l.estado === "alta") continue;
    const otra = por.get(l.jugadorId);
    const rango = (x: Lesion) => `${x.estado === "activa" ? 1 : 0}${x.fecha}`;
    if (!otra || rango(l) > rango(otra)) por.set(l.jugadorId, l);
  }
  return por;
}
// Al marcar, el jugador baja en la lista un rato después (si se mueve al instante es fácil tocar al de abajo)
const DEMORA_REORDEN_MS = 500;

const GRUPOS: { id: Grupo | ""; texto: string }[] = [
  { id: "", texto: "Todos" },
  { id: "forwards", texto: "Forwards" },
  { id: "backs", texto: "Backs" },
];

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={activo}
      className={`rounded-full border px-3 py-1 text-sm ${activo ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
    >
      {children}
    </button>
  );
}

const BOTONES: { estado: EstadoAsistencia; texto: string; corto: string; activo: string }[] = [
  { estado: "presente", texto: "Presente", corto: "✓", activo: "border-green-400 bg-green-500 text-fondo" },
  { estado: "ausente", texto: "Ausente", corto: "✗", activo: "border-red-400 bg-red-500 text-texto" },
  { estado: "justificado", texto: "Justificado", corto: "J", activo: "border-amber-300 bg-amber-400 text-fondo" },
];

function MarcaQR({ checkin }: { checkin: Checkin }) {
  const e = checkin.encuesta && OPCIONES_ENCUESTA.find((o) => o.estado === checkin.encuesta?.estado);
  const hora = checkin.momento?.toDate().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return (
    <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
      <span className="rounded-full border border-acento/50 px-2 py-0.5 text-acento">QR{hora ? ` ${hora}` : ""}</span>
      {e && (
        <span
          className={`rounded-full px-2 py-0.5 ${e.estado === "bien" ? "bg-green-500/15 text-green-300" : e.estado === "tocado" ? "bg-amber-400/15 text-amber-200" : "bg-red-500/15 text-red-300"}`}
        >
          {e.emoji} {e.texto}
          {checkin.encuesta?.zona ? ` · ${checkin.encuesta.zona}` : ""}
        </span>
      )}
    </p>
  );
}

// Lesión abierta (activa o avisada) de un jugador: 🩹 en la lista, abre la lesión en otra pestaña
function MarcaLesion({ lesion }: { lesion: Lesion }) {
  return (
    <Link
      href={`/lesiones/?lesion=${lesion.id}`}
      target="_blank"
      className="mt-1 inline-block rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300 hover:bg-red-500/25"
    >
      🩹 {lesion.estado === "avisada" ? "Avisó lesión" : "Lesionado"} · {textoZona(lesion)}
    </Link>
  );
}

// Encuesta 😐 / 😣: registrar la lesión con la zona que marcó (martes = post partido)
function linkRegistrar(jugadorId: string, checkin: Checkin, fecha: string): string | null {
  const e = checkin.encuesta;
  if (!e || e.estado === "bien") return null;
  const [a, m, d] = fecha.split("-").map(Number);
  const contexto = diaISO(new Date(a, m - 1, d)) === 2 ? "partido" : "entrenamiento";
  const p = new URLSearchParams({ jugador: jugadorId, contexto, ...(e.zona ? { zona: e.zona } : {}) });
  return `/lesiones/?${p}`;
}

function Lista() {
  const params = useSearchParams();
  const id = params.get("s") ?? "";
  const sesionAuth = useAuth();
  const confirmar = useConfirmar();
  const listo = sesionAuth.estado === "conSesion" && sesionAuth.perfil !== "cargando";
  const perfil = sesionAuth.estado === "conSesion" && sesionAuth.perfil !== "cargando" ? sesionAuth.perfil : null;
  const router = useRouter();
  const [borrando, setBorrando] = useState(false);

  const [sesion, setSesion] = useState<Sesion | null | undefined>(undefined);
  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [guardado, setGuardado] = useState<Asistencia>({}); // lo que está en la base
  const [cambios, setCambios] = useState<Map<string, MarcaAsistencia | null>>(new Map());
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [motivoAbierto, setMotivoAbierto] = useState<string | null>(null);
  const [checkins, setCheckins] = useState<Record<string, Checkin>>({});
  const [lesiones, setLesiones] = useState<Map<string, Lesion>>(new Map()); // jugadorId → lesión abierta
  const checkinsAplicados = useRef(false);
  const [grupo, setGrupo] = useState<Grupo | "">("");
  const [equipo, setEquipo] = useState("");
  const { deDivision } = useEquipos(listo);

  // Cargar sesión y jugadores de la división
  useEffect(() => {
    if (!listo || !id) return;
    (async () => {
      try {
        const s = await leerSesion(id);
        setSesion(s);
        if (!s) return;
        setGuardado(s.asistencia ?? {});
        const snap = await getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "in", [s.divisionId])));
        setJugadores(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) })).filter((j) => j.activo !== false));
        setCheckins(await leerCheckins(s.id, s.divisionId).catch(() => ({})));
        setLesiones(await leerLesionesAbiertas(s.divisionId));
      } catch (e) {
        setError((e as Error).message);
        setSesion(null);
      }
    })();
  }, [listo, id]);

  // Presentes por QR: al abrir la lista se marcan como presentes los que todavía no tienen marca
  // (el staff los valida; se guardan con el autoguardado y recién ahí cuentan para los KPIs)
  useEffect(() => {
    if (checkinsAplicados.current || !jugadores) return;
    const pendientes = jugadores.filter((j) => checkins[j.id] && !guardado[j.id]);
    if (Object.keys(checkins).length === 0) return;
    checkinsAplicados.current = true;
    if (pendientes.length === 0) return;
    setCambios((c) => {
      const sig = new Map(c);
      for (const j of pendientes) if (!sig.has(j.id)) sig.set(j.id, { estado: "presente" });
      return sig;
    });
  }, [jugadores, checkins, guardado]);

  // Estado actual = guardado + cambios pendientes
  const actual: Asistencia = useMemo(() => {
    const a = { ...guardado };
    for (const [jid, m] of cambios) {
      if (m) a[jid] = m;
      else delete a[jid];
    }
    return a;
  }, [guardado, cambios]);

  const ids = useMemo(() => (jugadores ?? []).map((j) => j.id), [jugadores]);

  // Filtros opcionales (solo para ver): grupo y equipo. Contadores y "Todos presentes" usan lo filtrado.
  const filtrados = useMemo(
    () =>
      (jugadores ?? []).filter(
        (j) => (!grupo || grupoDePuesto(j.puestoNumero) === grupo) && (!equipo || j.equipoActual === equipo),
      ),
    [jugadores, grupo, equipo],
  );
  const idsFiltro = useMemo(() => filtrados.map((j) => j.id), [filtrados]);
  const totales = totalesSesion(actual, idsFiltro);

  // El orden (sin marcar → ausentes → presentes) se actualiza con demora
  // (al abrir la lista, sin demora: lo ya marcado aparece directamente abajo)
  const [paraOrdenar, setParaOrdenar] = useState<Asistencia>({});
  const ordenInicial = useRef(false);
  useEffect(() => {
    if (!jugadores) return;
    if (!ordenInicial.current) {
      ordenInicial.current = true;
      setParaOrdenar(actual);
      return;
    }
    const t = setTimeout(() => setParaOrdenar(actual), DEMORA_REORDEN_MS);
    return () => clearTimeout(t);
  }, [actual, jugadores]);

  const visibles = useMemo(
    () => ordenarParaLista(filtrarJugadores(filtrados, { division: "", puesto: "", texto }), paraOrdenar),
    [filtrados, texto, paraOrdenar],
  );

  function marcar(jid: string, marca: MarcaAsistencia | null) {
    setError(null);
    setCambios((c) => {
      const sig = new Map(c);
      const enBase = guardado[jid] ?? null;
      if (JSON.stringify(enBase) === JSON.stringify(marca)) sig.delete(jid);
      else sig.set(jid, marca);
      return sig;
    });
  }

  // Autoguardado
  const guardar = useCallback(async () => {
    if (!sesion || cambios.size === 0) return;
    const lote = new Map(cambios);
    setGuardando(true);
    try {
      const nuevo = await guardarCambios(sesion, lote, ids);
      setGuardado(nuevo);
      setCambios((c) => {
        const resto = new Map(c);
        for (const [jid, m] of lote) if (JSON.stringify(resto.get(jid)) === JSON.stringify(m)) resto.delete(jid);
        return resto;
      });
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}. Se reintenta con el próximo cambio.`);
    } finally {
      setGuardando(false);
    }
  }, [sesion, cambios, ids]);

  useEffect(() => {
    if (cambios.size === 0 || guardando || error) return;
    const t = setTimeout(guardar, DEMORA_GUARDADO_MS);
    return () => clearTimeout(t);
  }, [cambios, guardando, guardar, error]);

  useEffect(() => {
    if (cambios.size === 0) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [cambios.size]);

  // Desmarcar a quien dio el presente por QR borra su check-in y su encuesta (con confirmación)
  async function desmarcarConQR(j: Jugador) {
    const c = checkins[j.id];
    if (!c || !sesion) return;
    const e = c.encuesta && OPCIONES_ENCUESTA.find((o) => o.estado === c.encuesta?.estado);
    const hora = c.momento?.toDate().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const ok = await confirmar({
      titulo: "Borrar presente por QR",
      mensaje: (
        <p>
          {j.nombre} dio el presente por QR{hora ? ` a las ${hora}` : ""}
          {e ? ` (${e.emoji} ${e.texto}${c.encuesta?.zona ? ` · ${c.encuesta.zona}` : ""})` : ""}. ¿Borrar su presente y su
          respuesta? Puede volver a darlo con el QR.
        </p>
      ),
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
    try {
      await borrarCheckin(sesion.id, j.id);
      setCheckins((cs) => {
        const sig = { ...cs };
        delete sig[j.id];
        return sig;
      });
      marcar(j.id, null);
    } catch (err) {
      setError(`No se pudo borrar el presente por QR: ${(err as Error).message}`);
    }
  }

  // Borrar la sesión entera (tomada por error): descuenta las marcas de los totales y borra los presentes por QR
  async function borrarLaSesion() {
    if (!sesion) return;
    const ok = await confirmar({
      titulo: "Borrar sesión",
      mensaje: (
        <p>
          Se borra la sesión del {sesion.fecha.split("-").reverse().join("/")} · {sesion.hora} con todas sus marcas, los
          presentes por QR y las respuestas de la encuesta. Los porcentajes de asistencia se recalculan. No se puede deshacer.
        </p>
      ),
      confirmar: "Borrar sesión",
      peligro: true,
    });
    if (!ok) return;
    setBorrando(true);
    try {
      await borrarSesion(sesion);
      router.push("/presentismo/");
    } catch (err) {
      setError(`No se pudo borrar la sesión: ${(err as Error).message}`);
      setBorrando(false);
    }
  }
  const puedeBorrar =
    !!perfil &&
    !!sesion &&
    (perfil.rol === "admin" ||
      perfil.rol === "coordinacion" ||
      (esStaff(perfil.rol) && (perfil.divisiones ?? []).includes(sesion.divisionId)));

  async function todosPresentes() {
    const sinMarcar = idsFiltro.filter((jid) => !actual[jid]);
    const conOtro = idsFiltro.filter((jid) => actual[jid] && actual[jid].estado !== "presente");
    let pisar = false;
    if (conOtro.length) {
      pisar = await confirmar({
        titulo: "Todos presentes",
        mensaje: (
          <p>
            Hay {conOtro.length} jugadores marcados como ausentes o justificados. ¿Los pasamos también a presentes, o solo
            marcamos a los {sinMarcar.length} sin marcar?
          </p>
        ),
        confirmar: "Todos presentes",
        cancelar: "Solo los sin marcar",
      });
    }
    setError(null);
    setCambios((c) => {
      const sig = new Map(c);
      for (const jid of pisar ? idsFiltro : sinMarcar) {
        if (guardado[jid]?.estado === "presente" && !guardado[jid]?.motivo) sig.delete(jid);
        else sig.set(jid, { estado: "presente" });
      }
      return sig;
    });
  }

  if (!listo) return <p className="mt-6 text-tenue">Cargando…</p>;
  if (sesion === undefined) return <p className="mt-6 text-tenue">Cargando lista…</p>;
  if (sesion === null)
    return (
      <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
        {error ? `No se pudo abrir la lista (${error}).` : "La sesión no existe."}{" "}
        <Link href="/presentismo/" className="underline">
          Volver a Presentismo
        </Link>
      </p>
    );

  const [a, m, d] = sesion.fecha.split("-").map(Number);

  return (
    <>
      <Link href="/presentismo/" className="text-sm text-acento hover:underline">
        ← Presentismo
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="titulo text-4xl text-texto">{nombreDivision(sesion.divisionId)}</h1>
          <p className="etiqueta mt-1 text-acento">
            {nombreDia(diaISO(new Date(a, m - 1, d)))} {sesion.fecha.split("-").reverse().join("/")} · {sesion.hora} · {sesion.lugar}
          </p>
        </div>
        <span className="text-sm" aria-live="polite">
          {guardando || cambios.size > 0 ? (
            <span className="text-amber-300">Guardando…</span>
          ) : (
            <span className="text-green-300">✓ Guardado</span>
          )}
        </span>
      </div>

      {/* Contadores */}
      <div className="sticky top-14 z-20 -mx-4 mt-4 grid grid-cols-3 gap-2 bg-fondo/90 px-4 py-2 backdrop-blur lg:top-0">
        <div className="rounded-xl border border-green-400/40 bg-green-500/10 p-2 text-center">
          <b className="titulo block text-2xl text-green-300">{totales.presentes}</b>
          <span className="text-xs text-suave">Presentes</span>
        </div>
        <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-2 text-center">
          <b className="titulo block text-2xl text-red-300">{totales.ausentes}</b>
          <span className="text-xs text-suave">Ausentes{totales.justificados ? ` (${totales.justificados} J)` : ""}</span>
          {totales.lesionados > 0 && <span className="block text-xs text-tenue">+ {totales.lesionados} por lesión</span>}
        </div>
        <div className="rounded-xl border border-borde bg-superficie p-2 text-center">
          <b className="titulo block text-2xl text-texto">{totales.sinMarcar}</b>
          <span className="text-xs text-suave">Sin marcar</span>
        </div>
      </div>

      {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar por apellido, nombre o DNI"
          aria-label="Buscar jugador"
          className="min-w-0 flex-1 rounded-xl border border-borde px-3 py-2 text-sm"
        />
        <button
          onClick={todosPresentes}
          disabled={!filtrados.length}
          className="etiqueta corte-angulo bg-acento px-4 py-2 text-fondo hover:bg-acento/90 disabled:opacity-40"
        >
          Todos presentes
        </button>
      </div>

      {/* Filtros opcionales */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {GRUPOS.map((g) => (
          <Chip key={g.id || "todos"} activo={grupo === g.id} onClick={() => setGrupo(g.id)}>
            {g.texto}
          </Chip>
        ))}
      </div>
      {deDivision(sesion.divisionId).length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Chip activo={!equipo} onClick={() => setEquipo("")}>
            Todos los equipos
          </Chip>
          {deDivision(sesion.divisionId).map((e) => (
            <Chip key={e.id} activo={equipo === e.id} onClick={() => setEquipo(e.id)}>
              {e.nombreCompleto}
            </Chip>
          ))}
        </div>
      )}
      {(grupo || equipo) && jugadores && (
        <p className="mt-2 text-xs text-tenue">
          Mostrando {filtrados.length} de {jugadores.length}. Los contadores y &quot;Todos presentes&quot; se aplican a los que se ven.
        </p>
      )}

      {!jugadores ? (
        <p className="mt-6 text-tenue">Cargando jugadores…</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {visibles.map((j) => {
            const marca = actual[j.id];
            const registrar = checkins[j.id] && !lesiones.has(j.id) ? linkRegistrar(j.id, checkins[j.id], sesion.fecha) : null;
            return (
              <li key={j.id} className="rounded-2xl border border-borde bg-superficie p-3">
                <div className="flex items-center gap-3">
                  <FotoJugador jugadorId={j.id} iniciales={iniciales(j)} tamano="h-10 w-10 text-sm" diferida />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-texto">
                      {j.apellido}, {j.nombre}
                    </p>
                    <p className="text-xs text-tenue">{textoPuesto(j)}</p>
                    {checkins[j.id] && <MarcaQR checkin={checkins[j.id]} />}
                    {lesiones.get(j.id) && <MarcaLesion lesion={lesiones.get(j.id)!} />}
                    {registrar && (
                      <Link href={registrar} target="_blank" className="mt-1 inline-block text-xs text-acento underline">
                        Registrar lesión
                      </Link>
                    )}
                  </div>
                  <div className="flex gap-1.5" role="group" aria-label={`Asistencia de ${j.apellido}`}>
                    {BOTONES.map((b) => {
                      const on = marca?.estado === b.estado;
                      return (
                        <button
                          key={b.estado}
                          onClick={() => {
                            if (on && checkins[j.id]) return desmarcarConQR(j);
                            if (on) marcar(j.id, null);
                            else if (b.estado === "justificado" && !marca?.motivo && lesiones.has(j.id))
                              marcar(j.id, { estado: "justificado", motivo: MOTIVO_LESION, lesion: true }); // lesionado: J por lesión
                            else
                              marcar(j.id, {
                                estado: b.estado,
                                ...(b.estado === "justificado" && marca?.motivo ? { motivo: marca.motivo } : {}),
                                ...(b.estado === "justificado" && marca?.lesion ? { lesion: true } : {}),
                              });
                            setMotivoAbierto(b.estado === "justificado" && !on ? j.id : null);
                          }}
                          title={b.texto}
                          aria-pressed={on}
                          className={`h-11 w-11 rounded-xl border text-lg font-bold transition ${
                            on ? b.activo : "border-borde text-suave hover:bg-superficie-alta"
                          }`}
                        >
                          {b.corto}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {marca?.estado === "justificado" && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      key={marca.motivo ?? ""}
                      autoFocus={motivoAbierto === j.id}
                      defaultValue={marca.motivo ?? ""}
                      onBlur={(e) => {
                        const motivo = e.target.value.trim();
                        if (motivo !== (marca.motivo ?? ""))
                          marcar(j.id, { estado: "justificado", ...(motivo ? { motivo } : {}), ...(marca.lesion ? { lesion: true } : {}) });
                      }}
                      placeholder="Motivo (opcional): estudio, trabajo…"
                      className="min-w-0 flex-1 rounded-lg border border-amber-300/40 px-2 py-1 text-sm"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-suave">
                      <input
                        type="checkbox"
                        checked={!!marca.lesion}
                        onChange={(e) =>
                          marcar(
                            j.id,
                            e.target.checked
                              ? { estado: "justificado", motivo: marca.motivo || MOTIVO_LESION, lesion: true }
                              : { estado: "justificado", ...(marca.motivo && marca.motivo !== MOTIVO_LESION ? { motivo: marca.motivo } : {}) },
                          )
                        }
                        className="accent-acento"
                      />
                      Por lesión (no cuenta para el %)
                    </label>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {puedeBorrar && (
        <div className="mt-10 border-t border-borde pt-4 text-right">
          <button
            onClick={borrarLaSesion}
            disabled={borrando || guardando || cambios.size > 0}
            className="rounded-xl border border-red-400/40 px-4 py-2 text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-40"
          >
            {borrando ? "Borrando…" : "Borrar sesión"}
          </button>
        </div>
      )}
    </>
  );
}

export default function ListaPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Suspense fallback={<p className="mt-6 text-tenue">Cargando…</p>}>
          <Lista />
        </Suspense>
      </main>
    </div>
  );
}
