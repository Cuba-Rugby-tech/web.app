"use client";

import Link from "next/link";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

import { leerCitasDelJugador } from "@/components/citas/datos";
import { DetalleCita } from "@/components/citas/DetalleCita";
import { leerIndividuales, leerMisAvisos, leerObjetivos, leerRutinas } from "@/components/gimnasio/datos";
import { leerHidratacion } from "@/components/nutricion/datos";
import { useVisibilidadJugador } from "@/components/navegacion/useVisibilidadJugador";
import { leerTestsJugador } from "@/components/tests/datos";
import { TituloConEscudos } from "@/components/partidos/EscudoRival";
import { proximasActividades, proximosPartidos, type Actividad, type CitaAgenda, type PartidoAgenda } from "@/lib/agenda";
import { deFecha, type DiasLibres, type TemporadasDivision } from "@/lib/calendario";
import { getDb } from "@/lib/firebase/client";
import { tipoPuesto } from "@/lib/equipos";
import { lunesDe, rutinasPara } from "@/lib/gimnasio";
import type { Horario } from "@/lib/horarios";
import { fechaLocal } from "@/lib/presentismo";
import { formatoValor, testPorId } from "@/lib/tests";
import type { Perfil } from "@/lib/types";

// Inicio del jugador: dar el presente, su agenda (entrenamientos, gimnasio, partidos y citas), sus próximos 3 partidos, gimnasio, tests, nutrición y,
// al final, lesiones. Cada bloque carga por separado: si uno falla, los demás se ven igual.

interface Datos {
  agenda: Actividad[] | null;
  partidos: PartidoAgenda[] | null; // los próximos 3, aunque falte mucho
  nombre: string | null; // de su ficha (en "Ver como", el perfil trae el nombre del admin)
  gimnasio: { hechas: number; objetivo: number } | null;
  ultimoTest: { nombre: string; valor: string; fecha: string } | null | undefined; // null = sin tests
  aguaHoyMl: number | null;
}

