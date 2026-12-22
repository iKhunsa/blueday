"use client";

import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Foto } from "@/lib/arbol/estado";
import { urlFoto } from "@/lib/arbol/imagen";

type Props = { foto: Foto; alCerrar: () => void; alQuitar?: () => void };

/** La Polaroid en grande. Modal nativo: trae foco atrapado y Escape. */
export default function VistaFoto({ foto, alCerrar, alQuitar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const reducido = useReducedMotion();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  return (
    <dialog ref={dialogo} onClose={alCerrar} onClick={alCerrar} aria-label={foto.texto || "Foto del árbol"}
      className="m-auto bg-transparent p-0 text-[#3a2a20] backdrop:bg-black/80 backdrop:backdrop-blur-sm">
      <motion.figure
        initial={{ opacity: 0, transform: reducido ? "scale(1)" : "scale(0.95)" }}
        animate={{ opacity: 1, transform: "scale(1)" }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="rounded-sm bg-[#fdfaf3] p-3 pb-2 shadow-2xl"
      >
        <img src={urlFoto(foto.fotoId)} alt={foto.texto || "Foto del árbol"}
          className="block max-h-[72dvh] max-w-[86vw] object-contain" />
        <figcaption className="font-frase max-w-[86vw] pt-2 text-center text-xl italic">{foto.texto}</figcaption>
        <div className="flex justify-center gap-6 pt-1 text-sm">
          {alQuitar && <button onClick={alQuitar} className="min-h-11 px-3 text-[#a3142c]">Quitar del árbol</button>}
          <button onClick={() => dialogo.current?.close()} autoFocus className="min-h-11 px-3">Cerrar</button>
        </div>
      </motion.figure>
    </dialog>
  );
}
