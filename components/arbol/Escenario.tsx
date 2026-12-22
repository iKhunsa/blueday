"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { esFoto, type Estado, type Foto, type Trazo } from "@/lib/arbol/estado";
import { calidadGuardada, crearMotor, type Calidad, type Motor } from "./motor/motor";
import { useGestos, type Acciones } from "./useGestos";

export type Seleccion = { coleccion: "items" | "trazos"; id: string } | null;
export type ControlEscenario = { capturar: () => Promise<Blob>; lado: () => number };

type Edicion = Acciones & {
  seleccion: Seleccion;
  /** Con pincel activo, arrastrar dibuja una guirnalda o luces. */
  pincel: Pick<Trazo, "clase" | "estilo"> | null;
};

type Props = {
  ref?: Ref<ControlEscenario>;
  estado: Estado;
  /** Sin edición (teléfono) solo se gira el árbol y se abren las fotos. */
  edicion?: Edicion;
  alAbrirFoto: (foto: Foto) => void;
};

const SOLO_MIRAR: Edicion = {
  seleccion: null,
  pincel: null,
  alTocar: () => {},
  alTocarPieza: () => {},
  alTocarTrazo: () => {},
  alMover: () => {},
  alDibujar: () => {},
};

const CALIDADES: Record<Calidad, string> = { baja: "Baja", media: "Media", alta: "Alta" };

export default function Escenario({ ref, estado, edicion, alAbrirFoto }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [calidad, setCalidad] = useState<Calidad>(calidadGuardada);
  const [motor, setMotor] = useState<Motor | null>(null);
  const [sin3D, setSin3D] = useState(false);
  const { seleccion, pincel, ...acciones } = edicion ?? SOLO_MIRAR;
  const { arrastrada, borrador, manejadores } = useGestos(estado, motor, pincel !== null, edicion !== undefined, {
    ...acciones,
    alTocarPieza: (pieza) => (esFoto(pieza) ? alAbrirFoto(pieza) : acciones.alTocarPieza(pieza)),
  });

  useEffect(() => {
    let nuevo: Motor;
    try {
      nuevo = crearMotor(lienzo.current!, undefined, calidad);
    } catch (error) {
      console.error("No se pudo iniciar WebGL:", error);
      setSin3D(true);
      return;
    }
    setMotor(nuevo);
    return nuevo.destruir;
  }, [calidad]);

  const clase = pincel?.clase;
  const estilo = pincel?.estilo;
  useEffect(() => {
    motor?.actualizar({
      estado,
      seleccion: seleccion?.id ?? null,
      arrastrada,
      borrador: borrador && clase && estilo ? { clase, estilo, ...borrador } : null,
    });
  }, [motor, estado, seleccion, arrastrada, borrador, clase, estilo]);

  // La rueda acerca y aleja; se registra a mano para poder cancelar el desplazamiento.
  useEffect(() => {
    const nodo = lienzo.current;
    if (!nodo || !motor) return;
    const alRodar = (e: WheelEvent) => {
      e.preventDefault();
      motor.acercar(e.deltaY > 0 ? 1.08 : 0.92);
    };
    nodo.addEventListener("wheel", alRodar, { passive: false });
    return () => nodo.removeEventListener("wheel", alRodar);
  }, [motor]);

  useImperativeHandle(ref, () => ({ capturar: () => motor!.capturar(), lado: () => motor?.lado() ?? 0 }), [motor]);

  if (sin3D) return <p className="pt-24 text-center">Este dispositivo no puede mostrar el árbol en 3D.</p>;

  const boton = "boton-arbol min-w-11 !px-3";
  return (
    <div className="relative mx-auto flex h-full w-full justify-center">
      <canvas
        key={calidad}
        ref={lienzo}
        className={`block aspect-[5/6] h-full max-h-full w-auto max-w-full select-none rounded-2xl ${edicion ? "touch-none" : "touch-pan-y"}`}
        role="img"
        aria-label={`Nuestro árbol de Navidad, con ${estado.items.length} adornos y ${estado.fotos.length} fotos`}
        {...manejadores}
      />
      <div className="no-imprimir absolute right-2 top-2 flex flex-col items-end gap-2">
        <button className={boton} aria-label="Girar el árbol a la izquierda" onClick={() => motor?.girar(-Math.PI / 6)}>⟲</button>
        <button className={boton} aria-label="Acercar" onClick={() => motor?.acercar(0.85)}>＋</button>
        <button className={boton} aria-label="Alejar" onClick={() => motor?.acercar(1.18)}>－</button>
        <button className={boton} aria-label="Girar el árbol a la derecha" onClick={() => motor?.girar(Math.PI / 6)}>⟳</button>
        <label className={boton}>
          <span className="sr-only">Calidad gráfica</span>
          <select
            value={calidad}
            onChange={(e) => {
              localStorage.setItem("arbol-calidad", e.target.value);
              setCalidad(e.target.value as Calidad);
            }}
            className="bg-transparent outline-none [&>option]:text-black"
          >
            {Object.entries(CALIDADES).map(([v, nombre]) => <option key={v} value={v}>{nombre}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}
