import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
  type DocumentReference,
} from "firebase/firestore";

import { DIVISIONES, TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import type { EstadoComparacion, FilaNormalizada } from "@/lib/importacion/bduar";

// ⚠️ Regla de oro: guardar invitaciones NO envía mails. Nada de esto comunica nada a nadie.

type Fila = FilaNormalizada & { estado: EstadoComparacion; cambios?: string[] };

interface Operacion {
  ref: DocumentReference;
  datos: Record<string, unknown>;
  merge: boolean;
}

const MAX_POR_LOTE = 450; // límite de Firestore: 500 operaciones por lote

export interface ResumenGuardado {
  jugadores: number;
  invitaciones: number;
  escrituras: number;
}

export async function guardarImportacion(
  filas: Fila[],
  info: { archivo: string; uid: string; email: string },
  onProgreso: (hechas: number, total: number) => void,
): Promise<ResumenGuardado> {
  const db = getDb();
  const temporada = String(TEMPORADA_ACTUAL);
  const ops: Operacion[] = [];

  // Estructura base (idempotente)
  for (const d of DIVISIONES) {
    ops.push({ ref: doc(db, "divisiones", d.id), datos: { nombre: d.nombre, orden: d.orden }, merge: true });
  }
  ops.push({ ref: doc(db, "temporadas", temporada), datos: { anio: TEMPORADA_ACTUAL, activa: true }, merge: true });
  // Los equipos NO se tocan acá: se administran en /admin/divisiones/

  // Jugadores nuevos o actualizados (las filas con error se saltean)
  const aGuardar = filas.filter((f) => (f.estado === "nuevo" || f.estado === "actualizado") && f.jugador && f.privado);
  let invitaciones = 0;

  for (const f of aGuardar) {
    const { id, ...jugador } = f.jugador!;
    // merge: no pisa campos que no vienen de BD.UAR (uid, contacto de emergencia, consentimiento…)
    // Si cambió de división (ej.: pasó de M22 a Plantel), su equipo anterior ya no aplica
    const cambioDivision = f.cambios?.includes("divisionActual") ?? false;
    ops.push({
      ref: doc(db, "jugadores", id),
      datos: { ...jugador, categoriaAnio: TEMPORADA_ACTUAL, activo: true, ...(cambioDivision ? { equipoActual: null } : {}) },
      merge: true,
    });
    ops.push({ ref: doc(db, "jugadores", id, "privado", "datos"), datos: { ...f.privado! }, merge: true });
    ops.push({
      ref: doc(db, "jugadores", id, "temporadas", temporada),
      datos: { divisionId: jugador.divisionActual, ...(cambioDivision ? { equipoId: null } : {}) },
      merge: true,
    });
    if (f.medicion && (f.medicion.pesoKg !== null || f.medicion.estaturaM !== null)) {
      ops.push({
        ref: doc(db, "jugadores", id, "mediciones", `bduar-${temporada}`),
        datos: {
          pesoKg: f.medicion.pesoKg,
          estaturaM: f.medicion.estaturaM,
          fuente: "BD.UAR",
          temporada: TEMPORADA_ACTUAL,
          fecha: serverTimestamp(),
        },
        merge: true,
      });
    }
    if (f.privado!.email && !f.emailCompartido) {
      ops.push({
        ref: doc(db, "invitaciones", f.privado!.email),
        datos: { jugadorId: id, creada: serverTimestamp() },
        merge: true,
      });
      invitaciones++;
    }
  }

  // Registro de auditoría
  const contar = (e: EstadoComparacion) => filas.filter((f) => f.estado === e).length;
  ops.push({
    ref: doc(collection(db, "importaciones")),
    datos: {
      fecha: serverTimestamp(),
      archivo: info.archivo,
      uid: info.uid,
      email: info.email,
      temporada: TEMPORADA_ACTUAL,
      totales: {
        filas: filas.length,
        nuevos: contar("nuevo"),
        actualizados: contar("actualizado"),
        sinCambios: contar("sinCambios"),
        errores: contar("error"),
        invitaciones,
      },
    },
    merge: false,
  });

  // Escritura en lotes
  for (let i = 0; i < ops.length; i += MAX_POR_LOTE) {
    const lote = writeBatch(db);
    for (const op of ops.slice(i, i + MAX_POR_LOTE)) {
      lote.set(op.ref, op.datos, { merge: op.merge });
    }
    await lote.commit();
    onProgreso(Math.min(i + MAX_POR_LOTE, ops.length), ops.length);
  }

  return { jugadores: aGuardar.length, invitaciones, escrituras: ops.length };
}