const corto = (f: string) => {
  const d = deFecha(f);
  return `${["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

function nombreDia(f: string, hoy: string) {
  if (f === hoy) return "Hoy";
  const a = deFecha(hoy);
  a.setDate(a.getDate() - 1);
  if (f === fechaLocal(a)) return "Ayer";
  const m = deFecha(hoy);
  m.setDate(m.getDate() + 1);
  return f === fechaLocal(m) ? "Mañana" : corto(f);
}

async function leerAgenda(jugadorId: string, hoy: string): Promise<Pick<Datos, "agenda" | "partidos" | "nombre">> {
  const j = (await getDoc(doc(getDb(), "jugadores", jugadorId))).data();
  const div = String(j?.divisionActual ?? "");
  const nombre = (j?.nombre as string | undefined)?.trim() || null;
  if (!div) return { agenda: [], partidos: [], nombre };
  const [d, ps, citas, rutinas, individuales] = await Promise.all([
    getDoc(doc(getDb(), "divisiones", div)),
    // Una sola igualdad (sin índice compuesto); las fechas pasadas las filtra proximasActividades
    getDocs(query(collection(getDb(), "agendaPartidos"), where("divisionId", "==", div))),
    // Sus citas y las de su división; si fallan, la agenda se muestra igual
    leerCitasDelJugador(jugadorId, div).catch(() => []),
    // Sus rutinas de gimnasio (de su grupo y las individuales); si fallan, la agenda se muestra igual
    leerRutinas(div).catch(() => []),
    leerIndividuales(jugadorId).catch(() => []),
  ]);
  const x = d.data();
  const partidos = ps.docs.map((p) => ({ id: p.id, ...(p.data() as Omit<PartidoAgenda, "id">) }));
  const equipoId = (j?.equipoActual as string | null | undefined) ?? null;
  const agenda = proximasActividades({
    hoy,
    horarios: (x?.horarios ?? []) as Horario[],
    libres: x?.diasLibres as DiasLibres | undefined,
    temporadas: x?.temporadas as TemporadasDivision | undefined,
    partidos,
    equipoId,
    citas,
    rutinas: [...rutinasPara(rutinas, tipoPuesto({ puestoNumero: j?.puestoNumero ?? null, puestoNombre: j?.puestoNombre ?? "" })), ...individuales],
  });
  return { agenda, partidos: proximosPartidos(partidos, hoy, equipoId), nombre };
}

async function leerGimnasio(jugadorId: string, hoy: string) {
  const j = (await getDoc(doc(getDb(), "jugadores", jugadorId))).data();
  const div = String(j?.divisionActual ?? "");
  const [avisos, obj] = await Promise.all([leerMisAvisos(jugadorId), div ? leerObjetivos([div]) : Promise.resolve({} as Record<string, number>)]);
  const lunes = lunesDe(hoy);
  return { hechas: avisos.filter((a) => lunesDe(a.fecha) === lunes).length, objetivo: obj[div] ?? 0 };
}

async function leerUltimoTest(jugadorId: string) {
  const rs = await leerTestsJugador(jugadorId);
  let mejor: { nombre: string; valor: string; fecha: string } | null = null;
  for (const [id, porFecha] of Object.entries(rs)) {
    const t = testPorId(id);
    if (!t || !porFecha) continue;
    for (const [fecha, v] of Object.entries(porFecha)) {
      if (!mejor || fecha > mejor.fecha) mejor = { nombre: t.nombre, valor: `${formatoValor(t, v)} ${t.tiempo ? "" : t.unidad}`.trim(), fecha };
    }
  }
  return mejor;
}

const Tarjeta = ({ titulo, extra, children }: { titulo: string; extra?: React.ReactNode; children: React.ReactNode }) => (
  <section className="mt-3 rounded-2xl border border-borde bg-superficie p-5">
    <div className="flex items-center justify-between gap-3">
      <h2 className="etiqueta text-tenue">{titulo}</h2>
      {extra}
    </div>
    {children}
  </section>
);

const Boton = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="etiqueta corte-angulo bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90">
    {children}
  </Link>
);

const Enlace = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="text-sm text-acento hover:underline">
    {children}
  </Link>
);

export function InicioJugador({ perfil }: { perfil: Perfil }) {
  const jugadorId = perfil.jugadorId;
  const hoy = fechaLocal();
  const [datos, setDatos] = useState<Datos>({ agenda: null, partidos: null, nombre: null, gimnasio: null, ultimoTest: undefined, aguaHoyMl: null });
  // Módulos de su división (admin y Capitanía los apagan): se muestran recién cuando se sabe
  const vis = useVisibilidadJugador(perfil);
  const [cita, setCita] = useState<CitaAgenda | null>(null); // detalle abierto

  useEffect(() => {
    if (!jugadorId) return;
    const poner = (p: Partial<Datos>) => setDatos((d) => ({ ...d, ...p }));
    leerAgenda(jugadorId, hoy).then(poner).catch(() => poner({ agenda: [], partidos: [] }));
    leerGimnasio(jugadorId, hoy).then((gimnasio) => poner({ gimnasio })).catch(() => {});
    leerUltimoTest(jugadorId).then((ultimoTest) => poner({ ultimoTest })).catch(() => poner({ ultimoTest: null }));
    leerHidratacion(jugadorId, [hoy]).then(([d]) => poner({ aguaHoyMl: d.totalMl })).catch(() => {});
  }, [jugadorId, hoy]);

  // Agenda agrupada por día
  // Los días de gimnasio, solo si la división tiene el módulo activo
  const dias: [string, Actividad[]][] = [];
  for (const a of (datos.agenda ?? []).filter((x) => x.tipo !== "gimnasio" || vis?.gimnasio)) {
    const ult = dias.at(-1);
    if (ult && ult[0] === a.fecha) ult[1].push(a);
    else dias.push([a.fecha, [a]]);
  }

  return (
    <div className="max-w-xl">
      {cita && <DetalleCita cita={cita} onCerrar={() => setCita(null)} />}
      <h1 className="titulo text-4xl text-texto">Inicio</h1>
      <p className="etiqueta mt-1 text-acento">Hola, {(datos.nombre ?? perfil.nombre).split(" ")[0]}</p>
      {vis?.presente && (
        <Link href="/presentismo/qr/" className="etiqueta corte-angulo mt-6 inline-block bg-acento px-6 py-3 text-fondo hover:bg-acento/90">
          Dar el presente
        </Link>
      )}

      <div className="mt-6">
        <Tarjeta titulo="Próximas actividades">
          {!jugadorId ? (
            <p className="mt-2 text-sm text-suave">Tu cuenta no está vinculada a una ficha.</p>
          ) : datos.agenda === null ? (
            <p className="mt-2 text-sm text-tenue">Cargando…</p>
          ) : dias.length === 0 ? (
            <p className="mt-2 text-sm text-suave">No hay entrenamientos, partidos ni citas en los próximos 14 días.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {dias.map(([f, xs]) => (
                <li key={f}>
                  <p className="etiqueta text-xs text-acento">{nombreDia(f, hoy)}</p>
                  <ul className="mt-1 space-y-1">
                    {xs.map((a, i) => (
                      <li key={i} className="flex items-baseline gap-3 text-sm">
                        {a.hora && <span className="w-12 shrink-0 tabular-nums text-suave">{a.hora}</span>}
                        <span className="min-w-0">
                          {a.cita ? (
                            <button onClick={() => setCita(a.cita!)} className="text-left font-semibold text-acento hover:underline">
                              {a.icono ? `${a.icono} ` : ""}
                              {a.texto} ›
                              {a.cita.devolucion && (
                                <span className="etiqueta ml-2 rounded-md bg-acento/15 px-1.5 py-0.5 text-xs text-acento">Devolución</span>
                              )}
                            </button>
                          ) : (
                            <span className={a.tipo === "entrenamiento" ? "text-texto" : "font-semibold text-texto"}>
                              {a.tipo === "partido" ? "🏉 " : a.icono ? `${a.icono} ` : ""}
                              {a.texto}
                            </span>
                          )}
                          {a.lugar && <span className="text-tenue"> · {a.lugar}</span>}
                          {a.nota && <span className="block truncate text-xs text-suave">{a.nota}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        {jugadorId && (
          <Tarjeta titulo="Próximos partidos">
            {datos.partidos === null ? (
              <p className="mt-2 text-sm text-tenue">Cargando…</p>
            ) : datos.partidos.length === 0 ? (
              <p className="mt-2 text-sm text-suave">Todavía no hay partidos programados.</p>
            ) : (
              <ul className="mt-2 divide-y divide-borde">
                {datos.partidos.map((x) => {
                  const [dia, fecha] = corto(x.fecha).split(" ");
                  return (
                    <li key={x.id} className="flex items-start gap-3 py-3">
                      {/* Fecha a la altura de los escudos; hora y lugar abajo */}
                      <p className="flex h-7 w-20 shrink-0 items-center gap-1.5">
                        <span className="etiqueta text-[11px] text-tenue">{dia}</span>
                        <span className="titulo text-base text-texto">{fecha}</span>
                      </p>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-texto">
                          <TituloConEscudos p={x} tam={28} cortar />
                        </p>
                        <p className="mt-1 text-sm text-suave">
                          {x.hora} · {x.lugar || "Lugar a confirmar"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Tarjeta>
        )}

        {vis?.gimnasio && (
          <Tarjeta titulo="Gimnasio">
            <p className="mt-2 text-sm text-suave">
              {datos.gimnasio
                ? datos.gimnasio.objetivo
                  ? `Esta semana: ${datos.gimnasio.hechas} de ${datos.gimnasio.objetivo} sesiones.`
                  : `Esta semana: ${datos.gimnasio.hechas} ${datos.gimnasio.hechas === 1 ? "sesión" : "sesiones"}.`
                : "Tus rutinas y el aviso de cada sesión que hacés."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <Boton href="/gimnasio/mio/">✓ Avisar una sesión</Boton>
              <Enlace href="/gimnasio/mio/">Ver mis rutinas →</Enlace>
            </div>
          </Tarjeta>
        )}

        {vis?.tests && (
          <Tarjeta titulo="Tus tests físicos" extra={<Enlace href="/tests/mios/">Ver todos →</Enlace>}>
            <p className="mt-2 text-sm text-suave">
              {datos.ultimoTest
                ? `Último: ${datos.ultimoTest.nombre} · ${datos.ultimoTest.valor} (${corto(datos.ultimoTest.fecha)}).`
                : datos.ultimoTest === null
                  ? "Todavía no tenés tests cargados."
                  : "Tus resultados, cómo cambiaron y el estándar de tu división."}
            </p>
          </Tarjeta>
        )}

        {vis?.nutricion && (
          <Tarjeta titulo="Nutrición">
            <p className="mt-2 text-sm text-suave">
              {datos.aguaHoyMl !== null
                ? `Agua de hoy: ${(datos.aguaHoyMl / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} l.`
                : "Tu resumen, el agua que tomás y tu peso en casa."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <Boton href="/nutricion/registro/">💧 Cargar agua</Boton>
              <Enlace href="/nutricion/">Ver mi resumen →</Enlace>
            </div>
          </Tarjeta>
        )}

        <Tarjeta titulo="Lesiones">
          <p className="mt-2 text-sm text-suave">¿Te lesionaste? Avisalo en cualquier momento; lo revisa tu staff o el médico.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Boton href="/lesiones/mias/?avisar=1">🩹 Avisar una lesión</Boton>
            <Enlace href="/lesiones/mias/">Ver mis lesiones →</Enlace>
          </div>
        </Tarjeta>
      </div>
    </div>
  );
}
