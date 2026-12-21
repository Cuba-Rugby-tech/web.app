"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { salir } from "@/components/auth/acciones";
import { useAuth } from "@/components/auth/AuthProvider";
import { useVisibilidadJugador } from "@/components/navegacion/useVisibilidadJugador";
import { gestionaCitas } from "@/lib/citas";
import { veEntrenamientos } from "@/lib/entrenamientos";
import { NOMBRE_ROL, type Perfil, esStaff } from "@/lib/types";
import type { Visibilidad } from "@/lib/modulos";
import { veNutricion } from "@/lib/nutricion";

// Navegación de las pantallas internas:
//  - Computadora: barra lateral izquierda angosta (solo íconos) que se despliega al pasar el mouse.
//  - Celular: barra superior con botón ☰ que abre la barra lateral completa.
// El espacio a la izquierda del contenido lo reserva globals.css (body:has(.barra-lateral)).

type Icono = keyof typeof ICONOS;

interface Item {
  href?: string; // sin href = "Próximamente"
  texto: string;
  icono: Icono;
  visible: (p: Perfil | null) => boolean;
  modulo?: keyof Visibilidad; // solo del jugador: se oculta si su división lo tiene apagado
}

interface Seccion {
  titulo: string;
  items: Item[];
}

const esStaffOMas = (p: Perfil | null) => p?.rol === "admin" || p?.rol === "coordinacion" || esStaff(p?.rol);
// Asistente táctico: consulta jugadores, calendario y partidos de sus divisiones
const esAT = (p: Perfil | null) => p?.rol === "at";
const staffOAT = (p: Perfil | null) => esStaffOMas(p) || esAT(p);
const esAdminOCoord = (p: Perfil | null) => p?.rol === "admin" || p?.rol === "coordinacion";
const esAdmin = (p: Perfil | null) => p?.rol === "admin";
const veJugadores = (p: Perfil | null) => staffOAT(p) || p?.rol === "medico" || p?.rol === "preparador";
const veLesiones = (p: Perfil | null) => esStaffOMas(p) || p?.rol === "medico" || esAT(p);
const veTests = (p: Perfil | null) => esStaffOMas(p) || esAT(p) || p?.rol === "preparador" || p?.rol === "medico";
const armaEquipos = (p: Perfil | null) =>
  esAdminOCoord(p) || (esStaff(p?.rol) && (p.divisiones ?? []).length > 0);

const esJugador = (p: Perfil | null) => p?.rol === "jugador";

