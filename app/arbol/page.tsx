import type { Metadata } from "next";
import PaginaArbol from "@/components/arbol/PaginaArbol";

export const metadata: Metadata = {
  title: "Nuestro árbol",
  robots: { index: false },
};

export default function Arbol() {
  return <PaginaArbol />;
}
