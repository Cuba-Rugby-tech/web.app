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
import { useConfirmar } from "@/components/ui/Confirmacion";
import { BuscadorDirectorio } from "@/components/usuarios/BuscadorDirectorio";
import { DIVISIONES, RAMAS } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import { NOMBRE_ROL, porDivision, type Rol } from "@/lib/types";
import {
  armarAutorizacion,
  ordenarUsuarios,
  pendientes,
  personaExterna,
  type Autorizacion,
  type RolAutorizable,
  type PersonaDirectorio,
  type UsuarioListado,
} from "@/lib/usuarios";

// ⚠️ Regla de oro: autorizar a alguien NO le envía ningún aviso. El admin le avisa por su cuenta.

const ROLES_ASIGNABLES: RolAutorizable[] = ["staff", "manager", "at", "medico", "preparador", "nutricionista", "coordinacion"];

function SelectorDivisiones({ valor, onChange }: { valor: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {RAMAS.map((rama) => (
        <div key={rama.id} className="flex flex-wrap items-center gap-2">
          <span className="etiqueta w-20 text-tenue">{rama.nombre}</span>
          {DIVISIONES.filter((d) => rama.divisiones.includes(d.id)).map((d) => {
            const activo = valor.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onChange(activo ? valor.filter((x) => x !== d.id) : [...valor, d.id])}
                className={`rounded-full border px-3 py-1 text-xs ${activo ? "border-acento bg-acento text-fondo" : "border-borde text-suave"}`}
              >
                {d.nombre}
              </button>
            );
          })}
        </div>
      ))}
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
  const confirmar = useConfirmar();
  const [rol, setRol] = useState<Rol>(u.rol);
  const [divisiones, setDivisiones] = useState<string[]>(u.divisiones ?? []);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const esAdmin = u.rol === "admin";
  const modificado = rol !== u.rol || JSON.stringify([...divisiones].sort()) !== JSON.stringify([...(u.divisiones ?? [])].sort());

  async function guardar() {
    if (porDivision(rol) && divisiones.length === 0) return setError("Elegí al menos una división.");
    setGuardando(true);
    setError(null);
    try {
      await updateDoc(doc(getDb(), "users", u.uid), {
        rol,
        divisiones: porDivision(rol) ? [...divisiones].sort() : deleteField(),
      });
      onCambio();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function quitarAcceso() {
    const ok = await confirmar({
      titulo: "Quitar acceso",
      mensaje: (
        <>
          <p>
            <b className="text-texto">{u.nombre}</b> ({u.email}) va a dejar de poder entrar a la app.
          </p>
          <p>No se le avisa nada.</p>
        </>
      ),
      confirmar: "Quitar acceso",
      peligro: true,
    });
    if (!ok) return;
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
          <p className="font-medium text-texto">
            {u.nombre} {esYo && <span className="text-xs text-tenue">(vos)</span>}
          </p>
          <p className="text-xs text-tenue">{u.email}</p>
        </div>
        {esAdmin ? (
          <span className="self-start rounded-full bg-acento px-3 py-1 text-xs font-medium text-fondo">
            Admin (lista fija)
          </span>
        ) : (
          <div className="flex flex-col gap-2 sm:items-end">
            <div className="flex gap-2">
              <select
                value={rol}
                onChange={(e) => setRol(e.target.value as Rol)}
                className="rounded-xl border border-borde px-2 py-1 text-sm bg-superficie"
                aria-label="Rol"
              >
                {(["jugador", ...ROLES_ASIGNABLES] as Rol[]).map((r) => (
                  <option key={r} value={r}>
                    {NOMBRE_ROL[r]}
                  </option>
                ))}
              </select>
              {modificado && (
                <button
                  onClick={guardar}
                  disabled={guardando}
                  className="rounded-xl bg-acento px-3 py-1 text-sm font-medium text-fondo disabled:opacity-50"
                >
                  Guardar
                </button>
              )}
              <button
                onClick={quitarAcceso}
                disabled={guardando}
                className="rounded-xl border border-red-400/50 px-3 py-1 text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              >
                Quitar acceso
              </button>
            </div>
            {porDivision(rol) && <SelectorDivisiones valor={divisiones} onChange={setDivisiones} />}
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </li>
  );
}

export default function UsuariosPage() {
  const sesion = useAuth();
  const esAdmin =
    sesion.estado === "conSesion" && sesion.perfil !== "cargando" && sesion.perfil?.rol === "admin";
  const miUid = sesion.estado === "conSesion" ? sesion.user.uid : "";
  const confirmar = useConfirmar();

  const [usuarios, setUsuarios] = useState<UsuarioListado[] | null>(null);
  const [autorizaciones, setAutorizaciones] = useState<Autorizacion[]>([]);
  const [filtroRol, setFiltroRol] = useState<Rol | "">("");
  const [error, setError] = useState<string | null>(null);

  // Formulario de autorización
  const [persona, setPersona] = useState<PersonaDirectorio | null>(null);
  const [externo, setExterno] = useState(false); // fuera del directorio: el nombre se escribe a mano
  const [rolNuevo, setRolNuevo] = useState<RolAutorizable>("staff");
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
    const p = externo ? personaExterna(persona.email, persona.nombre, usuarios ?? [], autorizaciones) : persona;
    if ("error" in p) return setMensaje(p.error);
    const a = armarAutorizacion(p, rolNuevo, divisionesNuevas);
    if ("error" in a) return setMensaje(a.error);
    try {
      await setDoc(doc(getDb(), "autorizaciones", a.email), { ...a, creada: serverTimestamp(), creadaPor: miUid });
      setMensaje(
        `Listo: ${a.nombre} queda autorizado como ${NOMBRE_ROL[a.rol]}. Cuando entre a la app con esa cuenta de Google (${a.email}) ya va a tener acceso. La app no le avisa: contale vos.`,
      );
      setPersona(null);
      setExterno(false);
      setDivisionesNuevas([]);
      cargar();
    } catch (e) {
      setMensaje(`No se pudo autorizar: ${(e as Error).message}`);
    }
  }

  async function borrarAutorizacion(email: string) {
    const ok = await confirmar({
      titulo: "Borrar autorización",
      mensaje: <p>{email} ya no va a recibir acceso al entrar.</p>,
      confirmar: "Borrar",
      peligro: true,
    });
    if (!ok) return;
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
        <h1 className="titulo text-4xl text-texto">Usuarios</h1>

        {sesion.estado === "cargando" || (sesion.estado === "conSesion" && sesion.perfil === "cargando") ? (
          <p className="mt-6 text-tenue">Cargando…</p>
        ) : !esAdmin ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200">
            Esta página es solo para admins. <Link href="/cuenta/" className="underline">Ir a Mi cuenta</Link>
          </p>
        ) : (
          <>
            {/* Autorizar */}
            <section className="mt-6 rounded-2xl border border-borde p-5 bg-superficie">
              <h2 className="font-semibold text-texto">Autorizar staff, médico, preparador físico o Capitanía</h2>
              <p className="mt-1 text-sm text-tenue">
                Buscá a la persona en el directorio de Google del club. Si no es del club, escribí su email de Google
                (ej.: una cuenta @gmail.com). No se le envía ningún aviso.
              </p>
              <div className="mt-4">
                {!persona ? (
                  <BuscadorDirectorio
                    onSeleccionar={(p) => {
                      setPersona(p);
                      setExterno(false);
                      setMensaje(null);
                    }}
                    onExterno={(email) => {
                      setPersona({ email, nombre: "" });
                      setExterno(true);
                      setMensaje(null);
                    }}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-xl bg-superficie p-3">
                      {externo ? (
                        <div className="flex-1 pr-3">
                          <input
                            autoFocus
                            value={persona.nombre}
                            onChange={(e) => {
                              setPersona({ ...persona, nombre: e.target.value });
                              setMensaje(null);
                            }}
                            placeholder="Nombre y apellido (obligatorio)"
                            aria-label="Nombre"
                            className="w-full rounded-xl border border-borde px-3 py-2 text-sm bg-superficie"
                          />
                          <p className="mt-1 text-xs text-tenue">
                            {persona.email} · Fuera del club: el acceso queda atado a este email exacto.
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-medium text-texto">{persona.nombre}</p>
                          <p className="text-xs text-tenue">
                            {persona.email}
                            {persona.cargo ? ` · ${persona.cargo}` : ""}
                          </p>
                        </div>
                      )}
                      <button onClick={() => setPersona(null)} className="text-sm text-acento hover:underline">
                        Cambiar
                      </button>
                    </div>

                    {existente ? (
                      <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200">
                        Ya tiene acceso como {NOMBRE_ROL[existente.rol]}. Cambiá su rol en la lista de abajo.
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          {ROLES_ASIGNABLES.map((r) => (
                            <label key={r} className="flex items-center gap-2 text-sm">
                              <input type="radio" checked={rolNuevo === r} onChange={() => setRolNuevo(r)} />
                              {NOMBRE_ROL[r]}
                            </label>
                          ))}
                        </div>
                        {porDivision(rolNuevo) && (
                          <div>
                            <p className="mb-2 text-sm text-suave">Divisiones a cargo</p>
                            <SelectorDivisiones valor={divisionesNuevas} onChange={setDivisionesNuevas} />
                          </div>
                        )}
                        <button
                          onClick={autorizar}
                          className="rounded-xl bg-acento px-4 py-2.5 font-semibold text-fondo hover:bg-acento/90"
                        >
                          Autorizar
                        </button>
                      </>
                    )}
                  </div>
                )}
                {mensaje && <p className="mt-3 rounded-xl bg-superficie p-3 text-sm text-suave">{mensaje}</p>}
              </div>
            </section>

            {error && <p className="mt-6 text-red-400">{error}</p>}

            {/* Pendientes */}
            {sinEntrar.length > 0 && (
              <section className="mt-8">
                <h2 className="font-semibold text-texto">Autorizados que todavía no entraron</h2>
                <ul className="mt-2 divide-y divide-borde">
                  {sinEntrar.map((a) => (
                    <li key={a.email} className="flex items-center justify-between py-2 text-sm">
                      <span>
                        <span className="font-medium">{a.nombre}</span>{" "}
                        <span className="text-tenue">
                          {a.email} · {NOMBRE_ROL[a.rol]}
                          {a.divisiones?.length ? ` (${a.divisiones.join(", ").toUpperCase()})` : ""}
                        </span>
                      </span>
                      <button onClick={() => borrarAutorizacion(a.email)} className="text-red-300 hover:underline">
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
                <h2 className="font-semibold text-texto">Usuarios con acceso</h2>
                <select
                  value={filtroRol}
                  onChange={(e) => setFiltroRol(e.target.value as Rol | "")}
                  className="rounded-xl border border-borde px-2 py-1 text-sm bg-superficie"
                  aria-label="Filtrar por rol"
                >
                  <option value="">Todos los roles</option>
                  {(["admin", "coordinacion", "medico", "preparador", "nutricionista", "manager", "staff", "at", "jugador"] as Rol[]).map((r) => (
                    <option key={r} value={r}>
                      {NOMBRE_ROL[r]}
                    </option>
                  ))}
                </select>
              </div>
              {!usuarios ? (
                <p className="mt-3 text-tenue">Cargando…</p>
              ) : (
                <ul className="mt-2 divide-y divide-borde">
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
