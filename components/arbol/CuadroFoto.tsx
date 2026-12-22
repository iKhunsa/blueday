"use client";

import { useEffect, useRef } from "react";
import { urlFoto } from "@/lib/arbol/imagen";
import FotoAmpliable from "./FotoAmpliable";
import SubirFoto from "./SubirFoto";

type Props = {
  titulo: string;
  fotoId?: string;
  /** La foto viene dada: solo se mira. */
  fija?: boolean;
  alGuardar: (fotoId: string) => void;
  alCerrar: () => void;
};

/** Poner, cambiar o quitar la foto de un cuadro o de un regalo. */
export default function CuadroFoto({ titulo, fotoId, fija, alGuardar, alCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogo.current?.showModal(), []);

  return (
    <dialog ref={dialogo} onClose={alCerrar} aria-labelledby="titulo-cuadro"
      className="m-auto w-[min(24rem,92vw)] rounded-3xl border border-white/15 bg-[#040d24] p-5 text-[var(--texto)] backdrop:bg-black/60">
      <h2 id="titulo-cuadro" className="text-lg font-semibold">{titulo}</h2>
      {fotoId && <div className="mt-3"><FotoAmpliable src={urlFoto(fotoId)} alt={titulo} className="max-h-[50dvh] w-full rounded-xl object-contain" /></div>}
      <div className="mt-4 flex flex-col gap-2">
        {!fija && <SubirFoto texto={fotoId ? "Cambiar foto" : "Subir una foto"} alSubir={alGuardar} />}
        {fotoId && !fija && <button className="boton-arbol" onClick={() => alGuardar("")}>Quitar foto</button>}
        <button className="boton-arbol" onClick={() => dialogo.current?.close()}>Cerrar</button>
      </div>
    </dialog>
  );
}
