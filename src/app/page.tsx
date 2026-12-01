import Image from "next/image";
import Link from "next/link";

const modulos = [
  { nombre: "Entrenamientos y presentismo", detalle: "Asistencia por jugador y división" },
  { nombre: "Partidos", detalle: "Partidos jugados por división y equipo" },
  { nombre: "Lesiones", detalle: "Tipo, gravedad y días de baja" },
  { nombre: "Datos corporales", detalle: "Evolución de peso, altura y más" },
  { nombre: "Rutinas", detalle: "Planes de entrenamiento y cumplimiento" },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Franjas del escudo: azul y negro */}
      <div className="h-2 bg-cuba-azul" />
      <div className="h-1 bg-cuba-negro" />

      <header className="mx-auto flex w-full max-w-3xl justify-end px-4 pt-4">
        <Link
          href="/cuenta/"
          className="rounded-md border border-cuba-azul px-3 py-1.5 text-sm font-medium text-cuba-azul hover:bg-cuba-azul hover:text-cuba-blanco"
        >
          Ingresar
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 py-12 text-center sm:py-16">
        <Image
          src="/brand/cuba-escudo.png"
          alt="Escudo del Club Universitario de Buenos Aires"
          width={120}
          height={178}
          priority
        />

        <h1 className="mt-6 text-4xl font-bold tracking-tight text-cuba-azul sm:text-5xl">
          Rugby CUBA
        </h1>
        <p className="mt-2 text-sm font-semibold uppercase tracking-widest text-cuba-negro">
          Departamento de Tecnología · Capitanía de Rugby
        </p>

        <p className="mt-6 max-w-xl text-base leading-relaxed text-neutral-700">
          Herramientas para generar información valiosa y tomar mejores decisiones,
          empezando por los planteles juveniles.
        </p>

        <span className="mt-8 inline-flex items-center gap-2 rounded-full border border-cuba-azul/30 bg-cuba-azul/5 px-4 py-1.5 text-sm font-medium text-cuba-azul">
          <span className="h-2 w-2 animate-pulse rounded-full bg-cuba-azul" />
          En construcción
        </span>

        <section className="mt-12 w-full">
          <h2 className="text-left text-sm font-semibold uppercase tracking-widest text-neutral-500">
            Próximos módulos
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {modulos.map((m, i) => (
              <li
                key={m.nombre}
                className="flex items-start gap-3 rounded-lg border border-neutral-200 p-4 text-left"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cuba-azul text-sm font-bold text-cuba-blanco">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold text-cuba-negro">{m.nombre}</p>
                  <p className="text-sm text-neutral-600">{m.detalle}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="bg-cuba-negro px-4 py-4 text-center text-xs text-neutral-300">
        Club Universitario de Buenos Aires · Desde 1918
      </footer>
    </div>
  );
}
