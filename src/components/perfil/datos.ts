import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

import { getDb } from "@/lib/firebase/client";

// Foto de perfil del jugador: un JPEG chico (320×320) guardado en Firestore como data URL.
// No hay Storage (plan Spark). La sube y la borra solo el jugador. Regla de oro: no se envía nada.

export const LADO_FOTO = 320;
const MAX_CARACTERES = 150_000; // igual que firestore.rules

const ref = (jugadorId: string) => doc(getDb(), "fotos", jugadorId);

// Caché en memoria mientras dura la sesión: cada foto se lee una sola vez (la lista y la ficha la comparten)
const cache = new Map<string, Promise<string | null>>();

export function leerFoto(jugadorId: string): Promise<string | null> {
  let p = cache.get(jugadorId);
  if (!p) {
    p = getDoc(ref(jugadorId)).then((snap) => {
      const imagen = snap.exists() ? snap.data().imagen : null;
      return typeof imagen === "string" ? imagen : null;
    });
    p.catch(() => cache.delete(jugadorId)); // sin permiso o sin red: se reintenta la próxima vez
    cache.set(jugadorId, p);
  }
  return p;
}

export async function guardarFoto(jugadorId: string, imagen: string) {
  await setDoc(ref(jugadorId), { imagen, actualizada: serverTimestamp() });
  cache.set(jugadorId, Promise.resolve(imagen));
}

export async function borrarFoto(jugadorId: string) {
  await deleteDoc(ref(jugadorId));
  cache.set(jugadorId, Promise.resolve(null));
}

// Recorta al centro en cuadrado, achica a 320×320 y comprime a JPEG (respeta la orientación de la cámara)
export async function prepararFoto(archivo: File): Promise<string> {
  if (!archivo.type.startsWith("image/"))
    throw new Error("El archivo no es una imagen.");
  const bmp = await createImageBitmap(archivo, {
    imageOrientation: "from-image",
  });
  const lado = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = LADO_FOTO;
  canvas.height = LADO_FOTO;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("El navegador no puede procesar la imagen.");
  ctx.drawImage(
    bmp,
    (bmp.width - lado) / 2,
    (bmp.height - lado) / 2,
    lado,
    lado,
    0,
    0,
    LADO_FOTO,
    LADO_FOTO,
  );
  bmp.close();
  for (const calidad of [0.85, 0.7, 0.55, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", calidad);
    if (url.length <= MAX_CARACTERES) return url;
  }
  throw new Error("La imagen quedó muy pesada. Probá con otra.");
}
