"use client";

import { useRef } from "react";

/** Una foto que, al tocarla, se ve a pantalla completa; otro toque la cierra. */
export default function FotoAmpliable({ src, alt, className }: { src: string; alt: string; className: string }) {
  const grande = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-label="Ver la foto en grande" className="block w-full cursor-zoom-in" onClick={() => grande.current?.showModal()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className={className} />
      </button>
      {/* Su cierre no debe llegar a la ventana de debajo. */}
      <dialog ref={grande} aria-label={alt} onClose={(e) => e.stopPropagation()} onClick={() => grande.current?.close()}
        className="m-auto max-h-none max-w-none cursor-zoom-out border-0 bg-transparent p-0 backdrop:bg-black/90">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="max-h-[94dvh] max-w-[94vw] rounded-sm object-contain" />
      </dialog>
    </>
  );
}
