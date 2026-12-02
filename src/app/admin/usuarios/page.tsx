"use client";

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";
import { BuscadorDirectorio } from "@/components/usuarios/BuscadorDirectorio";
import { DIVISIONES } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { NOMBRE_ROL, type Rol } from "@/lib/types";
import {
  armarAutorizacion,
  ordenarUsuarios,
  pendientes,
  type Autorizacion,
  type PersonaDirectorio,
  type UsuarioListado,
} from "@/lib/usuarios";

// ⚠️ Regla de oro: autorizar a alguien NO le envía ningún aviso. El admin le avisa por su cuenta.

const ROLES_ASIGNABLES: ("staff" | "coordinacion")[] = ["staff", "coordinacion"];

function SelectorDivisiones({ valor, onChange }: { valor: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {DIVISIONES.map((d) => {
        const activo = valor.includes(d.id);
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => onChange(activo ? valor.filter((x) => x !== d.id) : [...valor, d.id])}
            className={`rounded-full border px-3 py-1 text-xs ${activo ? "border-cuba-azul bg-cuba-azul text-cuba-blanco" : "border-neutral-300 text-neutral-700"}`}
          >
            {d.nombre}
          </button>
        );
      })}
    </div>
  );
}

function FilaUsuario({
  u,
  esYo,
  onCambio,
}: {
  u: UsuarioListado;
  esYo: boolean;
  onCambio: () => void;
}) {
  const [rol, setRol] = useState<Rol>(u.rol);
  const [divisiones, setDivisiones] = useState<string[]>(u.divisiones ?? []);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const esAdmin = u.rol === "admin";
  const modificado = rol !== u.rol || JSON.stringify([...divisiones].sort()) !== JSON.stringify([...(u.divisiones ?? [])].sort());

  async function guardar() {
    if (rol === "staff" && divisiones.length === 0) return setError("Elegí al menos una división.");
    setGuardando(true);
    setError(null);
    try {
      await updateDoc(doc(getDb(), "users", u.uid), {
        rol,
        divisiones: rol === "staff" ? [...divisiones].sort() : deleteField(),
      });
      onCambio();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function quitarAcceso() {
    if (!window.confirm(`¿Quitarle el acceso a ${u.nombre} (${u.email})? No se le avisa nada.`)) return;
    setGuardando(true);
    try {
      const db = getDb();
      const lote = writeBatch(db);
      lote.delete(doc(db, "users", u.uid));
      lote.delete(doc(db, "autorizaciones", u.email));
      lote.delete(doc(db, "invitaciones", u.email)); // si no, un jugador se volvería a vincular solo
      if (u.jugadorId) lote.update(doc(db, "jugadores", u.jugadorId), { uid: deleteField() });
      await lote.commit();
      onCambio();
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  return (
    <li className="py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-medium text-cuba-negro">
            {u.nombre} {esYo && <span className="text-xs text-neutral-500">(vos)</span>}
          </p>
          <p className="text-xs text-neutral-500">{u.email}</p>
        </div>
        {esAdmin ? (
          <span className="self-start rounded-full bg-cuba-azul px-3 py-1 text-xs font-medium text-cuba-blanco">
            Admin (lista fija)
          </span>
        ) : (
          <div className="flex flex-col gap-2 sm:items-end">
            <div className="flex gap-2">
              <select
                value={rol}
                onChange={(e) => setRol(e.target.value as Rol)}
                className="rounded-md border border-neutral-300 px-2 py-1 text-sm"
                aria-label="Rol"
              >
                {(["jugador", "staff", "coordinacion"] as Rol[]).map((r) => (
                  <option key={r} value={r}>
                    {NOMBRE_ROL[r]}
                  </option>
                ))}
              </select>
              {modificado && (
                <button
                  onClick={guardar}
                  disabled={guardando}
                  className="rounded-md bg-cuba-azul px-3 py-1 text-sm font-medium text-cuba-blanco disabled:opacity-50"
                >
                  Guardar
                </button>
              )}
              <button
                onClick={quitarAcceso}
                disabled={guardando}
                className="rounded-md border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Quitar acceso
              </button>
            </div>
            {rol === "staff" && <SelectorDivisiones valor={divisiones} onChange={setDivisiones} />}
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </li>
  );
}

export default function UsuariosPage() {
  const sesion = useAuth();
  const esAdmin =
    sesion.estado === "conSesion" && sesion.perfil !== "cargando" && sesion.perfil?.rol === "admin";
  const miUid = sesion.estado === "conSesion" ? sesion.user.uid : "";

  const [usuarios, setUsuarios] = useState<UsuarioListado[] | null>(null);
  const [autorizaciones, setAutorizaciones] = useState<Autorizacion[]>([]);
  const [filtroRol, setFiltroRol] = useState<Rol | "">("");
  const [error, setError] = useState<string | null>(null);

  // Formulario de autorización
  const [persona, setPersona] = useState<PersonaDirectorio | null>(null);
  const [rolNuevo, setRolNuevo] = useState<"staff" | "coordinacion">("staff");
  const [divisionesNuevas, setDivisionesNuevas] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const db = getDb();
      const [us, aus] = await Promise.all([getDocs(collection(db, "users")), getDocs(collection(db, "autorizaciones"))]);
      setUsuarios(us.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UsuarioListado, "uid">) })));
      setAutorizaciones(aus.docs.map((d) => d.data() as Autorizacion));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (esAdmin) cargar();
  }, [esAdmin, cargar]);

  const existente = persona && usuarios?.find((u) => u.email.toLowerCase() === persona.email);

  async function autorizar() {
    if (!persona) return;
    const a = armarAutorizacion(persona, rolNuevo, divisionesNuevas);
    if ("error" in a) return setMensaje(a.error);
    try {
      await setDoc(doc(getDb(), "autorizaciones", a.email), { ...a, creada: serverTimestamp(), creadaPor: miUid });
      setMensaje(
        `Listo: ${a.nombre} queda autorizado como ${NOMBRE_ROL[a.rol]}. Cuando entre a la app con su cuenta del club ya va a tener acceso. La app no le avisa: contale vos.`,
      );
      setPersona(null);
      setDivisionesNuevas([]);
      cargar();
    } catch (e) {
      setMensaje(`No se pudo autorizar: ${(e as Error).message}`);
    }
  }

  async function borrarAutorizacion(email: string) {
    if (!window.confirm(`¿Borrar la autorización de ${email}?`)) return;
    await deleteDoc(doc(getDb(), "autorizaciones", email));
    cargar();
  }

  const listado = useMemo(
    () => ordenarUsuarios((usuarios ?? []).filter((u) => !filtroRol || u.rol === filtroRol)),
    [usuarios, filtroRol],
  );
  const sinEntrar = pendientes(autorizaciones, usuarios ?? []);

  return (
    <div className="flex min-h-screen flex-col">
      <BarraApp />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-bold text-cuba-azul">Usuarios</h1>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-neutral-500">Cargando…</p>
        ) : !esAdmin ? (
          <p className="mt-6 rounded-md bg-amber-50 p-4 text-amber-800">
            Esta página es solo para admins. <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
          </p>
        ) : (
          <>
            {/* Autorizar */}
            <section className="mt-6 rounded-lg border border-neutral-200 p-5">
              <h2 className="font-semibold text-cuba-negro">Autorizar staff o coordinación</h2>
              <p className="mt-1 text-sm text-neutral-600">
                Buscá a la persona en el directorio de Google del club. No se le envía ningún aviso.
              </p>
              <div className="mt-4">
                {!persona ? (
                  <BuscadorDirectorio
                    onSeleccionar={(p) => {
                      setPersona(p);
                      setMensaje(null);
                    }}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-md bg-cuba-azul/5 p-3">
                      <div>
                        <p className="font-medium text-cuba-negro">{persona.nombre}</p>
                        <p className="text-xs text-neutral-600">
                          {persona.email}
                          {persona.cargo ? ` · ${persona.cargo}` : ""}
                        </p>
                      </div>
                      <button onClick={() => setPersona(null)} className="text-sm text-cuba-azul hover:underline">
                        Cambiar
                      </button>
                    </div>

                    {existente ? (
                      <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                        Ya tiene acceso como {NOMBRE_ROL[existente.rol]}. Cambiá su rol en la lista de abajo.
                      </p>
                    ) : (
                      <>
                        <div className="flex gap-4">
                          {ROLES_ASIGNABLES.map((r) => (
                            <label key={r} className="flex items-center gap-2 text-sm">
                              <input type="radio" checked={rolNuevo === r} onChange={() => setRolNuevo(r)} />
                              {NOMBRE_ROL[r]}
                            </label>
                          ))}
                        </div>
                        {rolNuevo === "staff" && (
                          <div>
                            <p className="mb-2 text-sm text-neutral-700">Divisiones a cargo</p>
                            <SelectorDivisiones valor={divisionesNuevas} onChange={setDivisionesNuevas} />
                          </div>
                        )}
                        <button
                          onClick={autorizar}
                          className="rounded-md bg-cuba-azul px-4 py-2.5 font-semibold text-cuba-blanco hover:bg-cuba-azul/90"
                        >
                          Autorizar
                        </button>
                      </>
                    )}
                  </div>
                )}
                {mensaje && <p className="mt-3 rounded-md bg-neutral-50 p-3 text-sm text-neutral-800">{mensaje}</p>}
              </div>
            </section>

            {error && <p className="mt-6 text-red-600">{error}</p>}

            {/* Pendientes */}
            {sinEntrar.length > 0 && (
              <section className="mt-8">
                <h2 className="font-semibold text-cuba-negro">Autorizados que todavía no entraron</h2>
                <ul className="mt-2 divide-y divide-neutral-100">
                  {sinEntrar.map((a) => (
                    <li key={a.email} className="flex items-center justify-between py-2 text-sm">
                      <span>
                        <span className="font-medium">{a.nombre}</span>{" "}
                        <span className="text-neutral-500">
                          {a.email} · {NOMBRE_ROL[a.rol]}
                          {a.divisiones?.length ? ` (${a.divisiones.join(", ").toUpperCase()})` : ""}
                        </span>
                      </span>
                      <button onClick={() => borrarAutorizacion(a.email)} className="text-red-700 hover:underline">
                        Borrar
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Usuarios activos */}
            <section className="mt-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-cuba-negro">Usuarios con acceso</h2>
                <select
                  value={filtroRol}
                  onChange={(e) => setFiltroRol(e.target.value as Rol | "")}
                  className="rounded-md border border-neutral-300 px-2 py-1 text-sm"
                  aria-label="Filtrar por rol"
                >
                  <option value="">Todos los roles</option>
                  {(["admin", "coordinacion", "staff", "jugador"] as Rol[]).map((r) => (
                    <option key={r} value={r}>
                      {NOMBRE_ROL[r]}
                    </option>
                  ))}
                </select>
              </div>
              {!usuarios ? (
                <p className="mt-3 text-neutral-500">Cargando…</p>
              ) : (
                <ul className="mt-2 divide-y divide-neutral-100">
                  {listado.map((u) => (
                    <FilaUsuario key={`${u.uid}-${u.rol}-${(u.divisiones ?? []).join()}`} u={u} esYo={u.uid === miUid} onCambio={cargar} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
