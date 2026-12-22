"use client";

// El lugar en primera persona, a pantalla completa: se camina y se mira, no se edita.
import { useEffect, useRef, useState, type PointerEvent as EventoPuntero } from "react";
import type { Paso } from "@/lib/arbol/caminar";
import type { Estado } from "@/lib/arbol/estado";
import { crearCaminante, crearMotor, girarVista, type Motor } from "./motor/motor";
import { golpecito, ronroneo, sorbo } from "@/lib/arbol/sonido";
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

type Props = {
  estado: Estado;
  alSalir: () => void;
  alPulsarLuz: () => void;
  alMeterCinta: (n: 0 | 1) => void;
  alVerPelicula: () => void;
};

export default function Recorrido({ estado, alSalir, alPulsarLuz, alMeterCinta, alVerPelicula }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [caminante] = useState(crearCaminante);
  const [motor, setMotor] = useState<Motor | null>(null);
  const [fotoAbierta, setFotoAbierta] = useState<string | null>(null);
  const [ajustes, setAjustes] = useState({ sensibilidad: 1, invertirY: false, balanceo: true });
  const [capturado, setCapturado] = useState(false);
  const [aviso, setAviso] = useState("");
  const puesta = estado.cine?.puesta ?? null;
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

  // La tele se ve encendida mientras haya un casete puesto, lo pusiera quien lo pusiera.
  useEffect(() => {
    motor?.encenderTele(puesta !== null);
  }, [motor, puesta, estado]);

  useEffect(() => {
    if (!aviso) return;
    const espera = window.setTimeout(() => setAviso(""), 3500);
    return () => window.clearTimeout(espera);
  }, [aviso]);

  useEffect(() => {
    Object.assign(caminante, ajustes);
  }, [caminante, ajustes]);

  useEffect(() => {
    const alTeclear = (activo: boolean) => (e: KeyboardEvent) => {
      const paso = TECLAS[e.key.toLowerCase()];
      if (!paso || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      if (activo) caminante.pasos.add(paso);
      else caminante.pasos.delete(paso);
    };
    const soltar = () => caminante.pasos.clear();
    const bajar = alTeclear(true);
    const subir = alTeclear(false);
    // Con el puntero capturado (opcional en escritorio) se mira sin arrastrar.
    const alMoverRaton = (e: MouseEvent) => {
      if (document.pointerLockElement === lienzo.current) girarVista(caminante, e.movementX, e.movementY);
    };
    const alCapturar = () => setCapturado(document.pointerLockElement === lienzo.current);
    window.addEventListener("keydown", bajar);
    window.addEventListener("keyup", subir);
    window.addEventListener("blur", soltar);
    document.addEventListener("mousemove", alMoverRaton);
    document.addEventListener("pointerlockchange", alCapturar);
    return () => {
      window.removeEventListener("keydown", bajar);
      window.removeEventListener("keyup", subir);
      window.removeEventListener("blur", soltar);
      document.removeEventListener("mousemove", alMoverRaton);
      document.removeEventListener("pointerlockchange", alCapturar);
    };
  }, [caminante]);

  const alBajar = (e: EventoPuntero) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { x: e.clientX, y: e.clientY, recorrido: 0 };
  };
  const alMover = (e: EventoPuntero) => {
    const previo = arrastre.current;
    if (!previo || capturado) return;
    const dx = e.clientX - previo.x;
    const dy = e.clientY - previo.y;
    girarVista(caminante, dx, dy);
    arrastre.current = { x: e.clientX, y: e.clientY, recorrido: previo.recorrido + Math.hypot(dx, dy) };
  };
  const alSoltar = (e: EventoPuntero) => {
    const fue = arrastre.current;
    arrastre.current = null;
    if (!fue || fue.recorrido > TOQUE) return;
    const cosa = motor?.tocar(e.clientX, e.clientY);
    if (cosa === "interruptor") return alPulsarLuz();
    if (cosa === "tele" || (cosa === "video" && puesta !== null)) {
      if (puesta !== null) return alVerPelicula();
      return setAviso("Coge un casete y mételo en la videocasetera");
    }
    if (cosa) {
      void motor!.usar(cosa).then(({ aviso: pista, cinta, hecho }) => {
        if (pista) setAviso(pista);
        if (hecho === "gato") ronroneo();
        if (hecho === "taza") sorbo();
        if (cinta !== undefined) {
          golpecito();
          alMeterCinta(cinta as 0 | 1);
        }
      });
      return;
    }
    const id = motor?.localizar(e.clientX, e.clientY).pieza;
    if (estado.fotos.some((f) => f.id === id)) setFotoAbierta(id!);
  };

  return (
    <dialog ref={dialogo} onClose={alSalir} aria-label="Recorrer el lugar"
      className="m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black p-0 text-[var(--texto)] outline-none">
      <canvas ref={lienzo} className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} />

      <button onClick={() => dialogo.current?.close()} className="boton-arbol absolute left-4 top-[calc(env(safe-area-inset-top)+1rem)]">
        ← Salir
      </button>
      <button onClick={alPulsarLuz} aria-pressed={estado.config.luz !== false}
        className="boton-arbol absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4">
        💡 Luz
      </button>
      <details className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] max-w-56 text-right text-xs">
        <summary className="boton-arbol list-none">Controles</summary>
        <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#040d24]/90 p-3 text-left">
          <p>Arrastra para mirar. Camina con WASD, las flechas o los botones. Toca el gato, la taza, los casetes o el interruptor.</p>
          <label className="flex flex-col gap-1">
            Sensibilidad
            <input type="range" min="0.4" max="2" step="0.1" value={ajustes.sensibilidad}
              onChange={(e) => setAjustes({ ...ajustes, sensibilidad: Number(e.target.value) })} />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={ajustes.invertirY} onChange={(e) => setAjustes({ ...ajustes, invertirY: e.target.checked })} />
            Invertir vertical
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={ajustes.balanceo} onChange={(e) => setAjustes({ ...ajustes, balanceo: e.target.checked })} />
            Balanceo al andar
          </label>
          <button className="boton-arbol" onClick={() => void lienzo.current?.requestPointerLock()}>
            Mirar con el ratón (Esc suelta)
          </button>
        </div>
      </details>

      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-4 grid grid-cols-3 gap-2">
        {BOTONES.map(([paso, signo, nombre, sitio]) => (
          <button key={paso} aria-label={nombre} className={`boton-arbol h-14 w-14 select-none touch-none ${sitio}`}
            onPointerDown={() => caminante.pasos.add(paso)}
            onPointerUp={() => caminante.pasos.delete(paso)}
            onPointerLeave={() => caminante.pasos.delete(paso)}
            onPointerCancel={() => caminante.pasos.delete(paso)}
            onContextMenu={(e) => e.preventDefault()}>
            {signo}
          </button>
        ))}
      </div>

      <p role="status" className="pointer-events-none absolute inset-x-0 bottom-28 text-center">
        {aviso && <span className="rounded-full bg-black/65 px-4 py-2 text-sm">{aviso}</span>}
      </p>

      {foto && <VistaFoto foto={foto} alCerrar={() => setFotoAbierta(null)} />}
    </dialog>
  );
}