const SECCIONES: Seccion[] = [
  // El jugador ve solo este grupo (en el orden de uso: lo de todos los días primero)
  {
    titulo: "Mi R-360",
    items: [
      { href: "/", texto: "Inicio", icono: "inicio", visible: esJugador },
      { href: "/presentismo/qr/", texto: "Dar el presente", icono: "presentismo", visible: esJugador, modulo: "presente" },
      { href: "/gimnasio/mio/", texto: "Mi gimnasio", icono: "gimnasio", visible: esJugador, modulo: "gimnasio" },
      { href: "/tests/mios/", texto: "Mis tests", icono: "tests", visible: esJugador, modulo: "tests" },
      { href: "/nutricion/", texto: "Mi nutrición", icono: "nutricion", visible: esJugador, modulo: "nutricion" },
      { href: "/lesiones/mias/", texto: "Mis lesiones", icono: "lesiones", visible: esJugador },
      { href: "/mis-datos/", texto: "Mis datos", icono: "jugadores", visible: esJugador },
    ],
  },
  {
    titulo: "General",
    items: [
      { href: "/", texto: "Inicio", icono: "inicio", visible: (p) => !!p && !esJugador(p) },
      { href: "/calendario/", texto: "Calendario", icono: "calendario", visible: staffOAT },
    ],
  },
  {
    titulo: "Jugadores",
    items: [
      { href: "/plantel/", texto: "Lista", icono: "jugadores", visible: veJugadores },
      { href: "/plantel/equipos/", texto: "Equipos", icono: "equipos", visible: armaEquipos },
    ],
  },
  {
    titulo: "Rendimiento",
    items: [
      { href: "/presentismo/", texto: "Presentismo", icono: "presentismo", visible: esStaffOMas },
      { href: "/tests/", texto: "Tests físicos", icono: "tests", visible: veTests },
      { href: "/gimnasio/", texto: "Gimnasio", icono: "gimnasio", visible: veTests },
      { href: "/nutricion/", texto: "Nutrición", icono: "nutricion", visible: veNutricion },
      { href: "/lesiones/", texto: "Lesiones", icono: "lesiones", visible: veLesiones },
      { href: "/citas/", texto: "Citas", icono: "calendario", visible: gestionaCitas },
    ],
  },
  {
    titulo: "Entrenamientos",
    items: [
      { href: "/entrenamientos/ejercicios/", texto: "Ejercicios de cancha", icono: "conos", visible: veEntrenamientos },
      { href: "/entrenamientos/", texto: "Planes", icono: "plan", visible: veEntrenamientos },
      { href: "/videoteca/", texto: "Videos de cancha", icono: "video", visible: veEntrenamientos },
    ],
  },
  {
    titulo: "Estadística",
    items: [
      { href: "/partidos/", texto: "Partidos", icono: "partidos", visible: staffOAT },
      { href: "/partidos/vivo/", texto: "Día de partido", icono: "cronometro", visible: esStaffOMas },
      { texto: "GPS", icono: "gps", visible: esStaffOMas },
    ],
  },
  {
    titulo: "Administración",
    items: [
      { href: "/admin/divisiones/", texto: "Divisiones", icono: "divisiones", visible: esAdminOCoord },
      { href: "/admin/usuarios/", texto: "Usuarios", icono: "usuarios", visible: esAdmin },
      { href: "/admin/ver-como/", texto: "Ver como", icono: "ojo", visible: esAdmin },
      { href: "/admin/importar/", texto: "Importar", icono: "importar", visible: esAdmin },
      { href: "/admin/mails/", texto: "Mails", icono: "mail", visible: esAdmin },
      { href: "/admin/ingresos/", texto: "Ingresos", icono: "ingresos", visible: esAdmin },
      { href: "/admin/demo/", texto: "Demo", icono: "demo", visible: esAdmin },
    ],
  },
];

// Íconos de trazo simples (24×24)
const ICONOS = {
  inicio: "M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-11h6V4h-6z",
  jugadores: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 21a8 8 0 0116 0",
  equipos: "M8 3l-5 3 2 4 2-1v11h10V9l2 1 2-4-5-3a4 4 0 01-8 0z",
  presentismo: "M8 2v3m8-3v3M4 8h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zm4 9l2 2 4-4",
  tests: "M6 7v10M18 7v10M3 9v6m18-6v6M6 12h12",
  gimnasio: "M9 7a3 3 0 016 0M7 10h10l1 10H6z",
  composicion: "M12 3a3 3 0 100 6 3 3 0 000-6zm-6 9l6-2 6 2m-6-2v11m-4-6h8",
  lesiones: "M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z",
  nutricion: "M7 3v8a2 2 0 002 2v8M5 3v5m4-5v5M17 3c-2 2-2 6 0 8v10",
  agua: "M12 3s-6 7-6 11a6 6 0 0012 0c0-4-6-11-6-11z",
  calendario: "M8 2v3m8-3v3M4 8h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zm3 7h2m3 0h2m-7 4h2m3 0h2",
  partidos: "M4 20V10m6 10V4m6 16v-8m4 8H2",
  video: "M4 6h11a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zm12 4l5-3v10l-5-3",
  conos: "M12 3l-6 16h12zM8.5 13h7M3 21h18",
  plan: "M9 3h6v3H9zM9 5H6v16h12V5h-3M9 12l1.5 1.5L13 11m-4 6l1.5 1.5L13 16",
  cronometro: "M10 2h4m-2 0v3m0 4v4l2.5 2.5M12 21a8 8 0 100-16 8 8 0 000 16z",
  ojo: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z",
  demo: "M9 3h6M10 3v6l-5 9a2 2 0 001.7 3h10.6a2 2 0 001.7-3l-5-9V3M7.5 15h9",
  gps: "M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zm0-9a3 3 0 100-6 3 3 0 000 6z",
  organigrama: "M9 3h6v4H9zM4 17h6v4H4zm10 0h6v4h-6zM12 7v5m-5 5v-5h10v5",
  divisiones: "M4 5h16M4 12h16M4 19h16M8 3v4m8 3v4m-4 3v4",
  usuarios: "M15 7a3 3 0 11-6 0 3 3 0 016 0zM3 20a6 6 0 0112 0m3-9v6m3-3h-6",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  ingresos: "M10 17l5-5-5-5M15 12H3M14 3h6v18h-6",
  importar: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3",
  cuenta: "M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0",
  salir: "M15 4h4v16h-4M10 8l-4 4 4 4m-4-4h11",
  menu: "M4 6h16M4 12h16M4 18h16",
  cerrar: "M6 6l12 12M18 6L6 18",
};

