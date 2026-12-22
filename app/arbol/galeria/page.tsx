import { notFound } from "next/navigation";
import Galeria from "@/components/arbol/Galeria";

/** Herramienta de inspección de modelos: solo existe en desarrollo. */
export default function PaginaGaleria() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Galeria />;
}
