"use client";

import { doc, writeBatch } from "firebase/firestore";
import { useState } from "react";

import { DIVISIONES, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import type { Jugador } from "@/lib/types";

export interface PrivadoEditable {
  email?: string;
  celular?: string;
  celularPropio?: boolean;
  obraSocial?: { nombre?: string; numero?: string };
  contactoEmergencia?: { nombre?: string; telefono?: string; vinculo?: string };
  ultimoFichajeUAR?: string;
}

// Celulares: solo números (sin +54, 0, 15, guiones ni espacios), ej.: 1155555555
const TELEFONO = /^\d{0,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "juan PABLO" → "Juan Pablo": primera letra de cada palabra en mayúscula, el resto en minúscula
export const capitalizar = (t: string) =>
  t.trim().toLocaleLowerCase("es").replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toLocaleUpperCase("es"));

const claseInput = "mt-1 w-full rounded-xl border border-borde bg-superficie px-3 py-2 text-sm text-texto";

function Campo({
  etiqueta,
  valor,
  onCambio,
  tipo = "text",
  max = 60,
  placeholder,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  tipo?: "text" | "tel" | "email" | "date" | "number";
  max?: number;
  placeholder?: string;
}) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="text-xs uppercase tracking-wide text-tenue">{etiqueta}</span>
      <input
        type={tipo}
        inputMode={tipo === "tel" ? "tel" : tipo === "number" ? "numeric" : undefined}
        value={valor}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => onCambio(e.target.value)}
        className={claseInput}
      />
    </label>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-6">
      <legend className="w-full border-b border-borde pb-1 text-sm font-semibold text-acento">{titulo}</legend>
      <div className="mt-3 grid grid-cols-2 gap-3">{children}</div>
    </fieldset>
  );
}

