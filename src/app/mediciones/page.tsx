"use client";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Opcion } from "@/components/lesiones/FormLesion";
import {
  borrarMedicion,
  guardarMedicion,
  leerMeses,
  type MedidosMes,
} from "@/components/mediciones/datos";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { DIVISIONES, nombreDivision, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import {
  anterior,
  cambioGrande,
  cambioPeso,
  cargaMediciones,
  cmAMetros,
  leerNumero,
  MESES_EVOLUCION,
  mesDe,
  metrosACm,
  nombreMes,
  redondearPeso,
  validarMedicion,
  type MedicionMes,
} from "@/lib/mediciones";
import { coincideJugador } from "@/lib/plantel";
import { fechaLocal } from "@/lib/presentismo";
import { esStaff, type Jugador } from "@/lib/types";

// Perfil mensual: peso y altura de cada jugador mes a mes. Cargan el staff de la división, PF, médico / kine,
// coordinación y admin. Es dato de salud. Regla de oro: no se envía nada a los jugadores.

interface Datos {
  jugadores: Jugador[];
  meses: Record<string, MedidosMes>; // los últimos 12 meses hasta el elegido
  base: Record<string, MedicionMes>; // lo que ya estaba cargado (BD.UAR)
}

const fmt = (n: number) =>
  n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

export default function MedicionesPage() {
  const sesion = useAuth();
  const perfil =
    sesion.estado === "conSesion" && sesion.perfil !== "cargando"
      ? sesion.perfil
      : null;
  const uid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const puede = cargaMediciones(perfil);
  const misDivisiones = useMemo(
    () =>
      esStaff(perfil?.rol)
        ? DIVISIONES.filter((d) => perfil.divisiones?.includes(d.id))
        : DIVISIONES,
    [perfil],
  );
  const actual = mesDe(fechaLocal());
  const [division, setDivision] = useState("");
  const [mes, setMes] = useState(actual);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscar, setBuscar] = useState("");
  const div = division || misDivisiones[0]?.id || "";

  const cargar = useCallback(async () => {
    if (!div) return;
    setDatos(null);
    setError(null);
    try {
      const [js, meses] = await Promise.all([
        getDocs(
          query(
            collection(getDb(), "jugadores"),
            where("divisionActual", "==", div),
          ),
        ),
        leerMeses(div, mes, MESES_EVOLUCION),
      ]);
      const jugadores = js.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Jugador, "id">) }))
        .filter((j) => j.activo !== false)
        .sort((a, b) =>
          `${a.apellido} ${a.nombre}`.localeCompare(
            `${b.apellido} ${b.nombre}`,
            "es",
          ),
        );
      // Base: lo que ya estaba cargado (importación de BD.UAR de la temporada)
      const docsBase = await Promise.all(
        jugadores.map((j) =>
          getDoc(
            doc(
              getDb(),
              "jugadores",
              j.id,
              "mediciones",
              `bduar-${TEMPORADA_ACTUAL}`,
            ),
          ),
        ),
      );
      const base: Record<string, MedicionMes> = {};
      docsBase.forEach((d, i) => {
        const x = d.data();
        if (!x) return;
        const f = x.fecha as Timestamp | undefined;
        base[jugadores[i].id] = {
          mes: f ? mesDe(fechaLocal(f.toDate())) : `${TEMPORADA_ACTUAL}-01`,
          pesoKg: typeof x.pesoKg === "number" ? x.pesoKg : null,
          estaturaM: typeof x.estaturaM === "number" ? x.estaturaM : null,
        };
      });
      setDatos({ jugadores, meses, base });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [div, mes]);

  useEffect(() => {
    if (puede) cargar();
  }, [puede, cargar]);

  // Historial de un jugador a partir de los resúmenes mensuales
  const historial = (jid: string): MedicionMes[] =>
    Object.entries(datos?.meses ?? {})
      .filter(([, m]) => m[jid])
      .map(([mesX, m]) => ({
        mes: mesX,
        pesoKg: m[jid].pesoKg,
        estaturaM: m[jid].estaturaM,
      }));

  const delMes = datos?.meses[mes] ?? {};
  const medidos = datos
    ? datos.jugadores.filter((j) => typeof delMes[j.id]?.pesoKg === "number")
        .length
    : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="titulo text-4xl text-texto">Peso y altura</h1>
        {div && (
          <p className="etiqueta mt-1 text-acento">
            {nombreDivision(div)} · Perfil mensual
          </p>
        )}

        {sesion.estado === "cargando" ||
        (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !puede ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta sección es para el staff, preparador físico, médico / kine,
            Capitanía y admins.{" "}
            <Link href="/cuenta/" className="underline">
              Ir a Mi cuenta
            </Link>
          </p>
        ) : !div ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Todavía no tenés divisiones asignadas.
          </p>
        ) : (
          <>
            {misDivisiones.length > 1 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {misDivisiones.map((d) => (
                  <Opcion
                    key={d.id}
                    activo={div === d.id}
                    onClick={() => setDivision(d.id)}
                  >
                    {d.nombre}
                  </Opcion>
                ))}
              </div>
            )}
            <label className="mt-4 flex items-center gap-2 text-sm text-suave">
              Mes
              <input
                type="month"
                value={mes}
                max={actual}
                onChange={(e) =>
                  e.target.value &&
                  e.target.value <= actual &&
                  setMes(e.target.value)
                }
                className="rounded-lg border border-borde bg-superficie px-2 py-1.5 text-sm text-texto [color-scheme:dark]"
              />
            </label>

            {error ? (
              <p className="mt-6 rounded-xl bg-red-500/15 p-4 text-sm text-red-300">
                No se pudo cargar ({error}).
              </p>
            ) : !datos ? (
              <p className="mt-6 text-tenue">Cargando…</p>
            ) : (
              <>
                <p className="mt-4 text-sm text-suave">
                  Medidos en {nombreMes(mes)}:{" "}
                  <b className="text-texto">
                    {medidos}/{datos.jugadores.length}
                  </b>
                  {datos.jugadores.length > 0 &&
                    ` (${Math.round((medidos / datos.jugadores.length) * 100)}%)`}
                </p>
                <input
                  value={buscar}
                  onChange={(e) => setBuscar(e.target.value)}
                  placeholder="Buscar por apellido, nombre o DNI"
                  aria-label="Buscar jugador"
                  className="mt-3 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto"
                />
                <ul className="mt-3 rounded-2xl border border-borde bg-superficie px-3">
                  {datos.jugadores
                    .filter((j) => coincideJugador(j, buscar))
                    .map((j) => (
                      <Fila
                        key={`${j.id}_${mes}`}
                        jugador={j}
                        mes={mes}
                        historial={historial(j.id)}
                        base={datos.base[j.id] ?? null}
                        onGuardar={async (pesoKg, estaturaM) => {
                          await guardarMedicion({
                            jugadorId: j.id,
                            divisionId: div,
                            mes,
                            pesoKg,
                            estaturaM,
                            uid,
                          });
                          await cargar();
                        }}
                        onBorrar={async () => {
                          await borrarMedicion({
                            jugadorId: j.id,
                            divisionId: div,
                            mes,
                          });
                          await cargar();
                        }}
                      />
                    ))}
                </ul>
                <p className="mt-3 text-xs text-tenue">
                  Una medición por mes: si la volvés a cargar, se corrige. Es
                  dato de salud. No se avisa a los jugadores.
                </p>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Fila({
  jugador,
  mes,
  historial,
  base,
  onGuardar,
  onBorrar,
}: {
  jugador: Jugador;
  mes: string;
  historial: MedicionMes[];
  base: MedicionMes | null; // BD.UAR
  onGuardar: (pesoKg: number | null, estaturaM: number | null) => Promise<void>;
  onBorrar: () => Promise<void>;
}) {
  const confirmar = useConfirmar();
  const este = historial.find((m) => m.mes === mes) ?? null;
  // Anterior: el último mes cargado o, si es más nuevo, el dato de BD.UAR
  const baseUtil = base && base.mes <= mes ? base : null;
  const ant =
    [anterior(historial, mes), baseUtil?.pesoKg != null ? baseUtil : null]
      .filter((m): m is MedicionMes => m !== null)
      .sort((x, y) => y.mes.localeCompare(x.mes))[0] ?? null;
  const ultimaAltura =
    [...historial, ...(baseUtil ? [baseUtil] : [])]
      .filter((m) => m.mes <= mes && m.estaturaM !== null)
      .sort((a, b) => b.mes.localeCompare(a.mes))[0]?.estaturaM ?? null;
  const [peso, setPeso] = useState(
    este?.pesoKg != null ? fmt(este.pesoKg) : "",
  );
  const [altura, setAltura] = useState(
    ultimaAltura !== null ? String(metrosACm(ultimaAltura)) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const p = leerNumero(peso);
  const a = leerNumero(altura);
  const c = cambioPeso(p, ant?.pesoKg);
  const cambiado =
    (p !== null ? redondearPeso(p) : null) !== (este?.pesoKg ?? null) ||
    (a !== null ? cmAMetros(a) : null) !==
      (este ? este.estaturaM : ultimaAltura);

  async function guardar() {
    if ((peso.trim() && p === null) || (altura.trim() && a === null))
      return setError("Revisá los números.");
    const e = validarMedicion(p, a);
    if (e) return setError(e);
    setError(null);
    setGuardando(true);
    try {
      await onGuardar(
        p !== null ? redondearPeso(p) : null,
        a !== null ? cmAMetros(a) : null,
      );
    } catch (x) {
      setError(`No se pudo guardar: ${(x as Error).message}`);
      setGuardando(false);
    }
  }

  const campo =
    "w-20 rounded-lg border border-borde bg-panel px-2 py-1.5 text-right text-sm text-texto";
  return (
    <li className="border-t border-borde py-2.5 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${este ? "bg-acento text-fondo" : "border border-borde text-tenue"}`}
          >
            {este ? "✓" : ""}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-texto">
              {jugador.apellido}, {jugador.nombre}
            </span>
            <span className="block text-xs text-tenue">
              {ant?.pesoKg != null
                ? `Antes: ${fmt(ant.pesoKg)} kg (${ant === baseUtil ? "BD.UAR" : nombreMes(ant.mes)})`
                : "Sin peso anterior"}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-sm text-suave">
          <input
            aria-label={`Peso de ${jugador.apellido}`}
            inputMode="decimal"
            value={peso}
            onChange={(e) => setPeso(e.target.value)}
            placeholder="kg"
            className={campo}
          />
          kg
          <input
            aria-label={`Altura de ${jugador.apellido}`}
            inputMode="numeric"
            value={altura}
            onChange={(e) => setAltura(e.target.value)}
            placeholder="cm"
            className={`${campo} w-16`}
          />
          cm
          <button
            onClick={guardar}
            disabled={guardando || !cambiado}
            className="rounded-lg bg-acento px-2.5 py-1.5 text-sm text-fondo disabled:opacity-30"
            aria-label={`Guardar ${jugador.apellido}`}
          >
            ✓
          </button>
        </span>
      </div>
      {(c !== null || este) && (
        <p className="mt-1 flex flex-wrap items-center gap-2 pl-8 text-xs">
          {c !== null && (
            <span className={cambioGrande(c) ? "text-amber-300" : "text-suave"}>
              {c > 0 ? "▲" : c < 0 ? "▼" : "="} {fmt(Math.abs(c))}% vs. anterior
              {cambioGrande(c) && " · revisá que esté bien"}
            </span>
          )}
          {este && (
            <button
              onClick={async () => {
                const ok = await confirmar({
                  titulo: "Borrar medición",
                  mensaje: (
                    <p>
                      Se borra la medición de {nombreMes(mes)} de{" "}
                      {jugador.apellido}.
                    </p>
                  ),
                  confirmar: "Borrar",
                  peligro: true,
                });
                if (ok) await onBorrar();
              }}
              className="text-tenue hover:text-red-300 hover:underline"
            >
              Borrar
            </button>
          )}
        </p>
      )}
      {error && <p className="mt-1 pl-8 text-xs text-red-300">{error}</p>}
    </li>
  );
}
