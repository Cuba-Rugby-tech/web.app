"use client";

import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { leerLesionesAbiertas } from "@/components/disponibilidad/datos";
import { Semaforo } from "@/components/disponibilidad/Semaforo";
import { useEquipos } from "@/components/equipos/useEquipos";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import {
  guardarCambiosPlanilla,
  leerPartidos,
  leerPartidosVigentes,
  precargarFormacion,
  repetirFormacion,
  vaciarFormacion,
} from "@/components/partidos/datos";
import { EnVivo } from "@/components/partidos/EnVivo";
import { BotonLinkResultados } from "@/components/resultados/BotonLinkResultados";
import { TituloConEscudos } from "@/components/partidos/EscudoRival";
import { fechaPartido } from "@/components/partidos/ItemPartido";
import {
  condicionesDe,
  disponibilidadDe,
  ESTADOS_DISPONIBILIDAD,
  puedeCompetir,
  type EstadoDisponibilidad,
} from "@/lib/disponibilidad";
import { DIVISIONES, nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  asignarCamiseta,
  BANCO,
  cargaPartidos,
  conteoPlanilla,
  FILAS_CANCHA,
  formacionAnterior,
  jugadorEnCamiseta,
  NOMBRES_POSICION,
  quitarDePlanilla,
  TITULARES,
  tituloPartido,
  type Partido,
  type Planilla,
} from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";
import { coincideJugador, textoPuesto } from "@/lib/plantel";
import { esStaff, type Jugador, type Perfil } from "@/lib/types";

// Día de partido · PR A: convocatoria y formación (camisetas 1–15 y banco 16–23).
// Lo que se arma acá es la planilla del partido. Varias personas pueden editar a la vez (tiempo real).
// Regla de oro: no se envía nada a los jugadores; la convocatoria se comunica en persona.

const ORDEN: EstadoDisponibilidad[] = [
  "disponible",
  "tocado",
  "revisar",
  "recuperacion",
  "noApto",
  "lesionado",
];

