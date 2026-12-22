"use client";

import { useEffect, useRef } from "react";
import { urlFoto } from "@/lib/arbol/imagen";
import FotoAmpliable from "./FotoAmpliable";
import SubirFoto from "./SubirFoto";

type Props = { fotoId?: string; alElegirFoto: (fotoId: string) => void; alCerrar: () => void };

/** El mensaje de Papá Noel y la Polaroid que trae. */
export default function PapaNoel({ fotoId, alElegirFoto, alCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogo.current?.showModal(), []);

  return (
    <dialog ref={dialogo} onClose={alCerrar} aria-labelledby="titulo-noel"
      className="m-auto w-[min(24rem,92vw)] rounded-3xl border border-[#c6a15b] bg-[#3a0d12] p-5 text-center text-[#fdf6ec] backdrop:bg-black/55">
      <h2 id="titulo-noel" className="font-frase text-2xl italic">¡Feliz Navidad, Allie! 🎅</h2>
      <p className="mt-2 text-base">Este año fuiste una chica muy buena. Te mereces un gran regalo.</p>
      <figure className="mx-auto mt-4 w-56 rotate-[-3deg] rounded-sm bg-[#fdfaf3] p-3 pb-8 shadow-2xl">
        {fotoId
          // Entera, sin recortar, sea vertical u horizontal.
          ? <FotoAmpliable src={urlFoto(fotoId)} alt="El regalo de Papá Noel" className="max-h-[42dvh] w-full object-contain" />
          : <div className="grid aspect-square w-full place-items-center bg-[#e9e2d4] text-sm text-[#6b5a48]">Aquí irá tu foto</div>}
      </figure>
      <div className="mt-4 flex flex-col gap-2">
        {/* Una vez puesta, la foto ya no se cambia. */}
        {!fotoId && <SubirFoto texto="Poner la foto del regalo" alSubir={alElegirFoto} />}
        <button className="boton-arbol" onClick={() => dialogo.current?.close()}>Gracias, Papá Noel</button>
      </div>
    </dialog>
  );
}