// Formulario del Admin para editar la ficha completa (las reglas ya le permiten editar todo el jugador).
// El documento (DNI/pasaporte) no se edita: es el ID del jugador.
export function EditarJugador({
  jugador,
  privado,
  onGuardado,
  onCancelar,
}: {
  jugador: Jugador;
  privado: PrivadoEditable | null;
  onGuardado: (jugador: Jugador, privado: PrivadoEditable) => void;
  onCancelar: () => void;
}) {
  const [f, setF] = useState({
    apellido: jugador.apellido,
    nombre: jugador.nombre,
    fechaNac: jugador.fechaNac,
    puestoNumero: jugador.puestoNumero !== null ? String(jugador.puestoNumero) : "",
    puestoNombre: jugador.puestoNombre,
    divisionActual: jugador.divisionActual,
    categoriaUAR: jugador.categoriaUAR ?? "",
    esReferee: jugador.esReferee,
    activo: jugador.activo !== false,
    email: privado?.email ?? "",
    celular: privado?.celular ?? "",
    obraSocialNombre: privado?.obraSocial?.nombre ?? "",
    obraSocialNumero: privado?.obraSocial?.numero ?? "",
    contactoNombre: privado?.contactoEmergencia?.nombre ?? "",
    contactoVinculo: privado?.contactoEmergencia?.vinculo ?? "",
    contactoTelefono: privado?.contactoEmergencia?.telefono ?? "",
    ultimoFichajeUAR: privado?.ultimoFichajeUAR ?? "",
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const cambiar = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function guardar() {
    const t = (s: string) => s.trim();
    const numero = t(f.puestoNumero);
    if (!t(f.apellido) || !t(f.nombre)) return setError("Apellido y nombre son obligatorios.");
    if (f.fechaNac && !/^\d{4}-\d{2}-\d{2}$/.test(f.fechaNac)) return setError("La fecha de nacimiento no es válida.");
    if (numero && !/^\d{1,2}$/.test(numero)) return setError("El número de puesto debe ser de 1 a 99.");
    if (t(f.email) && !EMAIL.test(t(f.email))) return setError("El email no es válido.");
    // Solo se validan los celulares que se cambiaron (los importados de BD.UAR pueden venir con +54)
    const celularMal = (nuevo: string, antes: string) => t(nuevo) !== antes && !TELEFONO.test(t(nuevo));
    if (celularMal(f.celular, privado?.celular ?? "") || celularMal(f.contactoTelefono, privado?.contactoEmergencia?.telefono ?? ""))
      return setError("Los celulares van solo con números, sin guiones ni espacios (ej.: 1155555555).");

    const cambioDivision = f.divisionActual !== jugador.divisionActual;
    const nuevoJugador: Jugador = {
      ...jugador,
      apellido: capitalizar(f.apellido),
      nombre: capitalizar(f.nombre),
      fechaNac: f.fechaNac,
      puestoNumero: numero ? Number(numero) : null,
      puestoNombre: capitalizar(f.puestoNombre),
      divisionActual: f.divisionActual,
      categoriaUAR: t(f.categoriaUAR),
      esReferee: f.esReferee,
      activo: f.activo,
      // Los equipos son de cada división: si cambia de división, queda sin equipo
      ...(cambioDivision ? { equipoActual: null } : {}),
    };
    const celular = t(f.celular);
    const nuevoPrivado: PrivadoEditable = {
      email: t(f.email).toLowerCase(),
      celular,
      obraSocial: { nombre: t(f.obraSocialNombre), numero: t(f.obraSocialNumero) },
      contactoEmergencia: { nombre: capitalizar(f.contactoNombre), vinculo: capitalizar(f.contactoVinculo), telefono: t(f.contactoTelefono) },
      ultimoFichajeUAR: t(f.ultimoFichajeUAR),
      // Si el admin cambió el celular, la importación de BD.UAR no lo pisa (igual que cuando lo edita el jugador)
      ...(celular !== (privado?.celular ?? "") ? { celularPropio: true } : {}),
    };

    setGuardando(true);
    setError("");
    try {
      const db = getDb();
      const lote = writeBatch(db);
      const id = jugador.id;
      // Solo los campos editables (no se tocan uid, apto ni el documento)
      lote.update(doc(db, "jugadores", id), {
        apellido: nuevoJugador.apellido,
        nombre: nuevoJugador.nombre,
        fechaNac: nuevoJugador.fechaNac,
        puestoNumero: nuevoJugador.puestoNumero,
        puestoNombre: nuevoJugador.puestoNombre,
        divisionActual: nuevoJugador.divisionActual,
        categoriaUAR: nuevoJugador.categoriaUAR,
        categoriaAnio: TEMPORADA_ACTUAL,
        esReferee: nuevoJugador.esReferee,
        activo: nuevoJugador.activo,
        ...(cambioDivision ? { equipoActual: null } : {}),
      });
      lote.set(doc(db, "jugadores", id, "privado", "datos"), nuevoPrivado, { merge: true });
      if (cambioDivision) {
        lote.set(
          doc(db, "jugadores", id, "temporadas", String(TEMPORADA_ACTUAL)),
          { divisionId: f.divisionActual, equipoId: null },
          { merge: true },
        );
      }
      await lote.commit();
      onGuardado(nuevoJugador, { ...privado, ...nuevoPrivado });
    } catch {
      setError("No se pudo guardar. Probá de nuevo.");
      setGuardando(false);
    }
  }

  return (
    <div className="mt-6 rounded-2xl border border-borde bg-superficie p-4">
      <h3 className="titulo text-lg text-acento">Editar ficha</h3>

      <Grupo titulo="Datos básicos">
        <Campo etiqueta="Apellido" valor={f.apellido} onCambio={cambiar("apellido")} placeholder="Pérez" />
        <Campo etiqueta="Nombre" valor={f.nombre} onCambio={cambiar("nombre")} placeholder="Juan Pablo" />
        <Campo etiqueta="Fecha de nacimiento" tipo="date" valor={f.fechaNac} onCambio={cambiar("fechaNac")} />
        <Campo etiqueta="Categoría UAR" valor={f.categoriaUAR} onCambio={cambiar("categoriaUAR")} max={20} placeholder="M19" />
        <Campo etiqueta="N° de puesto" tipo="number" valor={f.puestoNumero} onCambio={cambiar("puestoNumero")} max={2} placeholder="9" />
        <Campo etiqueta="Puesto" valor={f.puestoNombre} onCambio={cambiar("puestoNombre")} max={40} placeholder="Medio scrum" />
        <label className="col-span-2 block text-sm">
          <span className="text-xs uppercase tracking-wide text-tenue">División</span>
          <select value={f.divisionActual} onChange={(e) => cambiar("divisionActual")(e.target.value)} className={claseInput}>
            {DIVISIONES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
          {f.divisionActual !== jugador.divisionActual && (
            <span className="mt-1 block text-xs text-amber-300">Al cambiar de división queda sin equipo.</span>
          )}
        </label>
        <label className="flex items-center gap-2 text-sm text-texto">
          <input type="checkbox" checked={f.esReferee} onChange={(e) => cambiar("esReferee")(e.target.checked)} />
          Referee
        </label>
        <label className="flex items-center gap-2 text-sm text-texto">
          <input type="checkbox" checked={f.activo} onChange={(e) => cambiar("activo")(e.target.checked)} />
          Activo
        </label>
      </Grupo>

      <Grupo titulo="Contacto y salud">
        <div className="col-span-2">
          <Campo etiqueta="Email" tipo="email" valor={f.email} onCambio={cambiar("email")} max={100} placeholder="nombre@mail.com" />
        </div>
        <Campo etiqueta="Celular / WhatsApp" tipo="tel" valor={f.celular} onCambio={cambiar("celular")} max={25} placeholder="1155555555 (sin +54, 0 ni 15)" />
        <div />
        <Campo etiqueta="Contacto de emergencia" valor={f.contactoNombre} onCambio={cambiar("contactoNombre")} placeholder="María Pérez" />
        <Campo etiqueta="Vínculo" valor={f.contactoVinculo} onCambio={cambiar("contactoVinculo")} max={30} placeholder="Madre, padre, pareja…" />
        <Campo etiqueta="Celular de emergencia / WhatsApp" tipo="tel" valor={f.contactoTelefono} onCambio={cambiar("contactoTelefono")} max={25} placeholder="1155555555 (sin +54, 0 ni 15)" />
        <div />
        <Campo etiqueta="Obra social" valor={f.obraSocialNombre} onCambio={cambiar("obraSocialNombre")} placeholder="OSDE" />
        <Campo etiqueta="N° de afiliado" valor={f.obraSocialNumero} onCambio={cambiar("obraSocialNumero")} max={30} placeholder="Número de afiliado" />
      </Grupo>

      <Grupo titulo="Historial">
        <Campo etiqueta="Último fichaje UAR" valor={f.ultimoFichajeUAR} onCambio={cambiar("ultimoFichajeUAR")} max={30} placeholder="2026" />
      </Grupo>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onCancelar} disabled={guardando} className="rounded-xl border border-borde px-4 py-2 text-sm text-suave hover:bg-superficie-alta">
          Cancelar
        </button>
        <button onClick={guardar} disabled={guardando} className="rounded-xl bg-acento px-4 py-2 text-sm font-semibold text-fondo disabled:opacity-50">
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