export default function DiaDePartidoPage() {
  const sesion = useAuth();
  const perfil =
    sesion.estado === "conSesion" && sesion.perfil !== "cargando"
      ? sesion.perfil
      : null;
  const puede = cargaPartidos(perfil);
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const { nombreEquipo } = useEquipos(puede);

  const [id, setId] = useState<string | null | undefined>(undefined); // null = sin partido elegido (entró desde el menú)
  const [partido, setPartido] = useState<Partido | null>(null);
  const [jugadores, setJugadores] = useState<Jugador[] | null>(null);
  const [estados, setEstados] = useState<Record<string, EstadoDisponibilidad>>(
    {},
  );
  const [condiciones, setCondiciones] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<number | null>(null);
  const [pestana, setPestana] = useState<"formacion" | "vivo">("formacion");
  const [partidosDiv, setPartidosDiv] = useState<Partido[] | null>(null);
  const precargaIntentada = useRef(false);
  const [avisoFormacion, setAvisoFormacion] = useState<string | null>(null);
  const confirmar = useConfirmar();

  useEffect(
    () => setId(new URLSearchParams(window.location.search).get("id")),
    [],
  );

  // El partido en tiempo real (otros del staff pueden estar armando la planilla)
  useEffect(() => {
    if (!puede || !id) return;
    return onSnapshot(
      doc(getDb(), "partidos", id),
      (s) =>
        s.exists()
          ? setPartido({ id: s.id, ...(s.data() as Omit<Partido, "id">) })
          : setError("No existe el partido."),
      (e) => setError(e.message),
    );
  }, [puede, id]);

  const division = partido?.divisionId;
  useEffect(() => {
    if (!division) return;
    let vigente = true;
    Promise.all([
      getDocs(
        query(
          collection(getDb(), "jugadores"),
          where("divisionActual", "==", division),
        ),
      ),
      leerLesionesAbiertas([division]).catch(() => []),
      leerPartidos([division]),
    ])
      .then(([snap, lesiones, ps]) => {
        if (!vigente) return;
        setPartidosDiv(ps);
        const js = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
          .filter((j) => j.activo !== false)
          .sort((a, b) =>
            `${a.apellido} ${a.nombre}`.localeCompare(
              `${b.apellido} ${b.nombre}`,
              "es",
            ),
          );
        setJugadores(js);
        const filas = disponibilidadDe(js, lesiones, fechaLocal());
        setEstados(
          Object.fromEntries(filas.map((f) => [f.jugadorId, f.estado])),
        );
        setCondiciones(condicionesDe(filas));
      })
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [division]);

  const planilla = useMemo(() => partido?.planilla ?? {}, [partido]);

  // Partido por jugar sin planilla (y que nunca se precargó): trae la última formación del mismo equipo
  useEffect(() => {
    if (precargaIntentada.current || !partido || !jugadores || !partidosDiv)
      return;
    precargaIntentada.current = true;
    if (
      partido.estado !== "programado" ||
      Object.keys(partido.planilla ?? {}).length > 0 ||
      partido.formacionDe !== undefined
    )
      return;
    const previa = formacionAnterior(
      partidosDiv,
      partido,
      new Set(jugadores.map((j) => j.id)),
    );
    if (previa)
      precargarFormacion(partido.id, previa.planilla, previa.desde.id).catch(
        (e) => setError(`No se pudo precargar la formación: ${e.message}`),
      );
  }, [partido, jugadores, partidosDiv]);
  const precargadaDe =
    partido?.formacionDe && Object.keys(planilla).length > 0
      ? partidosDiv?.find((p) => p.id === partido.formacionDe)
      : undefined;

  // Repetir formación anterior: camisetas 1–23 del último partido del mismo equipo (solo los que siguen activos)
  async function repetir() {
    if (!partido || !jugadores || !partidosDiv) return;
    setAvisoFormacion(null);
    const previa = formacionAnterior(partidosDiv, partido, new Set(jugadores.map((j) => j.id)));
    if (!previa) {
      setAvisoFormacion(
        `No hay un partido anterior de ${nombreEquipo(partido.equipoId) ?? (partido.equipoId ? "este equipo" : `${nombreDivision(partido.divisionId)} (Todos)`)} con formación.`,
      );
      return;
    }
    if (
      Object.keys(planilla).length > 0 &&
      !(await confirmar({
        titulo: "¿Repetir la formación anterior?",
        mensaje: `Se reemplaza la formación actual por la del partido ${tituloPartido(previa.desde)} (${fechaPartido(previa.desde.fecha)}).`,
        confirmar: "Reemplazar",
      }))
    )
      return;
    try {
      await repetirFormacion(partido.id, previa.planilla, previa.desde.id);
    } catch (e) {
      setError(`No se pudo repetir la formación: ${(e as Error).message}`);
    }
  }

  async function vaciar() {
    if (!partido) return;
    const ok = await confirmar({
      titulo: "¿Vaciar la formación?",
      mensaje: "Se sacan todos los jugadores de la planilla de este partido.",
      confirmar: "Vaciar",
      peligro: true,
    });
    if (!ok) return;
    try {
      await vaciarFormacion(partido.id);
    } catch (e) {
      setError(`No se pudo vaciar: ${(e as Error).message}`);
    }
  }
  const nombre = (jid: string) => {
    const j = jugadores?.find((x) => x.id === jid);
    return j ? j.apellido : "Otra división";
  };
  const noPueden = Object.keys(planilla).filter(
    (jid) => estados[jid] && !puedeCompetir(estados[jid]),
  );
  const { titulares, suplentes } = conteoPlanilla(planilla);

  async function cambiar(nueva: Planilla) {
    if (!partido) return;
    setError(null);
    try {
      await guardarCambiosPlanilla(partido.id, planilla, nueva);
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
    }
  }

  function Puesto({ camiseta }: { camiseta: number }) {
    const jid = jugadorEnCamiseta(planilla, camiseta);
    const e = jid ? estados[jid] : undefined;
    return (
      <button
        type="button"
        onClick={() => setEligiendo(camiseta)}
        aria-label={`Camiseta ${camiseta}`}
        className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 hover:bg-superficie-alta ${jid ? "" : "opacity-70"}`}
      >
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
            jid
              ? e && !puedeCompetir(e)
                ? "bg-red-500/30 text-red-200"
                : "bg-acento text-fondo"
              : "border border-dashed border-borde text-suave"
          }`}
        >
          {camiseta}
        </span>
        <span className="w-full truncate text-center text-xs text-texto">
          {jid ? nombre(jid) : (NOMBRES_POSICION[camiseta] ?? "Elegir")}
        </span>
        {jid && e && e !== "disponible" && (
          <Semaforo estado={e} detalle={condiciones[jid]} />
        )}
      </button>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Link
          href={
            partido
              ? `/partidos/?division=${partido.divisionId}&partido=${partido.id}`
              : "/partidos/"
          }
          className="text-sm text-acento hover:underline"
        >
          ← Partidos
        </Link>
        {!puede && perfil ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el staff, Capitanía y admins.
          </p>
        ) : id === null && perfil ? (
          <ElegirPartido perfil={perfil} nombreEquipo={nombreEquipo} />
        ) : error && !partido ? (
          <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">
            {error}
          </p>
        ) : !partido || !jugadores ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : (
          <>
            <h1 className="titulo mt-2 text-3xl text-texto">
              <TituloConEscudos p={partido} tam={44} />
            </h1>
            <p className="etiqueta mt-1 text-acento">
              {nombreEquipo(partido.equipoId) ??
                nombreDivision(partido.divisionId)}{" "}
              · {fechaPartido(partido.fecha)} · {partido.hora}
            </p>

            <div className="mt-4 flex gap-2 text-sm">
              {(["formacion", "vivo"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setPestana(t)}
                  className={`rounded-full px-3 py-1.5 ${pestana === t ? "bg-acento text-fondo" : "border border-borde text-suave hover:bg-superficie-alta"}`}
                >
                  {t === "formacion" ? "Formación" : "En vivo"}
                </button>
              ))}
              {/* La convocatoria se gestiona en un solo lugar: Partidos → Convocatorias */}
              <Link
                href={`/partidos/?division=${partido.divisionId}&vista=convocatorias&fecha=${partido.fecha}`}
                className="rounded-full border border-borde px-3 py-1.5 text-suave hover:bg-superficie-alta"
              >
                Convocatoria →
              </Link>
            </div>

            {pestana === "vivo" ? (
              <>
                <BotonLinkResultados
                  divisionId={partido.divisionId}
                  fecha={partido.fecha}
                  division={nombreDivision(partido.divisionId)}
                  partidosDelDia={(partidosDiv ?? [partido])
                    .filter((p) => p.fecha === partido.fecha)
                    .map((p) => (p.id === partido.id ? partido : p))}
                  nombreEquipo={nombreEquipo}
                  uid={uid}
                />
                <EnVivo
                  partido={partido}
                  nombre={nombre}
                  nombrePropio={
                    nombreEquipo(partido.equipoId) ??
                    nombreDivision(partido.divisionId)
                  }
                  nombreEquipo={nombreEquipo}
                  uid={uid}
                />
              </>
            ) : (
              <>
                {precargadaDe && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-acento/40 bg-acento/10 p-3 text-sm">
                    <span className="text-texto">
                      Formación del partido {tituloPartido(precargadaDe)} (
                      {fechaPartido(precargadaDe.fecha)})
                    </span>
                    <button
                      onClick={vaciar}
                      className="text-red-300 hover:underline"
                    >
                      Vaciar
                    </button>
                  </div>
                )}
                {partido.estado === "programado" && (
                  <div className="mt-4">
                    <button
                      onClick={repetir}
                      disabled={!partidosDiv}
                      className="rounded-xl border border-acento px-3 py-1.5 text-sm text-acento hover:bg-acento/10 disabled:opacity-50"
                    >
                      ↺ Repetir formación anterior
                    </button>
                    {avisoFormacion && <p className="mt-2 text-sm text-tenue">{avisoFormacion}</p>}
                  </div>
                )}
                <p className="mt-4 text-sm text-suave">
                  <b className="text-texto">{titulares}</b>/{TITULARES}{" "}
                  titulares · <b className="text-texto">{suplentes}</b>/
                  {BANCO.length} suplentes · tocá una camiseta para elegir
                </p>
                {noPueden.length > 0 && (
                  <p className="mt-2 rounded-xl bg-red-500/10 p-2 text-sm text-red-300">
                    ⚠ No pueden competir hoy:{" "}
                    {noPueden
                      .map(
                        (jid) =>
                          `${nombre(jid)} (${ESTADOS_DISPONIBILIDAD[estados[jid]].texto.toLowerCase()})`,
                      )
                      .join(", ")}
                    .
                  </p>
                )}
                {error && (
                  <p className="mt-2 rounded-xl bg-red-500/15 p-2 text-sm text-red-300">
                    {error}
                  </p>
                )}

                {/* Cancha */}
                <section
                  className="mt-4 rounded-2xl border border-borde bg-green-500/5 p-3"
                  aria-label="Formación"
                >
                  {FILAS_CANCHA.map((fila, i) => (
                    <div key={i} className="flex justify-center gap-1">
                      {fila.map((c) => (
                        <div
                          key={c}
                          className="flex w-1/3 max-w-32 justify-center"
                        >
                          <Puesto camiseta={c} />
                        </div>
                      ))}
                    </div>
                  ))}
                </section>

                {/* Banco */}
                <h2 className="etiqueta mt-5 text-tenue">Banco</h2>
                <section className="mt-2 grid grid-cols-4 gap-1 rounded-2xl border border-borde bg-superficie p-2">
                  {BANCO.map((c) => (
                    <Puesto key={c} camiseta={c} />
                  ))}
                </section>
                <p className="mt-3 text-xs text-tenue">
                  Se guarda solo y lo ven al instante los demás del staff. No se
                  avisa a los jugadores.
                </p>
              </>
            )}
          </>
        )}
      </main>

      {eligiendo !== null && partido && jugadores && (
        <Selector
          camiseta={eligiendo}
          planilla={planilla}
          jugadores={jugadores}
          estados={estados}
          condiciones={condiciones}
          onCerrar={() => setEligiendo(null)}
          onElegir={async (jid) => {
            setEligiendo(null);
            await cambiar(asignarCamiseta(planilla, jid, eligiendo));
          }}
          onQuitar={async (jid) => {
            setEligiendo(null);
            await cambiar(quitarDePlanilla(planilla, jid));
          }}
        />
      )}
    </div>
  );
}

