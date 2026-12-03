"use client";

import { deleteField, doc, FieldPath, writeBatch } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";

// Marca un día libre en una o varias divisiones (se guarda en cada una: divisiones/{id}.diasLibres.{fecha})
export async function marcarLibre(divisiones: string[], fecha: string, motivo: string) {
  const db = getDb();
  const lote = writeBatch(db);
  for (const id of divisiones) lote.update(doc(db, "divisiones", id), new FieldPath("diasLibres", fecha), motivo.trim());
  await lote.commit();
}

export async function quitarLibre(divisionId: string, fecha: string) {
  const db = getDb();
  const lote = writeBatch(db);
  lote.update(doc(db, "divisiones", divisionId), new FieldPath("diasLibres", fecha), deleteField());
  await lote.commit();
}
