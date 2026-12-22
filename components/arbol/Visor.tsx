"use client";

// Vista de teléfono: solo el árbol; tocar una Polaroid la abre.
import { useState } from "react";
import type { Estado } from "@/lib/arbol/estado";
import Escenario from "./Escenario";
import VistaFoto from "./VistaFoto";

export default function Visor({ estado }: { estado: Estado }) {
  const [fotoAbierta, setFotoAbierta] = useState<string | null>(null);
  const foto = estado.fotos.find((f) => f.id === fotoAbierta);

  return (
    <div className="min-h-0 flex-1">
      <Escenario estado={estado} alAbrirFoto={(f) => setFotoAbierta(f.id)} />
      {foto && <VistaFoto foto={foto} alCerrar={() => setFotoAbierta(null)} />}
    </div>
  );
}
