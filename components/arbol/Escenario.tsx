"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { esFoto, type Estado, type Foto, type Trazo } from "@/lib/arbol/estado";
import { crearMotor, type Calidad, type Motor } from "./motor/motor";
import { useGestos, type Acciones } from "./useGestos";

export type Seleccion = { coleccion: "items" | "trazos"; id: string } | null;
export type ControlEscenario = {
  capturar: () => Promise<Blob>;
  lado: () => number;
  girar: (radianes: number) => void;
  acercar: (factor: number) => void;
  restablecer: () => void;
};

type Edicion = Acciones & {
  seleccion: Seleccion;
  /** Con pincel activo, arrastrar dibuja una guirnalda o luces. */
  pincel: Pick<Trazo, "clase" | "estilo"> | null;
};

type Props = {
  ref?: Ref<ControlEscenario>;
  estado: Estado;
  calidad: Calidad;
  /** Sin edición solo se gira el árbol y se abren las fotos. */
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

export default function Escenario({ ref, calidad, estado, edicion, alAbrirFoto }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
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

  useImperativeHandle(ref, () => ({
    capturar: () => motor!.capturar(),
    lado: () => motor?.lado() ?? 0,
    girar: (radianes) => motor?.girar(radianes),
    acercar: (factor) => motor?.acercar(factor),
    restablecer: () => motor?.restablecer(),
  }), [motor]);

  if (sin3D) return <p className="pt-24 text-center">Este dispositivo no puede mostrar el árbol en 3D.</p>;

  return (
    <canvas
      key={calidad}
      ref={lienzo}
      className={`block h-full w-full select-none ${edicion ? "touch-none" : "touch-pan-y"}`}
      role="img"
      aria-label={`Nuestro árbol de Navidad, con ${estado.items.length} adornos y ${estado.fotos.length} fotos`}
      {...manejadores}
    />
  );
}
