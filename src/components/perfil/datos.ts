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

export async function leerFoto(jugadorId: string): Promise<string | null> {
  const snap = await getDoc(ref(jugadorId));
  const imagen = snap.exists() ? snap.data().imagen : null;
  return typeof imagen === "string" ? imagen : null;
}

export const guardarFoto = (jugadorId: string, imagen: string) =>
  setDoc(ref(jugadorId), { imagen, actualizada: serverTimestamp() });

export const borrarFoto = (jugadorId: string) => deleteDoc(ref(jugadorId));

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
