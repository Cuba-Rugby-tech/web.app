"use client";

import { CampoRival } from "@/components/partidos/CampoRival";
import { clubDelRival } from "@/lib/clubes";
import { useMemo, useState } from "react";

import type { Equipo } from "@/components/equipos/useEquipos";
import { Opcion } from "@/components/lesiones/FormLesion";
import { fechaPartido } from "@/components/partidos/ItemPartido";
import { ESTADOS_DISPONIBILIDAD, puedeCompetir, type EstadoDisponibilidad } from "@/lib/disponibilidad";
import {
  ANOTACIONES,
  avisoPuntos,
  ESTADOS_PARTIDO,
  formacionAnterior,
  MAX_CAMISETA,
  puntosPlanilla,
  TITULARES,
  validarPartido,
  validarPlanilla,
  type Condicion,
  type DatosPartido,
  type EstadoPartido,
  type LineaPlanilla,
  type Partido,
  type Planilla,
} from "@/lib/partidos";
import { fechaLocal } from "@/lib/presentismo";
import type { Jugador } from "@/lib/types";

// Formulario de un partido: datos, resultado y planilla (camisetas 1–23 con tries, conversiones, penales, drops y tarjetas).

const input = "w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto [color-scheme:dark]";
const num = "w-10 rounded-md border border-borde bg-superficie px-1 py-1 text-center text-sm text-texto";

interface Fila extends Omit<LineaPlanilla, "camiseta"> {
  jugadorId: string;
}

