"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useDivisiones } from "@/components/divisiones/useDivisiones";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { abrirSesion, leerCheckins, leerSesion, type Sesion } from "@/components/presentismo/datos";
import { DIVISIONES, nombreDivision, RAMAS } from "@/lib/estructura";
import { esLibre, sinActividad } from "@/lib/calendario";
import { entrenamientosDelDia, LUGARES, nombreDia, diaISO, type Horario } from "@/lib/horarios";
import { fechaLocal, idSesion } from "@/lib/presentismo";
import { esStaff } from "@/lib/types";

interface Programado extends Horario {
  divisionId: string;
  id: string;
}

export default function PresentismoPage() {
  const sesion = useAuth();
  const router = useRouter();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;

  // Divisiones en las que puede tomar lista
  const permitidas = useMemo(
    () =>
      !perfil
        ? []
        : perfil.rol === "admin" || perfil.rol === "coordinacion"
          ? DIVISIONES.map((d) => d.id)
          : esStaff(perfil.rol)
            ? (perfil.divisiones ?? [])
            : [],
    [perfil],
  );
  const puede = permitidas.length > 0;
  const { divisiones } = useDivisiones(puede);

  const [fecha, setFecha] = useState(fechaLocal());

  // ?fecha=AAAA-MM-DD (desde las listas pendientes del Inicio)
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("fecha");
    if (f && /^\d{4}-\d{2}-\d{2}$/.test(f) && f <= fechaLocal()) setFecha(f);
  }, []);
  const [estado, setEstado] = useState<Record<string, Sesion | null>>({});
  const [porQR, setPorQR] = useState<Record<string, number>>({});
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Entrenamientos programados para la fecha elegida, según los horarios de cada división
  const programados: Programado[] = useMemo(() => {
    if (!divisiones) return [];
    const [a, m, d] = fecha.split("-").map(Number);
    const dia = new Date(a, m - 1, d);
    return RAMAS.flatMap((r) => r.divisiones)
      .filter((id) => permitidas.includes(id) && !sinActividad(divisiones[id]?.diasLibres, divisiones[id]?.temporadas, fecha))
      .flatMap((divisionId) =>
        entrenamientosDelDia(divisiones[divisionId]?.horarios ?? [], dia).map((h) => ({
          ...h,
          divisionId,
          id: idSesion(divisionId, fecha, h.hora),
        })),
      );
  }, [divisiones, fecha, permitidas]);

  // Divisiones con día libre en la fecha elegida (calendario)
  const libres = divisiones
    ? RAMAS.flatMap((r) => r.divisiones).filter((id) => permitidas.includes(id) && esLibre(divisiones[id]?.diasLibres, fecha))
    : [];

  // ¿Ya se tomó lista? (los ids son fijos: se leen directo, sin consultas)
  useEffect(() => {
    let vigente = true;
    Promise.all(programados.map(async (p) => [p.id, await leerSesion(p.id).catch(() => null)] as const)).then(
      (pares) => vigente && setEstado(Object.fromEntries(pares)),
    );
    Promise.all(
      programados.map(async (p) => [p.id, Object.keys(await leerCheckins(p.id, p.divisionId).catch(() => ({}))).length] as const),
    ).then((pares) => vigente && setPorQR(Object.fromEntries(pares)));
    return () => {
      vigente = false;
    };
  }, [programados]);

  async function tomarLista(datos: { divisionId: string; fecha: string; hora: string; lugar: string }) {
    if (sesion.estado !== "conSesion") return;
    setError(null);
    setAbriendo(`${datos.divisionId}_${datos.hora}`);
    try {
      const id = await abrirSesion({ ...datos, uid: sesion.user.uid });
      router.push(`/presentismo/lista/?s=${encodeURIComponent(id)}`);
    } catch (e) {
      setError(`No se pudo abrir la lista: ${(e as Error).message}`);
      setAbriendo(null);
    }
  }

  // Sesión extra
  const [extra, setExtra] = useState({ divisionId: "", hora: "19:30", lugar: LUGARES[0] });
  const [dY, dM, dD] = fecha.split("-").map(Number);
  const esHoy = fecha === fechaLocal();

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Presentismo</h1>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puede ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Toman lista el staff de cada división, Capitanía y admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="etiqueta text-acento">
                {esHoy ? "Hoy · " : ""}
                {nombreDia(diaISO(new Date(dY, dM - 1, dD)))} {fecha.split("-").reverse().join("/")}
              </p>
              <input
                type="date"
                value={fecha}
                max={fechaLocal()}
                onChange={(e) => e.target.value && setFecha(e.target.value)}
                aria-label="Fecha"
                className="rounded-xl border border-borde px-3 py-1.5 text-sm"
              />
              {(perfil?.rol === "admin" || perfil?.rol === "coordinacion") && (
                <Link href="/presentismo/cartel/" className="ml-auto text-sm text-acento hover:underline">
                  Cartel QR para el vestuario
                </Link>
              )}
              {!esHoy && (
                <button onClick={() => setFecha(fechaLocal())} className="text-sm text-acento hover:underline">
                  Volver a hoy
                </button>
              )}
            </div>

            {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}

            <section className="mt-6">
              <h2 className="etiqueta text-tenue">Entrenamientos programados</h2>
              {libres.length > 0 && (
                <p className="mt-3 rounded-2xl border border-borde bg-superficie p-4 text-sm text-suave">
                  🌴 Día libre:{" "}
                  {libres.map((id, i) => (
                    <span key={id}>
                      {i > 0 && ", "}
                      <b className="text-texto">{nombreDivision(id)}</b>
                      {divisiones?.[id]?.diasLibres?.[fecha] ? ` (${divisiones[id].diasLibres![fecha]})` : ""}
                    </span>
                  ))}
                  . No hay listas que tomar.
                </p>
              )}
              {!divisiones ? (
                <p className="mt-3 text-tenue">Cargando…</p>
              ) : programados.length === 0 ? (
                libres.length > 0 ? null : (
                <p className="mt-3 rounded-2xl border border-borde bg-superficie p-5 text-sm text-suave">
                  No hay entrenamientos programados para este día. Los horarios se cargan en{" "}
                  <Link href="/admin/divisiones/" className="text-acento underline">
                    Divisiones
                  </Link>
                  . También podés crear una sesión extra.
                </p>
                )
              ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {programados.map((p) => {
                    const s = estado[p.id];
                    const t = s?.totales;
                    return (
                      <li key={p.id} className="flex flex-col rounded-2xl border border-borde bg-superficie p-5">
                        <p className="titulo text-2xl text-texto">{nombreDivision(p.divisionId)}</p>
                        <p className="text-sm text-suave">
                          {p.hora} · {p.lugar}
                        </p>
                        <p className="mt-2 text-sm">
                          {s === undefined ? (
                            <span className="text-tenue">…</span>
                          ) : t ? (
                            <span className="text-green-300">
                              ✓ {t.presentes} presentes · {t.ausentes} ausentes
                              {t.sinMarcar ? ` · ${t.sinMarcar} sin marcar` : ""}
                            </span>
                          ) : (
                            <span className="text-amber-300">Lista sin tomar</span>
                          )}
                        </p>
                        {!!porQR[p.id] && (
                          <p className="mt-1 text-sm text-acento">📱 {porQR[p.id]} dieron el presente por QR</p>
                        )}
                        <button
                          onClick={() => tomarLista({ divisionId: p.divisionId, fecha, hora: p.hora, lugar: p.lugar })}
                          disabled={!!abriendo}
                          className="etiqueta corte-angulo mt-4 self-start bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 disabled:opacity-50"
                        >
                          {abriendo === `${p.divisionId}_${p.hora}` ? "Abriendo…" : t ? "Ver / editar lista" : "Tomar lista"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="mt-8 rounded-2xl border border-borde bg-superficie p-5">
              <h2 className="etiqueta text-tenue">Sesión extra</h2>
              <p className="mt-1 text-sm text-suave">Para un entrenamiento fuera del calendario, en la fecha elegida arriba.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  value={extra.divisionId}
                  onChange={(e) => setExtra({ ...extra, divisionId: e.target.value })}
                  aria-label="División"
                  className="rounded-lg border border-borde px-2 py-1.5 text-sm"
                >
                  <option value="">División…</option>
                  {DIVISIONES.filter((d) => permitidas.includes(d.id)).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={extra.hora}
                  onChange={(e) => setExtra({ ...extra, hora: e.target.value })}
                  aria-label="Hora"
                  className="rounded-lg border border-borde px-2 py-1.5 text-sm"
                />
                <select
                  value={extra.lugar}
                  onChange={(e) => setExtra({ ...extra, lugar: e.target.value })}
                  aria-label="Lugar"
                  className="rounded-lg border border-borde px-2 py-1.5 text-sm"
                >
                  {LUGARES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => tomarLista({ ...extra, fecha })}
                  disabled={!extra.divisionId || !/^\d{2}:\d{2}$/.test(extra.hora) || !!abriendo}
                  className="rounded-lg bg-acento px-4 py-1.5 text-sm font-semibold text-fondo disabled:opacity-40"
                >
                  Tomar lista
                </button>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
