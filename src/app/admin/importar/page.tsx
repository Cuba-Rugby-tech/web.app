"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { buscarExistentes } from "@/components/importacion/compararConFirestore";
import { guardarImportacion, type ResumenGuardado } from "@/components/importacion/guardarEnFirestore";
import {
  comparar,
  normalizarFilas,
  type EstadoComparacion,
  type FilaNormalizada,
} from "@/lib/importacion/bduar";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { leerArchivo } from "@/lib/importacion/leerArchivo";

interface Resultado extends FilaNormalizada {
  estado: EstadoComparacion;
  cambios: string[];
}

type Filtro = EstadoComparacion | "advertencias" | "todos";

const ETIQUETAS: Record<EstadoComparacion, { texto: string; clase: string }> = {
  nuevo: { texto: "Nuevo", clase: "bg-green-100 text-green-800" },
  actualizado: { texto: "Actualizado", clase: "bg-blue-100 text-blue-800" },
  sinCambios: { texto: "Sin cambios", clase: "bg-neutral-100 text-neutral-700" },
  error: { texto: "Error", clase: "bg-red-100 text-red-800" },
};

export default function ImportarPage() {
  const sesion = useAuth();
  const [procesando, setProcesando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<ResumenGuardado | null>(null);

  const esAdmin =
    sesion.estado === "conSesion" &&
    sesion.perfil !== "cargando" &&
    sesion.perfil?.rol === "admin";

  async function procesar(archivo: File) {
    setError(null);
    setResultados([]);
    setArchivo(archivo);
    setNombreArchivo(archivo.name);
    try {
      setProcesando("Leyendo archivo…");
      const filas = normalizarFilas(await leerArchivo(archivo));
      setProcesando("Comparando con la base…");
      const existentes = await buscarExistentes(filas);
      setResultados(
        filas.map((f) => ({ ...f, ...comparar(f, f.jugador ? existentes.get(f.jugador.id) : undefined) })),
      );
    } catch {
      setError("No se pudo procesar el archivo. Verificá que sea la exportación de BD.UAR.");
    } finally {
      setProcesando(null);
    }
  }

  async function guardar() {
    if (sesion.estado !== "conSesion" || !archivo) return;
    const n = resumen.nuevo + resumen.actualizado;
    const ok = window.confirm(
      `Se van a guardar ${n} jugadores en la base (${resumen.nuevo} nuevos, ${resumen.actualizado} actualizados) para la temporada ${TEMPORADA_ACTUAL}.\n\nLas filas con errores se saltean. No se envía ninguna comunicación.\n\n¿Confirmás?`,
    );
    if (!ok) return;
    setError(null);
    setGuardado(null);
    try {
      setGuardando("Guardando…");
      const res = await guardarImportacion(
        resultados,
        { archivo: archivo.name, uid: sesion.user.uid, email: sesion.user.email ?? "" },
        (hechas, total) => setGuardando(`Guardando… ${hechas} de ${total} escrituras`),
      );
      setGuardado(res);
      await procesar(archivo); // vuelve a comparar: ahora deberían quedar "sin cambios"
    } catch (e) {
      const { code, message } = e as { code?: string; message?: string };
      setError(
        `No se pudo guardar (${code ?? "error"}: ${message ?? "sin detalle"}). Puede que se haya guardado una parte: volvé a cargar el archivo para ver el estado.`,
      );
    } finally {
      setGuardando(null);
    }
  }

  const resumen = useMemo(() => {
    const r = { nuevo: 0, actualizado: 0, sinCambios: 0, error: 0, advertencias: 0 };
    for (const x of resultados) {
      r[x.estado]++;
      if (x.advertencias.length) r.advertencias++;
    }
    return r;
  }, [resultados]);

  const visibles = resultados.filter((r) =>
    filtro === "todos" ? true : filtro === "advertencias" ? r.advertencias.length > 0 : r.estado === filtro,
  );

  return (
    <div className="flex min-h-screen flex-col">
      <div className="h-2 bg-cuba-azul" />
      <div className="h-1 bg-cuba-negro" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <Link href="/cuenta/" className="text-sm text-cuba-azul hover:underline">
          ← Mi cuenta
        </Link>
        <h1 className="mt-4 text-3xl font-bold text-cuba-azul">Importar jugadores de BD.UAR</h1>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-neutral-500">Cargando…</p>
        ) : !esAdmin ? (
          <p className="mt-6 rounded-md bg-amber-50 p-4 text-amber-800">
            Esta página es solo para admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ingresá con una cuenta admin
            </Link>
            .
          </p>
        ) : (
          <>
            <div className="mt-6 rounded-md border border-cuba-azul/30 bg-cuba-azul/5 p-4 text-sm text-cuba-azul">
              <strong>Vista previa:</strong> no se guarda nada hasta que confirmes con &quot;Guardar en la
              base&quot;. Nunca se envía ninguna comunicación. El archivo se procesa solo en tu navegador.
            </div>

            <label className="mt-6 block">
              <span className="text-sm font-medium text-neutral-700">
                Archivo exportado de BD.UAR (.xls, .xlsx o .csv)
              </span>
              <input
                type="file"
                accept=".xls,.xlsx,.csv"
                disabled={!!procesando || !!guardando}
                onChange={(e) => e.target.files?.[0] && procesar(e.target.files[0])}
                className="mt-2 block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-cuba-azul file:px-4 file:py-2 file:font-semibold file:text-cuba-blanco"
              />
            </label>

            {procesando && <p className="mt-4 text-neutral-600">{procesando}</p>}
            {guardado && (
              <p className="mt-4 rounded-md bg-green-50 p-3 text-sm text-green-800">
                Guardado: {guardado.jugadores} jugadores, {guardado.invitaciones} invitaciones (sin envío de
                mails), {guardado.escrituras} escrituras en total.
              </p>
            )}
            {error && <p className="mt-4 text-red-600">{error}</p>}

            {resultados.length > 0 && (
              <>
                <p className="mt-8 text-sm text-neutral-600">
                  {nombreArchivo}: {resultados.length} filas
                </p>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {(
                    [
                      ["nuevo", "Nuevos", resumen.nuevo],
                      ["actualizado", "Actualizados", resumen.actualizado],
                      ["sinCambios", "Sin cambios", resumen.sinCambios],
                      ["error", "Con errores", resumen.error],
                      ["advertencias", "Con advertencias", resumen.advertencias],
                    ] as [Filtro, string, number][]
                  ).map(([clave, texto, n]) => (
                    <button
                      key={clave}
                      onClick={() => setFiltro(filtro === clave ? "todos" : clave)}
                      className={`rounded-lg border p-4 text-left ${filtro === clave ? "border-cuba-azul ring-2 ring-cuba-azul/30" : "border-neutral-200"}`}
                    >
                      <p className="text-2xl font-bold text-cuba-negro">{n}</p>
                      <p className="text-sm text-neutral-600">{texto}</p>
                    </button>
                  ))}
                </div>

                {resumen.nuevo + resumen.actualizado > 0 && (
                  <div className="mt-6 flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-neutral-700">
                      Se guardarán <strong>{resumen.nuevo + resumen.actualizado}</strong> jugadores (
                      {resumen.nuevo} nuevos, {resumen.actualizado} actualizados) en la temporada{" "}
                      {TEMPORADA_ACTUAL}. {resumen.error > 0 && `Se saltean ${resumen.error} filas con errores.`}
                    </p>
                    <button
                      onClick={guardar}
                      disabled={!!guardando || !!procesando}
                      className="rounded-md bg-cuba-azul px-4 py-2.5 font-semibold text-cuba-blanco hover:bg-cuba-azul/90 disabled:opacity-50"
                    >
                      {guardando ?? "Guardar en la base"}
                    </button>
                  </div>
                )}

                <div className="mt-6 overflow-x-auto rounded-lg border border-neutral-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-neutral-50 text-neutral-600">
                      <tr>
                        <th className="px-3 py-2">Fila</th>
                        <th className="px-3 py-2">Documento</th>
                        <th className="px-3 py-2">Apellido y nombre</th>
                        <th className="px-3 py-2">División</th>
                        <th className="px-3 py-2">Puesto</th>
                        <th className="px-3 py-2">Peso</th>
                        <th className="px-3 py-2">Estatura</th>
                        <th className="px-3 py-2">Estado</th>
                        <th className="px-3 py-2">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibles.map((r) => (
                        <tr key={r.fila} className="border-t border-neutral-100 align-top">
                          <td className="px-3 py-2 text-neutral-500">{r.fila}</td>
                          <td className="px-3 py-2 font-mono">{r.jugador?.id ?? "—"}</td>
                          <td className="px-3 py-2">
                            {r.jugador ? `${r.jugador.apellido}, ${r.jugador.nombre}` : "—"}
                          </td>
                          <td className="px-3 py-2">{r.jugador?.divisionActual.toUpperCase() ?? "—"}</td>
                          <td className="px-3 py-2">
                            {r.jugador
                              ? `${r.jugador.puestoNumero ?? ""} ${r.jugador.puestoNombre}`.trim()
                              : "—"}
                          </td>
                          <td className="px-3 py-2">{r.medicion?.pesoKg ?? "—"}</td>
                          <td className="px-3 py-2">{r.medicion?.estaturaM ?? "—"}</td>
                          <td className="px-3 py-2">
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ETIQUETAS[r.estado].clase}`}>
                              {ETIQUETAS[r.estado].texto}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-xs">
                            {r.errores.map((e) => (
                              <p key={e} className="text-red-700">{e}</p>
                            ))}
                            {r.cambios.length > 0 && (
                              <p className="text-blue-700">Cambia: {r.cambios.join(", ")}</p>
                            )}
                            {r.advertencias.map((a) => (
                              <p key={a} className="text-amber-700">{a}</p>
                            ))}
                          </td>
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
