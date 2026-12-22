"use client";

import { useState, type ChangeEvent } from "react";
import { subirFoto } from "@/lib/arbol/imagen";

/** Botón para elegir una imagen y subirla al almacén privado. */
export default function SubirFoto({ texto, alSubir }: { texto: string; alSubir: (fotoId: string) => void }) {
  const [paso, setPaso] = useState<"listo" | "subiendo" | "fallo">("listo");
  const elegir = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setPaso("subiendo");
    try {
      alSubir(await subirFoto(archivo));
      setPaso("listo");
    } catch (error) {
      console.error(error);
      setPaso("fallo");
    }
  };
  return (
    <>
      <label className="boton-arbol cursor-pointer">
        {paso === "subiendo" ? "Subiendo…" : texto}
        <input type="file" accept="image/*" className="sr-only" disabled={paso === "subiendo"} onChange={elegir} />
      </label>
      {paso === "fallo" && <p role="alert" className="text-sm text-[#ff9a9a]">No se pudo subir la foto. Prueba con otra.</p>}
    </>
  );
}
