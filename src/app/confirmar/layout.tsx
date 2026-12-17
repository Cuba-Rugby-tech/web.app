import type { Metadata } from "next";

// Link que el staff pasa a mano a las familias: no se indexa
export const metadata: Metadata = {
  title: "Confirmar partido · R-360",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
