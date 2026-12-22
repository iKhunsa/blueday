"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { urlValida, type Cinta } from "@/lib/arbol/cine";

type Props = { cintas: [Cinta, Cinta]; alGuardar: (cintas: [Cinta, Cinta]) => void; alCerrar: () => void };

/** Qué película hay grabada en cada casete. */
export default function Casetes({ cintas, alGuardar, alCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [borrador, setBorrador] = useState(cintas);
  const [error, setError] = useState("");
  useEffect(() => dialogo.current?.showModal(), []);

  const cambiar = (n: number, campo: keyof Cinta, valor: string) =>
    setBorrador(borrador.map((c, i) => (i === n ? { ...c, [campo]: valor } : c)) as [Cinta, Cinta]);
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const limpio = borrador.map((c) => ({ titulo: c.titulo.trim(), url: c.url.trim() })) as [Cinta, Cinta];
    if (!limpio.every((c) => urlValida(c.url))) return setError("El enlace debe empezar por https://");
    alGuardar(limpio);
    dialogo.current?.close();
  };

  return (
    <dialog ref={dialogo} onClose={alCerrar} aria-labelledby="titulo-casetes"
      className="m-auto w-[min(32rem,92vw)] rounded-3xl border border-white/15 bg-[#040d24] p-5 text-[var(--texto)] backdrop:bg-black/70">
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <h2 id="titulo-casetes" className="text-lg font-semibold">📼 Casetes</h2>
        {borrador.map((c, n) => (
          <fieldset key={n} className="flex flex-col gap-2">
            <legend className="mb-1 text-sm">Casete {n + 1}</legend>
            <input value={c.titulo} maxLength={60} aria-label={`Título del casete ${n + 1}`} placeholder="Título"
              onChange={(e) => cambiar(n, "titulo", e.target.value)}
              className="min-h-11 rounded-xl border border-white/20 bg-transparent px-3 text-base" />
            <input value={c.url} maxLength={500} inputMode="url" aria-label={`Enlace del casete ${n + 1}`}
              placeholder="https://youtu.be/… o un archivo .mp4" onChange={(e) => cambiar(n, "url", e.target.value)}
              className="min-h-11 rounded-xl border border-white/20 bg-transparent px-3 text-base" />
          </fieldset>
        ))}
        {error && <p role="alert" className="text-sm text-[#ff9a9a]">{error}</p>}
        <p className="text-xs text-[var(--texto-suave)]">Sirve un video de YouTube (público u oculto), de ok.ru o el enlace directo a un MP4 o WebM. No importa cuánto dure.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="boton-arbol" onClick={() => dialogo.current?.close()}>Cancelar</button>
          <button type="submit" className="boton-arbol" aria-pressed="true">Guardar</button>
        </div>
      </form>
    </dialog>
  );
}
