"use client";

import { useEffect, useRef, useState } from "react";
import { rango, tomoDe, type Dia } from "@/lib/arbol/libros";

type Props = {
  dias: Dia[];
  numero: number;
  total: number;
  /** Abrir por la última página: se viene del libro siguiente. */
  desdeElFinal?: boolean;
  alCerrar: () => void;
  alPasar: () => void;
  alOtroLibro: (numero: number, desdeElFinal: boolean) => void;
};

/** El libro abierto: un día por página, en orden. */
export default function LectorLibro({ dias, numero, total, desdeElFinal, alCerrar, alPasar, alOtroLibro }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tomo = tomoDe(dias, numero, total);
  const [pagina, setPagina] = useState(desdeElFinal ? Math.max(0, tomo.length - 1) : 0);
  const dia = tomo[pagina];
  useEffect(() => dialogo.current?.showModal(), []);

  const primera = pagina === 0, ultima = pagina >= tomo.length - 1;
  /** Un día adelante o atrás; al acabarse el libro, se coge el de al lado. */
  const ir = (salto: 1 | -1) => {
    if (salto === 1 && ultima) return numero + 1 < total ? alOtroLibro(numero + 1, false) : undefined;
    if (salto === -1 && primera) return numero > 0 ? alOtroLibro(numero - 1, true) : undefined;
    setPagina(pagina + salto);
    alPasar();
  };

  return (
    <dialog ref={dialogo} onClose={alCerrar} aria-labelledby="titulo-libro"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") ir(1);
        if (e.key === "ArrowLeft") ir(-1);
      }}
      className="m-auto w-[min(30rem,94vw)] rounded-2xl border-8 border-[#5b3a26] bg-[#f4ead4] p-0 text-[#3a2a20] shadow-2xl backdrop:bg-black/55">
      <div className="flex max-h-[80dvh] flex-col gap-3 p-6">
        <h2 id="titulo-libro" className="text-center text-xs uppercase tracking-widest text-[#8a6a42]">
          Libro {numero + 1} de {total} · {rango(tomo)}
        </h2>
        {dia ? (
          <article className="min-h-48 flex-1 overflow-y-auto">
            <h3 className="font-frase mb-3 text-center text-lg italic">{dia.fechaLarga}</h3>
            <p className="font-frase whitespace-pre-line text-pretty text-base leading-relaxed">{dia.texto}</p>
            {dia.videoId && (
              <a href={`https://youtu.be/${dia.videoId}`} target="_blank" rel="noreferrer" className="mt-3 block text-center underline">
                Ver el video de ese día
              </a>
            )}
          </article>
        ) : (
          <p className="min-h-48 text-center">Este libro todavía está en blanco.</p>
        )}
        <div className="flex items-center justify-between gap-2">
          <button className="min-h-11 rounded-full border border-[#8a6a42] px-4 disabled:opacity-35" disabled={primera && numero === 0} onClick={() => ir(-1)}>
            {primera && numero > 0 ? "← Libro anterior" : "← Día anterior"}
          </button>
          <span className="text-xs tabular-nums">{pagina + 1} / {tomo.length || 1}</span>
          <button className="min-h-11 rounded-full border border-[#8a6a42] px-4 disabled:opacity-35" disabled={ultima && numero + 1 >= total} onClick={() => ir(1)}>
            {ultima && numero + 1 < total ? "Libro siguiente →" : "Día siguiente →"}
          </button>
        </div>
        <button className="min-h-11 rounded-full bg-[#5b3a26] text-[#f4ead4]" onClick={() => dialogo.current?.close()}>Cerrar el libro</button>
      </div>
    </dialog>
  );
}
