"use client";

import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BarraApp } from "@/components/navegacion/BarraApp";

// Cartel para imprimir y pegar en el vestuario. Un solo QR para todas las divisiones:
// la app sabe la división de cada jugador. Usa los colores del tema (fondo / texto) para el código.
const COLOR_OSCURO = "#000000"; // = --color-fondo
const COLOR_CLARO = "#ffffff";
const URL_PRODUCCION = "https://cuba-rugby.web.app";

export default function CartelPage() {
  const sesion = useAuth();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const puede = perfil?.rol === "admin" || perfil?.rol === "coordinacion";
  const [url, setUrl] = useState("");
  const [imagen, setImagen] = useState<string | null>(null);

  useEffect(() => {
    // Siempre producción (aunque se imprima desde un preview); en local, el servidor local
    const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const destino = `${local ? window.location.origin : URL_PRODUCCION}/presentismo/qr/`;
    setUrl(destino);
    QRCode.toDataURL(destino, { width: 640, margin: 1, color: { dark: COLOR_OSCURO, light: COLOR_CLARO } })
      .then(setImagen)
      .catch(() => setImagen(null));
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <div className="print:hidden">
        <BarraApp />
      </div>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <div className="print:hidden">
          <Link href="/presentismo/" className="text-sm text-acento hover:underline">
            ← Presentismo
          </Link>
          <h1 className="titulo mt-2 text-4xl text-texto">Cartel QR</h1>
        </div>

        {!puede ? (
          <p className="mt-6 rounded-xl bg-amber-400/10 p-4 text-amber-200 print:hidden">
            {sesion.estado === "cargando" || perfil === null ? "Cargando…" : "Esta página es para admins y coordinación."}
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-suave print:hidden">
              Un solo QR para todas las divisiones con presente por QR. Imprimilo y pegalo en el vestuario.
            </p>
            <button
              onClick={() => window.print()}
              className="etiqueta corte-angulo mt-4 bg-acento px-5 py-2.5 text-fondo hover:bg-acento/90 print:hidden"
            >
              Imprimir
            </button>

            <article className="mt-6 flex flex-col items-center rounded-2xl bg-texto p-8 text-center text-fondo print:mt-0 print:rounded-none">
              <div className="flex items-center gap-6">
                <Image src="/brand/cuba-escudo.png" alt="Escudo CUBA" width={64} height={95} />
                <Image src="/brand/rugby360-negro.svg" alt="Rugby 360 · CUBA" width={160} height={124} />
              </div>
              <h2 className="titulo mt-4 text-5xl">Presentismo</h2>
              <p className="etiqueta mt-2">R-360 · Rugby CUBA</p>
              {imagen ? (
                // eslint-disable-next-line @next/next/no-img-element -- imagen generada en el navegador (data URL)
                <img src={imagen} alt="Código QR para dar el presente" className="mt-6 w-full max-w-sm" />
              ) : (
                <p className="mt-6">Generando QR…</p>
              )}
              <p className="mt-6 text-xl font-semibold">Escaneá con la cámara del celular para dar el presente</p>
              <p className="mt-2 text-sm">Desde 1 hora antes hasta 2 horas después del inicio del entrenamiento.</p>
              <p className="mt-4 text-xs opacity-70 [overflow-wrap:anywhere]">{url}</p>
            </article>
          </>
        )}
      </main>
    </div>
  );
}