function Svg({ icono, className = "h-5 w-5" }: { icono: Icono; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={ICONOS[icono]} />
    </svg>
  );
}

function Contenido({ perfil, vis, ruta, expandida, onNavegar }: { perfil: Perfil | null; vis: Visibilidad | null; ruta: string; expandida: boolean; onNavegar?: () => void }) {
  // Clase para textos que solo se ven con la barra expandida (hover en escritorio, siempre en celular)
  const txt = expandida ? "" : "lg:opacity-0 lg:group-hover:opacity-100";
  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={onNavegar} className="flex h-16 items-center gap-3 px-5">
        <Image src="/brand/r360-icono.svg" alt="" width={30} height={30} className="shrink-0" />
        <span className={`titulo whitespace-nowrap text-sm tracking-widest text-texto transition-opacity ${txt}`}>R-360</span>
      </Link>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4">
        {SECCIONES.map((s) => {
          // Los módulos del jugador se muestran recién cuando se sabe si su división los tiene prendidos
          const items = s.items.filter((i) => i.visible(perfil) && (!i.modulo || (vis?.[i.modulo] ?? false)));
          if (items.length === 0) return null;
          return (
            <div key={s.titulo} className="mt-4">
              <p className={`etiqueta mb-1 whitespace-nowrap px-2 text-tenue transition-opacity ${txt}`}>{s.titulo}</p>
              <ul className="space-y-0.5">
                {items.map((i) => {
                  // "Registrar hoy" es una pestaña de Mi nutrición: marca la misma entrada
                  const activo = i.href && (ruta === i.href || (i.href === "/nutricion/" && ruta === "/nutricion/registro/"));
                  const base = "flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm whitespace-nowrap";
                  return (
                    <li key={i.texto}>
                      {i.href ? (
                        <Link
                          href={i.href}
                          onClick={onNavegar}
                          title={i.texto}
                          className={`${base} ${activo ? "bg-acento font-semibold text-fondo" : "text-suave hover:bg-superficie-alta hover:text-texto"}`}
                        >
                          <Svg icono={i.icono} />
                          <span className={`transition-opacity ${txt}`}>{i.texto}</span>
                        </Link>
                      ) : (
                        <span title={`${i.texto} · Próximamente`} className={`${base} cursor-default text-tenue/60`}>
                          <Svg icono={i.icono} />
                          <span className={`transition-opacity ${txt}`}>
                            {i.texto} <span className="ml-1 rounded-full border border-borde px-1.5 text-[10px]">Pronto</span>
                          </span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Cuenta */}
      <div className="border-t border-borde px-3 py-3">
        <Link
          href="/cuenta/"
          onClick={onNavegar}
          title="Mi cuenta"
          className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm ${ruta === "/cuenta/" ? "bg-acento text-fondo" : "text-suave hover:bg-superficie-alta hover:text-texto"}`}
        >
          <Svg icono="cuenta" />
          <span className={`min-w-0 transition-opacity ${txt}`}>
            <span className="block truncate font-medium">{perfil?.nombre ?? "Mi cuenta"}</span>
            {perfil && <span className="block text-xs opacity-70">{NOMBRE_ROL[perfil.rol]}</span>}
          </span>
        </Link>
        {perfil && (
          <button
            onClick={() => salir()}
            title="Salir"
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm text-tenue hover:bg-superficie-alta hover:text-texto"
          >
            <Svg icono="salir" />
            <span className={`transition-opacity ${txt}`}>Salir</span>
          </button>
        )}
      </div>
    </div>
  );
}

// Accesos rápidos del jugador (celular): lo que hace todos los días, a un toque
const ACCESOS_JUGADOR: { href: string; ruta: string; texto: string; icono: Icono; modulo?: keyof Visibilidad }[] = [
  { href: "/presentismo/qr/", ruta: "/presentismo/qr/", texto: "Presente", icono: "presentismo", modulo: "presente" },
  { href: "/gimnasio/mio/", ruta: "/gimnasio/mio/", texto: "Gimnasio", icono: "gimnasio", modulo: "gimnasio" },
  { href: "/nutricion/registro/", ruta: "/nutricion/registro/", texto: "Agua", icono: "agua", modulo: "nutricion" },
  { href: "/lesiones/mias/?avisar=1", ruta: "/lesiones/mias/", texto: "Lesión", icono: "lesiones" },
];

const COLUMNAS: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

function BarraInferior({ ruta, vis }: { ruta: string; vis: Visibilidad }) {
  const accesos = ACCESOS_JUGADOR.filter((a) => !a.modulo || vis[a.modulo]);
  return (
    <nav
      aria-label="Accesos rápidos"
      className="barra-inferior fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-fondo/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className={`grid ${COLUMNAS[accesos.length] ?? "grid-cols-4"}`}>
        {accesos.map((a) => {
          const activo = ruta === a.ruta;
          return (
            <li key={a.href}>
              <Link
                href={a.href}
                aria-current={activo ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-xs ${activo ? "font-semibold text-acento" : "text-suave hover:text-texto"}`}
              >
                <Svg icono={a.icono} className="h-6 w-6" />
                {a.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BarraApp() {
  const sesion = useAuth();
  const ruta = usePathname();
  const perfil = sesion.estado === "conSesion" && sesion.perfil !== "cargando" ? sesion.perfil : null;
  const [abierta, setAbierta] = useState(false); // menú en celular
  const vis = useVisibilidadJugador(perfil);

  // Cerrar el menú del celular con Escape
  useEffect(() => {
    if (!abierta) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && setAbierta(false);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [abierta]);

  return (
    <>
      {/* Computadora: barra lateral que se despliega al pasar el mouse */}
      <aside className="barra-lateral group fixed inset-y-0 left-0 z-40 hidden w-[72px] border-r border-borde bg-fondo/90 backdrop-blur-md transition-[width] duration-200 hover:w-64 hover:shadow-2xl hover:shadow-black/50 lg:block">
        <Contenido perfil={perfil} vis={vis} ruta={ruta} expandida={false} />
      </aside>

      {/* Celular: barra superior + menú desplegable */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b-2 border-acento bg-fondo/80 px-4 backdrop-blur-md lg:hidden">
        <button onClick={() => setAbierta(true)} aria-label="Abrir menú" className="rounded-lg p-1.5 text-texto hover:bg-superficie-alta">
          <Svg icono="menu" className="h-6 w-6" />
        </button>
        <Link href="/" className="flex items-center gap-2">
          <Image src="/brand/r360-icono.svg" alt="" width={26} height={26} />
          <span className="titulo text-sm tracking-widest text-texto">R-360</span>
        </Link>
      </header>
      {abierta && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <button aria-label="Cerrar menú" onClick={() => setAbierta(false)} className="absolute inset-0 bg-black/60" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-borde bg-panel">
            <button onClick={() => setAbierta(false)} aria-label="Cerrar menú" className="absolute right-3 top-4 rounded-lg p-1 text-suave hover:bg-superficie-alta">
              <Svg icono="cerrar" />
            </button>
            <Contenido perfil={perfil} vis={vis} ruta={ruta} expandida onNavegar={() => setAbierta(false)} />
          </aside>
        </div>
      )}

      {/* Celular, solo el jugador: accesos rápidos abajo */}
      {vis && <BarraInferior ruta={ruta} vis={vis} />}
    </>
  );
}
