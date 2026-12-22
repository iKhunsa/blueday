"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { alternarAleatorio, alternarRadio, alternarRepetir, cambiarPista, cargarPistas, elegirPista, escucharRadio, leerRadio, ponerVolumen } from "@/lib/arbol/radio";

export default function Radio({ alCerrar }: { alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const radio = useSyncExternalStore(escucharRadio, leerRadio, leerRadio);
  useEffect(() => {
    dialogo.current?.showModal();
    void cargarPistas();
  }, []);

  return (
    <dialog ref={dialogo} onClose={alCerrar} aria-labelledby="titulo-radio"
      className="m-auto w-[min(26rem,92vw)] rounded-3xl border border-white/15 bg-[#040d24] p-5 text-[var(--texto)] backdrop:bg-black/50">
      <h2 id="titulo-radio" className="text-lg font-semibold">📻 Radio</h2>
      <p role="status" className="mt-1 min-h-6 text-sm text-[var(--texto-suave)]">
        {radio.sonando ? "Sonando: " : ""}{radio.pistas[radio.indice]?.titulo ?? "Sin canciones"}
      </p>

      <div className="mt-4 flex justify-center gap-3">
        <button className="boton-arbol h-12 w-12" aria-label="Canción anterior" onClick={() => cambiarPista(-1)}>⏮</button>
        <button className="boton-arbol h-12 w-24" aria-pressed={radio.sonando} onClick={alternarRadio}>
          {radio.sonando ? "⏸ Pausa" : "▶ Poner"}
        </button>
        <button className="boton-arbol h-12 w-12" aria-label="Canción siguiente" onClick={() => cambiarPista(1)}>⏭</button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="boton-arbol" aria-pressed={radio.aleatorio} onClick={alternarAleatorio}>🔀 Aleatorio</button>
        <button className="boton-arbol" aria-pressed={radio.repetir} onClick={alternarRepetir}>🔂 Repetir esta</button>
      </div>

      <label className="mt-4 flex items-center gap-3 text-sm">
        Volumen
        <input type="range" min="0" max="1" step="0.05" value={radio.volumen} className="flex-1"
          onChange={(e) => ponerVolumen(Number(e.target.value))} />
      </label>

      <ul className="mt-4 flex max-h-48 flex-col gap-1 overflow-y-auto">
        {radio.pistas.map((p, i) => (
          <li key={p.archivo}>
            <button className="boton-arbol w-full justify-start" aria-pressed={i === radio.indice} onClick={() => elegirPista(i)}>
              {p.titulo}
            </button>
          </li>
        ))}
      </ul>

      <button className="boton-arbol mt-4 w-full" onClick={() => dialogo.current?.close()}>Cerrar</button>
    </dialog>
  );
}
