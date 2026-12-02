"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/components/auth/AuthProvider";

// Barra superior de las pantallas internas
export function BarraApp() {
  const sesion = useAuth();
  const ruta = usePathname();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const rol = perfil?.rol;
  const armaEquipos =
    rol === "admin" || rol === "coordinacion" || (rol === "staff" && (perfil?.divisiones ?? []).includes("mayores"));

  const links = [
    { href: "/plantel/", texto: "Plantel", visible: rol === "admin" || rol === "coordinacion" || rol === "staff" },
    { href: "/plantel/equipos/", texto: "Equipos", visible: armaEquipos },
    { href: "/admin/usuarios/", texto: "Usuarios", visible: rol === "admin" },
    { href: "/admin/importar/", texto: "Importar", visible: rol === "admin" },
    { href: "/cuenta/", texto: "Mi cuenta", visible: true },
  ];

  return (
    <>
      <div className="h-2 bg-cuba-azul" />
      <div className="h-1 bg-cuba-negro" />
      <nav className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-2">
          <Link href="/" className="mr-3 font-bold text-cuba-azul">
            Rugby CUBA
          </Link>
          {links
            .filter((l) => l.visible)
            .map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  ruta === l.href ? "bg-cuba-azul text-cuba-blanco" : "text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                {l.texto}
              </Link>
            ))}
        </div>
      </nav>
    </>
  );
}