function Campo({ titulo, id, children }: { titulo: string; id?: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm font-semibold text-texto">
        {titulo}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

const aFilas = (p: Planilla = {}): Fila[] => {
  const filas: Fila[] = Array.from({ length: MAX_CAMISETA }, () => ({ jugadorId: "" }));
  for (const [jugadorId, { camiseta, ...resto }] of Object.entries(p)) if (camiseta >= 1 && camiseta <= MAX_CAMISETA) filas[camiseta - 1] = { jugadorId, ...resto };
  return filas;
};

const aPlanilla = (filas: Fila[]): Planilla =>
  Object.fromEntries(
    filas.flatMap(({ jugadorId, ...resto }, i) => {
      if (!jugadorId) return [];
      const camiseta = i + 1;
      const { entro, ...stats } = resto;
      return [[jugadorId, camiseta > TITULARES ? { ...stats, camiseta, entro: !!entro } : { ...stats, camiseta }]];
    }),
  );
export function FormPartido({
  partido,
  divisionId,
  partidos,
  equipos,
  jugadores,
  onGuardar,
  onCancelar,
  onBorrar,
  estados = {},
  condiciones = {},
}: {
  estados?: Record<string, EstadoDisponibilidad>; // disponibilidad de hoy (para la convocatoria)
  condiciones?: Record<string, string>; // con qué juegan los "tocados"
  partido: Partido | null;
  divisionId: string;
  partidos: Partido[]; // de la división (para precargar la última formación)
  equipos: Equipo[]; // de la división (vacío si no tiene equipos)
  jugadores: Jugador[];
  onGuardar: (equipoId: string | null, datos: DatosPartido, planilla: Planilla, formacionDe?: string | null) => Promise<void>;
  onCancelar: () => void;
  onBorrar?: () => Promise<void>;
}) {
  // Cada partido es de un equipo (la convocatoria, en cambio, es de toda la división). Uno viejo sin equipo pide elegirlo al guardar.
  const [equipoId, setEquipoId] = useState(partido?.equipoId ?? (equipos.length === 1 ? equipos[0].id : ""));
  const [fecha, setFecha] = useState(partido?.fecha ?? fechaLocal());
  const [hora, setHora] = useState(partido?.hora ?? "15:30");
  const [rival, setRival] = useState(partido?.rival ?? "");
  // Partidos viejos sin rivalId: se asocian solos si el nombre coincide con un club de la URBA
  const [rivalId, setRivalId] = useState<string | null>(partido ? (partido.rivalId ?? clubDelRival(partido)?.id ?? null) : null);
  const [condicion, setCondicion] = useState<Condicion>(partido?.condicion ?? "local");
  const [lugar, setLugar] = useState(partido?.lugar ?? "");
  const [mapa, setMapa] = useState(partido?.mapa ?? "");
  const [torneo, setTorneo] = useState(partido?.torneo ?? "");
  const [estado, setEstado] = useState<EstadoPartido>(partido?.estado ?? "programado");
  const [pf, setPf] = useState(partido?.puntosFavor?.toString() ?? "");
  const [pc, setPc] = useState(partido?.puntosContra?.toString() ?? "");
  // Formación precargada: partido por jugar, sin planilla y que nunca se precargó → la última del mismo equipo
  const activos = useMemo(() => new Set(jugadores.map((j) => j.id)), [jugadores]);
  const sinPlanilla = !partido || (partido.estado === "programado" && Object.keys(partido.planilla ?? {}).length === 0 && partido.formacionDe === undefined);
  const previaDe = (eq: string, f: string, h: string) =>
    sinPlanilla ? formacionAnterior(partidos, { id: partido?.id, divisionId, equipoId: equipos.length ? eq || null : null, fecha: f, hora: h }, activos) : null;
  const [precarga, setPrecarga] = useState(() => previaDe(equipoId, fecha, hora));
  const [formacionDe, setFormacionDe] = useState<string | null | undefined>(precarga?.desde.id);
  const [tocada, setTocada] = useState(false); // ya la cambiaron a mano: no se vuelve a precargar
  const [filas, setFilas] = useState<Fila[]>(() => aFilas(precarga?.planilla ?? partido?.planilla));
  const conMinutos = filas.some((f) => typeof f.minutos === "number");
  const [verPlanilla, setVerPlanilla] = useState(!!precarga || (!!partido?.planilla && Object.keys(partido.planilla).length > 0));

  // Si cambian equipo, fecha u hora antes de tocar la planilla, se vuelve a buscar la formación
  function recalcular(eq: string, f: string, h: string) {
    if (tocada || !sinPlanilla) return;
    const p = previaDe(eq, f, h);
    setPrecarga(p);
    setFormacionDe(p?.desde.id);
    setFilas(aFilas(p?.planilla));
  }
  function vaciar() {
    setFilas(aFilas());
    setPrecarga(null);
    setFormacionDe(null);
    setTocada(true);
  }
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leer = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : null);
  const datos: DatosPartido = { fecha, hora, rival, rivalId, condicion, lugar, mapa, torneo, estado, puntosFavor: leer(pf), puntosContra: leer(pc) };
  const planilla = aPlanilla(filas);
  const aviso = avisoPuntos({ estado, puntosFavor: datos.puntosFavor, planilla });
  const elegidos = new Set(filas.map((f) => f.jugadorId).filter(Boolean));
  // Jugadores de la planilla que ya no están en la división (se conservan)
  const ausentes = Object.keys(partido?.planilla ?? {}).filter((jid) => !jugadores.some((j) => j.id === jid));

  // Partido por jugar: avisa si hay en la planilla alguien que no puede competir
  const noAptos = estado === "programado" ? [...elegidos].filter((jid) => estados[jid] && !puedeCompetir(estados[jid])) : [];
  const nombreDe = (jid: string) => {
    const j = jugadores.find((x) => x.id === jid);
    return j ? `${j.apellido}, ${j.nombre}` : "Jugador de otra división";
  };
  // "Tocados" (no 100%): pueden jugar, pero se marcan 🟠 para tenerlo en cuenta
  const tocados = estado === "programado" ? [...elegidos].filter((jid) => estados[jid] === "tocado") : [];
  const marca = (jid: string) =>
    estado === "programado" && estados[jid] && (!puedeCompetir(estados[jid]) || estados[jid] === "tocado") ? `${ESTADOS_DISPONIBILIDAD[estados[jid]].emoji} ` : "";

  const cambiar = (i: number, cambio: Partial<Fila>) => {
    setTocada(true);
    setFilas((fs) => fs.map((f, k) => (k === i ? { ...f, ...cambio } : f)));
  };

  async function guardar() {
    if (equipos.length && !equipoId) return setError("Elegí el equipo.");
    const e = validarPartido(datos) ?? validarPlanilla(planilla);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(equipos.length ? equipoId : null, datos, planilla, formacionDe);
    } catch (err) {
      setError(`No se pudo guardar: ${(err as Error).message}`);
      setGuardando(false);
    }
  }

  return (
    <div className="pb-6">
      {equipos.length > 0 && (
        <Campo titulo="Equipo">
          <div className="flex flex-wrap gap-2">
            {equipos.map((e) => (
              <Opcion key={e.id} activo={equipoId === e.id} onClick={() => {
                setEquipoId(e.id);
                recalcular(e.id, fecha, hora);
              }}>
                {e.nombreCompleto}
              </Opcion>
            ))}
          </div>
        </Campo>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo titulo="Fecha" id="p-fecha">
          <input id="p-fecha" type="date" value={fecha} onChange={(e) => {
              setFecha(e.target.value);
              recalcular(equipoId, e.target.value, hora);
            }} className={input} />
        </Campo>
        <Campo titulo="Hora" id="p-hora">
          <input id="p-hora" type="time" value={hora} onChange={(e) => {
              setHora(e.target.value);
              recalcular(equipoId, fecha, e.target.value);
            }} className={input} />
        </Campo>
      </div>

      <Campo titulo="Rival" id="p-rival">
        <CampoRival
          rival={rival}
          rivalId={rivalId}
          onCambiar={(r, id) => {
            setRival(r);
            setRivalId(id);
          }}
          clase={input}
        />
      </Campo>

      <Campo titulo="Condición">
        <div className="flex gap-2">
          <Opcion activo={condicion === "local"} onClick={() => setCondicion("local")}>
            Local
          </Opcion>
          <Opcion activo={condicion === "visitante"} onClick={() => setCondicion("visitante")}>
            Visitante
          </Opcion>
        </div>
      </Campo>

      {/* Al crear: sin Torneo ni Estado (nace "Programado"). Al editar se ven, para cargar el resultado. */}
      <div className={partido ? "grid grid-cols-2 gap-3" : ""}>
        <Campo titulo="Lugar (opcional)" id="p-lugar">
          <input id="p-lugar" value={lugar} maxLength={80} onChange={(e) => setLugar(e.target.value)} className={input} />
        </Campo>
        {partido && (
          <Campo titulo="Torneo (opcional)" id="p-torneo">
            <input id="p-torneo" value={torneo} maxLength={60} onChange={(e) => setTorneo(e.target.value)} className={input} />
          </Campo>
        )}
      </div>

      <Campo titulo="Ubicación en Google Maps (opcional)" id="p-mapa">
        <input
          id="p-mapa"
          value={mapa}
          maxLength={300}
          inputMode="url"
          placeholder="https://maps.app.goo.gl/…"
          onChange={(e) => setMapa(e.target.value)}
          className={input}
        />
      </Campo>

      {partido && (
        <Campo titulo="Estado">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ESTADOS_PARTIDO) as EstadoPartido[]).map((s) => (
              <Opcion key={s} activo={estado === s} onClick={() => setEstado(s)}>
                {ESTADOS_PARTIDO[s]}
              </Opcion>
            ))}
          </div>
        </Campo>
      )}

      {estado === "jugado" && (
        <div className="grid grid-cols-2 gap-3">
          <Campo titulo="Puntos a favor" id="p-pf">
            <input id="p-pf" inputMode="numeric" value={pf} onChange={(e) => setPf(e.target.value)} className={input} />
          </Campo>
          <Campo titulo="Puntos en contra" id="p-pc">
            <input id="p-pc" inputMode="numeric" value={pc} onChange={(e) => setPc(e.target.value)} className={input} />
          </Campo>
        </div>
      )}

      {/* Planilla */}
      <div className="mt-6 border-t border-borde pt-4">
        <button type="button" onClick={() => setVerPlanilla(!verPlanilla)} className="flex w-full items-center justify-between text-left">
          <span className="text-sm font-semibold text-texto">
            Planilla <span className="font-normal text-tenue">· {elegidos.size} jugadores · {puntosPlanilla(planilla)} puntos</span>
          </span>
          <span className="text-acento">{verPlanilla ? "▲" : "▼"}</span>
        </button>

        {precarga && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-acento/40 bg-acento/10 p-2 text-sm">
            <span className="text-texto">
              Formación precargada del partido vs. {precarga.desde.rival} ({fechaPartido(precarga.desde.fecha)})
            </span>
            <button type="button" onClick={vaciar} className="text-red-300 hover:underline">
              Vaciar
            </button>
          </div>
        )}
        {aviso && <p className="mt-2 rounded-xl bg-amber-400/10 p-2 text-sm text-amber-200">⚠ {aviso}</p>}
        {noAptos.length > 0 && (
          <p className="mt-2 rounded-xl bg-red-500/10 p-2 text-sm text-red-300">
            ⚠ No pueden competir hoy:{" "}
            {noAptos.map((jid) => `${nombreDe(jid)} (${ESTADOS_DISPONIBILIDAD[estados[jid]].emoji} ${ESTADOS_DISPONIBILIDAD[estados[jid]].texto.toLowerCase()})`).join(", ")}.
          </p>
        )}
        {tocados.length > 0 && (
          <p className="mt-2 rounded-xl bg-orange-400/10 p-2 text-sm text-orange-200">
            {ESTADOS_DISPONIBILIDAD.tocado.emoji} Juegan tocados (no 100%):{" "}
            {tocados.map((jid) => (condiciones[jid] ? `${nombreDe(jid)} (${condiciones[jid]})` : nombreDe(jid))).join(", ")}.
          </p>
        )}

        {verPlanilla && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-tenue">
                  <th className="py-1 text-left font-medium">#</th>
                  <th className="py-1 text-left font-medium">Jugador</th>
                  {ANOTACIONES.map((a) => (
                    <th key={a.id} className="py-1 font-medium" title={a.texto}>
                      {a.corto}
                    </th>
                  ))}
                  <th className="py-1 font-medium" title="Amarillas">
                    🟨
                  </th>
                  <th className="py-1 font-medium" title="Roja">
                    🟥
                  </th>
                  {conMinutos && (
                    <th className="py-1 font-medium" title="Minutos jugados (del partido en vivo)">
                      Min
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => {
                  const camiseta = i + 1;
                  const suplente = camiseta > TITULARES;
                  return (
                    <tr key={camiseta} className={`border-t border-borde ${camiseta === TITULARES + 1 ? "border-t-2 border-t-acento/40" : ""}`}>
                      <td className="py-1 pr-1 text-suave">{camiseta}</td>
                      <td className="py-1 pr-1">
                        <div className="flex items-center gap-1">
                          <select
                            aria-label={`Camiseta ${camiseta}`}
                            value={f.jugadorId}
                            onChange={(e) => cambiar(i, { jugadorId: e.target.value })}
                            className="w-40 rounded-md border border-borde bg-superficie px-1 py-1 text-sm text-texto [color-scheme:dark]"
                          >
                            <option value="">—</option>
                            {ausentes.includes(f.jugadorId) && <option value={f.jugadorId}>Jugador de otra división</option>}
                            {jugadores
                              .filter((j) => j.id === f.jugadorId || !elegidos.has(j.id))
                              .map((j) => (
                                <option key={j.id} value={j.id}>
                                  {marca(j.id)}
                                  {j.apellido}, {j.nombre}
                                </option>
                              ))}
                          </select>
                          {suplente && f.jugadorId && (
                            <label className="flex items-center gap-1 text-xs text-suave" title="Ingresó al partido">
                              <input type="checkbox" checked={!!f.entro} onChange={(e) => cambiar(i, { entro: e.target.checked })} />
                              Entró
                            </label>
                          )}
                        </div>
                      </td>
                      {ANOTACIONES.map((a) => (
                        <td key={a.id} className="py-1 text-center">
                          <input
                            aria-label={`${a.texto} camiseta ${camiseta}`}
                            inputMode="numeric"
                            disabled={!f.jugadorId}
                            value={f[a.id] || ""}
                            onChange={(e) => cambiar(i, { [a.id]: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                            className={`${num} disabled:opacity-30`}
                          />
                        </td>
                      ))}
                      <td className="py-1 text-center">
                        <input
                          aria-label={`Amarillas camiseta ${camiseta}`}
                          inputMode="numeric"
                          disabled={!f.jugadorId}
                          value={f.amarilla || ""}
                          onChange={(e) => cambiar(i, { amarilla: Math.min(2, Number(e.target.value.replace(/\D/g, "")) || 0) })}
                          className={`${num} w-8 disabled:opacity-30`}
                        />
                      </td>
                      <td className="py-1 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Roja camiseta ${camiseta}`}
                          disabled={!f.jugadorId}
                          checked={!!f.roja}
                          onChange={(e) => cambiar(i, { roja: e.target.checked ? 1 : 0 })}
                        />
                      </td>
                      {conMinutos && <td className="py-1 text-center text-suave">{f.jugadorId && typeof f.minutos === "number" ? `${f.minutos}'` : ""}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-tenue">1–15 titulares · 16–23 suplentes (marcá si entraron). T try 5 · C conversión 2 · P penal 3 · D drop 3.</p>
          </div>
        )}
      </div>

      {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button onClick={guardar} disabled={guardando} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-60">
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button onClick={onCancelar} className="text-sm text-suave hover:underline">
          Cancelar
        </button>
        {onBorrar && (
          <button onClick={onBorrar} className="ml-auto text-sm text-red-300 hover:underline">
            Borrar partido
          </button>
        )}
      </div>
    </div>
  );
}
