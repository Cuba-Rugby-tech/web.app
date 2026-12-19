"use client";

import { useState } from "react";

import { borrarCita } from "@/components/citas/datos";
import { FormCita } from "@/components/citas/FormCita";
import { FormDevolucion } from "@/components/citas/FormDevolucion";
import { NotaPrivada } from "@/components/citas/NotaPrivada";
import { useConfirmar } from "@/components/ui/Confirmacion";
import { iconoTipo, textoTipo, type Cita } from "@/lib/citas";
import { deFecha } from "@/lib/calendario";
import { nombreDivision } from "@/lib/estructura";
import type { Perfil } from "@/lib/types";

const textoFecha = (f: string) => {
  const d = deFecha(f);
  return `${["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

// Próximas citas con editar y borrar (quien gestiona ese tipo: su rol y el admin).
// `pasadas`: las individuales que ya fueron, para escribir la devolución.
export function ListaCitas({
  citas,
  perfil,
  uid,
  onCambio,
  pasadas = false,
}: {
  citas: Cita[];
  perfil: Perfil;
  uid: string;
  onCambio: () => void;
  pasadas?: boolean;
}) {
  const confirmar = useConfirmar();
  const [editando, setEditando] = useState<string | null>(null);

  if (citas.length === 0)
    return <p className="mt-3 text-sm text-suave">{pasadas ? "No hay citas individuales en los últimos días." : "No hay citas próximas."}</p>;
  return (
    <ul className="mt-3 divide-y divide-borde rounded-2xl border border-borde bg-superficie px-4">
      {citas.map((c) =>
        editando === c.id ? (
          <li key={c.id} className="py-3">
            <FormCita perfil={perfil} uid={uid} cita={c} onGuardada={() => (setEditando(null), onCambio())} onCancelar={() => setEditando(null)} />
          </li>
        ) : (
          <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
            <div>
              <p className="text-texto">
                <span className="etiqueta text-xs text-acento">{textoFecha(c.fecha)}</span> · {c.hora} · {iconoTipo(c.tipo)} {textoTipo(c.tipo)}
              </p>
              <p className="text-suave">
                {c.jugadorNombre ?? `Toda ${nombreDivision(c.divisionId)}`} · {c.lugar}
              </p>
              {c.nota && <p className="text-tenue">{c.nota}</p>}
            </div>
            {pasadas ? (
              <div className="w-full">
                <FormDevolucion cita={c} onGuardada={onCambio} />
              </div>
            ) : (
              <div className="flex gap-3">
                <button onClick={() => setEditando(c.id)} className="text-acento hover:underline">
                  Editar
                </button>
                <button
                  onClick={async () => {
                    const ok = await confirmar({
                      titulo: "Borrar cita",
                      mensaje: <p>Se borra la cita del {textoFecha(c.fecha)} a las {c.hora}. El jugador deja de verla y se borra el comentario privado.</p>,
                      confirmar: "Borrar",
                      peligro: true,
                    });
                    if (!ok) return;
                    await borrarCita(c.id);
                    onCambio();
                  }}
                  className="text-red-400 hover:underline"
                >
                  Borrar
                </button>
              </div>
            )}
            <div className="w-full">
              <NotaPrivada cita={c} />
            </div>
          </li>
        ),
      )}
    </ul>
  );
}
