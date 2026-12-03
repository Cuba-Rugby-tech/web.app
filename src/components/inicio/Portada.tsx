import Image from "next/image";
import Link from "next/link";

const modulos = [
  { nombre: "Entrenamientos y presentismo", detalle: "Asistencia por jugador y división" },
  { nombre: "Partidos", detalle: "Partidos jugados por división y equipo" },
  { nombre: "Lesiones", detalle: "Tipo, gravedad y días de baja" },
  { nombre: "Datos corporales", detalle: "Evolución de peso, altura y más" },
  { nombre: "Rutinas", detalle: "Planes de entrenamiento y cumplimiento" },
];

export function Portada() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-2 border-acento">
        <div className="mx-auto flex w-full max-w-3xl justify-end px-4 py-3">
          <Link href="/cuenta/" className="etiqueta corte-angulo bg-acento px-5 py-2 text-fondo hover:bg-acento/90">
            Ingresar
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-4 py-12 text-center sm:py-16">
        <h1>
          <Image src="/brand/rugby360-blanco.svg" alt="Rugby 360 · CUBA" width={320} height={247} priority />
        </h1>
        <p className="mt-2 text-lg font-semibold italic text-suave">La información también juega.</p>
        <Image
          src="/brand/cuba-escudo.png"
          alt="Escudo del Club Universitario de Buenos Aires"
          width={48}
          height={71}
          className="mt-6"
        />
        <p className="etiqueta mt-3 text-acento">Departamento de Tecnología · Capitanía de Rugby</p>

        <p className="mt-6 max-w-xl text-base leading-relaxed text-suave">
          Herramientas para generar información valiosa y tomar mejores decisiones en el rugby del club,
          con foco en el plantel de Mayores.
        </p>

        <span className="mt-8 inline-flex items-center gap-2 rounded-full border border-acento/40 bg-superficie px-4 py-1.5 text-sm font-medium text-acento">
          <span className="h-2 w-2 animate-pulse rounded-full bg-acento" />
          En construcción
        </span>

        <section className="mt-12 w-full">
          <h2 className="etiqueta text-left text-tenue">Próximos módulos</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {modulos.map((m, i) => (
              <li
                key={m.nombre}
                className="flex items-start gap-3 rounded-2xl border border-borde bg-superficie p-4 text-left"
              >
                <span className="titulo flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-acento bg-cuba-azul text-sm text-texto">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold text-texto">{m.nombre}</p>
                  <p className="text-sm text-tenue">{m.detalle}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-borde px-4 py-4 text-center text-xs text-tenue">
        Club Universitario de Buenos Aires · Desde 1918
      </footer>
    </div>
  );
}