function Selector({
  camiseta,
  planilla,
  jugadores,
  estados,
  condiciones,
  onCerrar,
  onElegir,
  onQuitar,
}: {
  camiseta: number;
  planilla: Planilla;
  jugadores: Jugador[];
  estados: Record<string, EstadoDisponibilidad>;
  condiciones: Record<string, string>;
  onCerrar: () => void;
  onElegir: (jugadorId: string) => void;
  onQuitar: (jugadorId: string) => void;
}) {
  const [texto, setTexto] = useState("");
  const actual = jugadorEnCamiseta(planilla, camiseta);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  // Primero los disponibles; dentro de cada estado, los de ese puesto y después por apellido
  const lista = jugadores
    .filter((j) => j.id !== actual)
    .filter(
(j) => coincideJugador(j, texto))
    .sort(
      (a, b) =>
        ORDEN.indexOf(estados[a.id] ?? "disponible") -
          ORDEN.indexOf(estados[b.id] ?? "disponible") ||
        Number(b.puestoNumero === camiseta) -
          Number(a.puestoNumero === camiseta),
    );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Camiseta ${camiseta}`}
    >
      <button
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/60"
      />
      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl border border-borde bg-panel p-4 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="titulo text-2xl text-texto">Camiseta {camiseta}</h2>
            <p className="text-sm text-acento">
              {NOMBRES_POSICION[camiseta] ?? "Suplente"}
            </p>
          </div>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-lg px-2 text-2xl text-suave hover:bg-superficie-alta"
          >
            ×
          </button>
        </div>
        {actual && (
          <button
            onClick={() => onQuitar(actual)}
            className="mt-2 self-start text-sm text-red-300 hover:underline"
          >
            Quitar de la planilla
          </button>
        )}
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar por apellido, nombre o DNI"
          aria-label="Buscar jugador"
          className="mt-3 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
        />
        <ul className="mt-2 overflow-y-auto">
          {lista.map((j) => {
            const e = estados[j.id] ?? "disponible";
            const suya = planilla[j.id]?.camiseta;
            return (
              <li key={j.id} className="border-t border-borde first:border-t-0">
                <button
                  onClick={() => onElegir(j.id)}
                  className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:bg-superficie-alta"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Semaforo estado={e} />
                    <span className="min-w-0">
                      <span className="block truncate text-texto">
                        {j.apellido}, {j.nombre}
                      </span>
                      <span className="block truncate text-xs text-tenue">
                        {textoPuesto(j)}
                        {(!puedeCompetir(e) || e === "tocado") &&
                          ` · ${ESTADOS_DISPONIBILIDAD[e].texto.toLowerCase()}`}
                        {condiciones[j.id] && ` · ${condiciones[j.id]}`}
                      </span>
                    </span>
                  </span>
                  {suya && (
                    <span className="shrink-0 text-xs text-suave">
                      Tiene la {suya}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// Desde el menú: los próximos partidos por jugar de mis divisiones (y los de hoy), para elegir uno
function ElegirPartido({
  perfil,
  nombreEquipo,
}: {
  perfil: Perfil;
  nombreEquipo: (id: string | null | undefined) => string | null | undefined;
}) {
  const [partidos, setPartidos] = useState<Partido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const divisiones =
    esStaff(perfil.rol)
      ? (perfil.divisiones ?? [])
      : DIVISIONES.map((d) => d.id);
  const clave = divisiones.join(",");

  useEffect(() => {
    let vigente = true;
    const hoy = fechaLocal();
    leerPartidosVigentes(clave ? clave.split(",") : [])
      .then(
        (ps) =>
          vigente &&
          setPartidos(
            ps
              .filter((p) => p.fecha === hoy || (p.fecha > hoy && p.estado === "programado"))
              .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`))
              .slice(0, 12),
          ),
      )
      .catch((e) => vigente && setError((e as Error).message));
    return () => {
      vigente = false;
    };
  }, [clave]);

  return (
    <>
      <h1 className="titulo mt-2 text-3xl text-texto">Día de partido</h1>
      <p className="mt-1 text-sm text-suave">Elegí el partido para armar la formación o cargarlo en vivo.</p>
      {error ? (
        <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>
      ) : !partidos ? (
        <p className="mt-4 text-tenue">Cargando…</p>
      ) : partidos.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-borde bg-superficie p-4 text-sm text-suave">
          No hay partidos por jugar. Crealos en{" "}
          <Link href="/partidos/" className="text-acento hover:underline">
            Partidos
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-4 rounded-2xl border border-borde bg-superficie px-3">
          {partidos.map((p) => (
            <li key={p.id} className="border-t border-borde first:border-t-0">
              {/* Navegación completa: la página lee el id al cargar */}
              <a
                href={`/partidos/vivo/?id=${p.id}`}
                className="flex items-center justify-between gap-3 py-3 text-sm hover:text-acento"
              >
                <span className="min-w-0">
                  <span className="block truncate text-texto">
                    {tituloPartido(p)}
                  </span>
                  <span className="block text-xs text-tenue">
                    {nombreEquipo(p.equipoId) ?? nombreDivision(p.divisionId)} ·{" "}
                    {fechaPartido(p.fecha)} · {p.hora}
                  </span>
                </span>
                <span className="shrink-0 text-acento">→</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
