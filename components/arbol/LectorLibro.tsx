"use client";

import { useEffect, useRef, useState } from "react";
import { rango, tomoDe, type Dia } from "@/lib/arbol/libros";

type Props = { dias: Dia[]; numero: number; total: number; alCerrar: () => void; alPasar: () => void };

/** El libro abierto: un día por página, en orden. */
export default function LectorLibro({ dias, numero, total, alCerrar, alPasar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tomo = tomoDe(dias, numero, total);
  const [pagina, setPagina] = useState(0);
  const dia = tomo[pagina];
  useEffect(() => dialogo.current?.showModal(), []);

  const ir = (salto: number) => {
    const destino = Math.max(0, Math.min(tomo.length - 1, pagina + salto));
    if (destino === pagina) return;
    setPagina(destino);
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
          <button className="min-h-11 rounded-full border border-[#8a6a42] px-4 disabled:opacity-35" disabled={pagina === 0} onClick={() => ir(-1)}>
            ← Anterior
          </button>
          <span className="text-xs tabular-nums">{pagina + 1} / {tomo.length || 1}</span>
          <button className="min-h-11 rounded-full border border-[#8a6a42] px-4 disabled:opacity-35" disabled={pagina >= tomo.length - 1} onClick={() => ir(1)}>
            Siguiente →
          </button>
        </div>
        <button className="min-h-11 rounded-full bg-[#5b3a26] text-[#f4ead4]" onClick={() => dialogo.current?.close()}>Cerrar el libro</button>
      </div>
    </dialog>
  );
}
