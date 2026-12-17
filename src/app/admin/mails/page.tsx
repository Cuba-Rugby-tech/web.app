"use client";

import { collection, getDocs } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { dominioDe, dominiosAVerificar, mxEsGoogle, resumirMails, type TipoDominio } from "@/lib/dominiosMail";
import { DIVISIONES, nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

// Mails de los jugadores por dominio (solo admins). Muestra únicamente totales: ningún mail.
// Sirve para decidir el login: cuántos pueden entrar con Google (Gmail o Google Workspace) y cuántos no.
// Para saber si un dominio usa Google Workspace se consultan sus registros MX en DNS público (solo el dominio).

const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");
const ETIQUETA: Record<TipoDominio, string> = { gmail: "Gmail", workspace: "Workspace", otro: "Otro" };

interface Datos {
  invitaciones: { email: string; jugadorId?: string }[];
  division: Map<string, string | undefined>;
}

async function consultarMx(dominio: string): Promise<boolean> {
  const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(dominio)}&type=MX`);
  if (!r.ok) throw new Error(String(r.status));
  const j = (await r.json()) as { Answer?: { type: number; data: string }[] };
  return mxEsGoogle((j.Answer ?? []).filter((a) => a.type === 15).map((a) => a.data));
}

export default function MailsPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const esAdmin = perfil?.rol === "admin";
  const sinPermiso = sesion.estado === "conSesion" && sesion.perfil !== "cargando" && !esAdmin;
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Set<string>>(new Set());
  const [verif, setVerif] = useState({ hechos: 0, total: 0, fallidos: 0 });

  useEffect(() => {
    if (!esAdmin) return;
    const db = getDb();
    Promise.all([getDocs(collection(db, "invitaciones")), getDocs(collection(db, "jugadores"))])
      .then(([inv, jug]) => {
        const jugadores = new Map(
          jug.docs.map((d) => [d.id, d.data() as { divisionActual?: string; activo?: boolean }]),
        );
        // Solo jugadores activos (las invitaciones sin jugador vinculado se cuentan aparte)
        const invitaciones = inv.docs
          .map((d) => ({ email: d.id, jugadorId: (d.data().jugadorId as string | undefined) ?? undefined }))
          .filter((i) => !i.jugadorId || jugadores.get(i.jugadorId)?.activo !== false);
        setDatos({
          invitaciones,
          division: new Map([...jugadores].map(([id, j]) => [id, j.divisionActual])),
        });
      })
      .catch((e) => setError((e as Error).message));
  }, [esAdmin]);

  // Verifica por DNS (MX) qué dominios usan Google Workspace, de a 8 en paralelo
  useEffect(() => {
    if (!datos) return;
    let cancelado = false;
    const pendientes = dominiosAVerificar(datos.invitaciones.map((i) => dominioDe(i.email)));
    setVerif({ hechos: 0, total: pendientes.length, fallidos: 0 });
    (async () => {
      for (let i = 0; i < pendientes.length && !cancelado; i += 8) {
        const lote = pendientes.slice(i, i + 8);
        const res = await Promise.allSettled(lote.map(consultarMx));
        if (cancelado) return;
        const google = lote.filter((_, k) => res[k].status === "fulfilled" && (res[k] as PromiseFulfilledResult<boolean>).value);
        const fallidos = res.filter((r) => r.status === "rejected").length;
        if (google.length) setWorkspace((w) => new Set([...w, ...google]));
        setVerif((v) => ({ ...v, hechos: v.hechos + lote.length, fallidos: v.fallidos + fallidos }));
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [datos]);

  const resumen = useMemo(
    () =>
      datos &&
      resumirMails(
        datos.invitaciones,
        (id) => datos.division.get(id),
        DIVISIONES.map((d) => d.id),
        workspace,
      ),
    [datos, workspace],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Mails de jugadores</h1>
        {sesion.estado === "sinSesion" ? (
          <p className="mt-6 text-sm text-suave">
            <Link href="/cuenta/" className="underline">
              Ingresá
            </Link>{" "}
            para ver esta sección.
          </p>
        ) : sinPermiso ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es solo para admins.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave">
              Cuántos jugadores activos pueden entrar con Google, según los mails importados de BD.UAR. Solo totales: no se
              muestra ningún mail. <b>Workspace</b> son dominios cuyo correo lo recibe Google (se verifica por DNS). Ojo: un
              mail de &quot;Otros&quot; también puede tener cuenta de Google, así que &quot;Otros&quot; es el máximo de
              jugadores que podrían no poder entrar con Google.
            </p>
            {error && <p className="mt-6 text-sm text-red-400">No se pudieron leer los datos: {error}</p>}
            {!resumen && !error && <p className="mt-6 text-sm text-tenue">Cargando…</p>}
            {resumen && (
              <>
                <p className="mt-4 text-xs text-tenue">
                  {verif.hechos < verif.total
                    ? `Verificando dominios… ${verif.hechos}/${verif.total}`
                    : `Dominios verificados: ${verif.total}`}
                  {verif.fallidos > 0 && ` · ${verif.fallidos} no se pudieron verificar (cuentan como Otros)`}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Con mail", resumen.total, ""],
                    ["Gmail", resumen.gmail, pct(resumen.gmail, resumen.total)],
                    ["Workspace", resumen.workspace, pct(resumen.workspace, resumen.total)],
                    ["Otros", resumen.otros, pct(resumen.otros, resumen.total)],
                  ].map(([t, n, p]) => (
                    <div key={t} className="rounded-2xl border border-borde bg-superficie p-4">
                      <p className="etiqueta text-tenue">{t}</p>
                      <p className="titulo mt-1 text-3xl text-texto">{n}</p>
                      {p && <p className="text-sm text-suave">{p}</p>}
                    </div>
                  ))}
                </div>

                <h2 className="etiqueta mt-8 text-tenue">Por división</h2>
                <div className="mt-2 overflow-x-auto rounded-2xl border border-borde bg-superficie">
                  <table className="w-full text-sm">
                    <thead className="text-left text-tenue">
                      <tr>
                        <th className="px-3 py-2 font-medium">División</th>
                        <th className="px-3 py-2 text-right font-medium">Mails</th>
                        <th className="px-3 py-2 text-right font-medium">Gmail</th>
                        <th className="px-3 py-2 text-right font-medium">Wksp</th>
                        <th className="px-3 py-2 text-right font-medium">Otros</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumen.divisiones.map((d) => {
                        const otros = d.total - d.gmail - d.workspace;
                        return (
                          <tr key={d.division} className="border-t border-borde text-texto">
                            <td className="px-3 py-2">{d.division ? nombreDivision(d.division) : "Sin jugador vinculado"}</td>
                            <td className="px-3 py-2 text-right">{d.total}</td>
                            <td className="px-3 py-2 text-right">{d.gmail}</td>
                            <td className="px-3 py-2 text-right">{d.workspace}</td>
                            <td className="px-3 py-2 text-right">
                              {otros} <span className="text-tenue">({pct(otros, d.total)})</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <h2 className="etiqueta mt-8 text-tenue">Por dominio</h2>
                <div className="mt-2 overflow-x-auto rounded-2xl border border-borde bg-superficie">
                  <table className="w-full text-sm">
                    <tbody>
                      {resumen.dominios.map((d) => (
                        <tr key={d.dominio} className="border-t border-borde text-texto first:border-t-0">
                          <td className="px-3 py-2 break-all">{d.dominio}</td>
                          <td className={`px-3 py-2 text-xs ${d.tipo === "otro" ? "text-tenue" : "text-acento"}`}>
                            {ETIQUETA[d.tipo]}
                          </td>
                          <td className="px-3 py-2 text-right">{d.cantidad}</td>
                          <td className="px-3 py-2 text-right text-tenue">{pct(d.cantidad, resumen.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
