import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ConfirmacionProvider } from "@/components/ui/Confirmacion";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rugby CUBA · Tecnología",
  description:
    "Herramientas del Departamento de Tecnología de la Capitanía de Rugby del Club Universitario de Buenos Aires.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}
      >
        <AuthProvider>
          <ConfirmacionProvider>{children}</ConfirmacionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
