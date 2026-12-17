"use client";

import { collection, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { resumirMails, type ResumenMails } from "@/lib/dominiosMail";
import { DIVISIONES, nombreDivision } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";

// Mails de los jugadores por dominio (solo admins). Muestra únicamente totales: ningún mail.
// Sirve para decidir el login: cuántos tienen Gmail y cuántos podrían necesitar entrar con un mail propio.

const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

export default function MailsPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const esAdmin = perfil?.rol === "admin";
  const [resumen, setResumen] = useState<ResumenMails | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        setResumen(
          resumirMails(
            invitaciones,
            (id) => jugadores.get(id)?.divisionActual,
            DIVISIONES.map((d) => d.id),
          ),
        );
      })
      .catch((e) => setError((e as Error).message));
  }, [esAdmin]);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Mails de jugadores</h1>
        {perfil && !esAdmin ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">Esta sección es solo para admins.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave">
              Cuántos jugadores activos tienen Gmail y cuántos otro dominio, según los mails importados de BD.UAR. Solo
              totales: no se muestra ningún mail. Ojo: un mail que no es Gmail también puede ser una cuenta de Google, así
              que &quot;Otros&quot; es el máximo de jugadores que podrían no poder entrar con Google.
            </p>
            {error && <p className="mt-6 text-sm text-red-400">No se pudieron leer los datos: {error}</p>}
            {!resumen && !error && <p className="mt-6 text-sm text-tenue">Cargando…</p>}
            {resumen && (
              <>
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    ["Con mail", resumen.total, ""],
                    ["Gmail", resumen.google, pct(resumen.google, resumen.total)],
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
                        <th className="px-4 py-2 font-medium">División</th>
                        <th className="px-4 py-2 text-right font-medium">Con mail</th>
                        <th className="px-4 py-2 text-right font-medium">Gmail</th>
                        <th className="px-4 py-2 text-right font-medium">Otros</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumen.divisiones.map((d) => (
                        <tr key={d.division} className="border-t border-borde text-texto">
                          <td className="px-4 py-2">{d.division ? nombreDivision(d.division) : "Sin jugador vinculado"}</td>
                          <td className="px-4 py-2 text-right">{d.total}</td>
                          <td className="px-4 py-2 text-right">{d.google}</td>
                          <td className="px-4 py-2 text-right">
                            {d.total - d.google} <span className="text-tenue">({pct(d.total - d.google, d.total)})</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h2 className="etiqueta mt-8 text-tenue">Por dominio</h2>
                <div className="mt-2 overflow-x-auto rounded-2xl border border-borde bg-superficie">
                  <table className="w-full text-sm">
                    <tbody>
                      {resumen.dominios.map((d) => (
                        <tr key={d.dominio} className="border-t border-borde text-texto first:border-t-0">
                          <td className="px-4 py-2">{d.dominio}</td>
                          <td className="px-4 py-2 text-right">{d.cantidad}</td>
                          <td className="px-4 py-2 text-right text-tenue">{pct(d.cantidad, resumen.total)}</td>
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
