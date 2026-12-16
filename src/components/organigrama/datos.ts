"use client";

import { collection, deleteDoc, doc, onSnapshot, setDoc, writeBatch } from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";
import { nodoValido, type NodoOrganigrama, type Nodos } from "@/lib/organigrama";

const COLECCION = "organigrama";

// Escucha el organigrama en vivo (lectura pública, sin login)
export function escucharOrganigrama(onDatos: (n: Nodos) => void, onError: (e: Error) => void): () => void {
  return onSnapshot(
    collection(getDb(), COLECCION),
    (s) => {
      const nodos: Nodos = {};
      s.docs.forEach((d) => {
        const x = nodoValido(d.data());
        if (x) nodos[d.id] = x;
      });
      onDatos(nodos);
    },
    onError,
  );
}

export function nuevoIdNodo(tipo: NodoOrganigrama["tipo"]): string {
  return tipo[0] + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function guardarNodo(id: string, d: NodoOrganigrama) {
  return setDoc(doc(getDb(), COLECCION, id), d);
}

// Borra el nodo y todo lo que tiene adentro (de a 400 por lote)
export async function borrarNodos(ids: string[]) {
  if (ids.length === 1) return deleteDoc(doc(getDb(), COLECCION, ids[0]));
  for (let i = 0; i < ids.length; i += 400) {
    const b = writeBatch(getDb());
    ids.slice(i, i + 400).forEach((id) => b.delete(doc(getDb(), COLECCION, id)));
    await b.commit();
  }
}

export async function importarNodos(nodos: Nodos) {
  const ids = Object.keys(nodos);
  for (let i = 0; i < ids.length; i += 400) {
    const b = writeBatch(getDb());
    ids.slice(i, i + 400).forEach((id) => b.set(doc(getDb(), COLECCION, id), nodos[id]));
    await b.commit();
  }
}
