import Link from "next/link";

// Pestañas de la nutrición del jugador: Resumen (/nutricion/) y Registrar hoy (/nutricion/registro/).
// Una sola entrada en el menú; las dos URLs se mantienen para no romper links.
export function PestanasJugador({ activa }: { activa: "resumen" | "registro" }) {
  const pestanas = [
    { id: "resumen", href: "/nutricion/", texto: "Resumen" },
    { id: "registro", href: "/nutricion/registro/", texto: "Registrar hoy" },
  ] as const;
  return (
    <nav aria-label="Mi nutrición" className="mt-4 flex gap-2">
      {pestanas.map((p) => (
        <Link
          key={p.id}
          href={p.href}
          aria-current={activa === p.id ? "page" : undefined}
          className={`rounded-full border px-4 py-1.5 text-sm ${activa === p.id ? "border-acento bg-acento text-fondo" : "border-borde text-suave hover:bg-superficie-alta"}`}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}
