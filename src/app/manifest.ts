import type { MetadataRoute } from "next";

// Ícono de la app en la pantalla de inicio del celular (Android). En iPhone se usa src/app/apple-icon.png.
// La pestaña del navegador sigue con src/app/icon.png (la pelota sola).
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "R-360 · Rugby CUBA",
    short_name: "R-360",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/brand/app-icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-icono-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
