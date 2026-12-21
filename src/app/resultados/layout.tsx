import type { Metadata } from "next";

// Link de resultados en vivo que el staff pasa a mano a las familias: no se indexa
export const metadata: Metadata = {
  title: "Resultados en vivo · R-360",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
