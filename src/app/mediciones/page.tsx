"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// "Peso y altura" se unificó con Nutrición (12/2026): peso y estatura se cargan en los controles de Nutrición.
// Esta ruta queda para los links viejos.
export default function MedicionesPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/nutricion/");
  }, [router]);
  return <p className="p-8 text-tenue">Peso y altura ahora está en Nutrición…</p>;
}
