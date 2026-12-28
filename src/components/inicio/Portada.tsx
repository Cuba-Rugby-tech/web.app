import Image from "next/image";
import Link from "next/link";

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
          Datos de entrenamientos, partidos y salud de todas las divisiones del rugby del club, en un solo
          lugar, para decidir mejor.
        </p>

        <Link
          href="/cuenta/"
          className="corte-angulo mt-8 bg-acento px-8 py-3.5 text-lg font-bold text-fondo hover:bg-acento/90"
        >
          Ingresar con Google
        </Link>
      </main>

      <footer className="border-t border-borde px-4 py-4 text-center text-xs text-tenue">
        Club Universitario de Buenos Aires · Desde 1918
      </footer>
    </div>
  );
}
