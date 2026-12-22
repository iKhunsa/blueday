"use client";

// El lugar en primera persona, a pantalla completa: se camina y se mira, no se edita.
import { useEffect, useRef, useState, type PointerEvent as EventoPuntero } from "react";
import type { Estado } from "@/lib/arbol/estado";
import { crearCaminante, type Paso } from "./motor/caminar";
import { crearMotor, type Motor } from "./motor/motor";
import VistaFoto from "./VistaFoto";

const TECLAS: Record<string, Paso> = {
  w: "adelante", arrowup: "adelante",
  s: "atras", arrowdown: "atras",
  a: "izquierda", arrowleft: "izquierda",
  d: "derecha", arrowright: "derecha",
};
const BOTONES: [Paso, string, string, string][] = [
  ["adelante", "▲", "Avanzar", "col-start-2"],
  ["izquierda", "◀", "Izquierda", "col-start-1 row-start-2"],
  ["atras", "▼", "Retroceder", "col-start-2 row-start-2"],
  ["derecha", "▶", "Derecha", "col-start-3 row-start-2"],
];
const TOQUE = 6;

export default function Recorrido({ estado, alSalir }: { estado: Estado; alSalir: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [caminante] = useState(crearCaminante);
  const [motor, setMotor] = useState<Motor | null>(null);
  const [fotoAbierta, setFotoAbierta] = useState<string | null>(null);
  const arrastre = useRef<{ x: number; y: number; recorrido: number } | null>(null);
  const foto = estado.fotos.find((f) => f.id === fotoAbierta);

  useEffect(() => {
    dialogo.current?.showModal();
    const nuevo = crearMotor(lienzo.current!, caminante);
    setMotor(nuevo);
    return nuevo.destruir;
  }, [caminante]);

  useEffect(() => {
    motor?.actualizar({ estado, seleccion: null, arrastrada: null, borrador: null });
  }, [motor, estado]);

  useEffect(() => {
    const alTeclear = (activo: boolean) => (e: KeyboardEvent) => {
      const paso = TECLAS[e.key.toLowerCase()];
      if (!paso) return;
      e.preventDefault();
      caminante.pisar(paso, activo);
    };
    const bajar = alTeclear(true);
    const subir = alTeclear(false);
    window.addEventListener("keydown", bajar);
    window.addEventListener("keyup", subir);
    window.addEventListener("blur", caminante.soltar);
    return () => {
      window.removeEventListener("keydown", bajar);
      window.removeEventListener("keyup", subir);
      window.removeEventListener("blur", caminante.soltar);
    };
  }, [caminante]);

  const alBajar = (e: EventoPuntero) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { x: e.clientX, y: e.clientY, recorrido: 0 };
  };
  const alMover = (e: EventoPuntero) => {
    const previo = arrastre.current;
    if (!previo) return;
    const dx = e.clientX - previo.x;
    const dy = e.clientY - previo.y;
    caminante.mirar(dx, dy);
    arrastre.current = { x: e.clientX, y: e.clientY, recorrido: previo.recorrido + Math.hypot(dx, dy) };
  };
  const alSoltar = (e: EventoPuntero) => {
    const fue = arrastre.current;
    arrastre.current = null;
    if (!fue || fue.recorrido > TOQUE) return;
    const id = motor?.localizar(e.clientX, e.clientY).pieza;
    if (estado.fotos.some((f) => f.id === id)) setFotoAbierta(id!);
  };

  return (
    <dialog ref={dialogo} onClose={alSalir} aria-label="Recorrer el lugar"
      className="m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black p-0 text-[var(--texto)]">
      <canvas ref={lienzo} className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} />

      <button onClick={() => dialogo.current?.close()} className="boton-arbol absolute left-4 top-[calc(env(safe-area-inset-top)+1rem)]">
        ← Salir
      </button>
      <p className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.5rem)] px-4 text-center text-xs opacity-80">
        Arrastra para mirar. Camina con WASD, las flechas o los botones.
      </p>

      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-4 grid grid-cols-3 gap-2">
        {BOTONES.map(([paso, signo, nombre, sitio]) => (
          <button key={paso} aria-label={nombre} className={`boton-arbol h-14 w-14 select-none touch-none ${sitio}`}
            onPointerDown={() => caminante.pisar(paso, true)}
            onPointerUp={() => caminante.pisar(paso, false)}
            onPointerLeave={() => caminante.pisar(paso, false)}
            onPointerCancel={() => caminante.pisar(paso, false)}
            onContextMenu={(e) => e.preventDefault()}>
            {signo}
          </button>
        ))}
      </div>

      {foto && <VistaFoto foto={foto} alCerrar={() => setFotoAbierta(null)} />}
    </dialog>
  );
}
