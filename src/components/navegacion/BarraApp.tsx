"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/components/auth/AuthProvider";

// Barra superior de las pantallas internas (tema E2: translúcida, borde celeste)
export function BarraApp() {
  const sesion = useAuth();
  const ruta = usePathname();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const rol = perfil?.rol;
  const armaEquipos =
    rol === "admin" || rol === "coordinacion" || (rol === "staff" && (perfil?.divisiones ?? []).length > 0);

  const links = [
    { href: "/plantel/", texto: "Jugadores", visible: rol === "admin" || rol === "coordinacion" || rol === "staff" },
    { href: "/plantel/equipos/", texto: "Equipos", visible: armaEquipos },
    { href: "/admin/divisiones/", texto: "Divisiones", visible: rol === "admin" || rol === "coordinacion" },
    { href: "/admin/usuarios/", texto: "Usuarios", visible: rol === "admin" },
    { href: "/admin/importar/", texto: "Importar", visible: rol === "admin" },
    { href: "/cuenta/", texto: "Mi cuenta", visible: true },
  ];

  return (
    <nav className="sticky top-0 z-30 border-b-2 border-acento bg-[#030c1e]/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-2">
        <Link href="/" className="mr-4 flex items-center gap-2">
          <Image src="/brand/cuba-escudo.png" alt="" width={22} height={33} />
          <span className="titulo text-sm tracking-widest text-texto">Rugby CUBA</span>
        </Link>
        {links
          .filter((l) => l.visible)
          .map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`etiqueta px-3 py-1.5 ${
                ruta === l.href ? "corte-angulo bg-acento text-fondo" : "text-tenue hover:text-texto"
              }`}
            >
              {l.texto}
            </Link>
          ))}
      </div>
    </nav>
  );
}
