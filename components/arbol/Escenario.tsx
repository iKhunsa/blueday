"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { esFoto, type Estado, type Foto, type Trazo } from "@/lib/arbol/estado";
import { crearMotor, type Motor } from "./motor/motor";
import { useGestos, type Acciones } from "./useGestos";

export type Seleccion = { coleccion: "items" | "trazos"; id: string } | null;
export type ControlEscenario = { capturar: () => Promise<Blob> };

type Edicion = Acciones & {
  seleccion: Seleccion;
  /** Con pincel activo, arrastrar dibuja una guirnalda o luces. */
  pincel: Pick<Trazo, "clase" | "estilo"> | null;
};

type Props = {
  ref?: Ref<ControlEscenario>;
  estado: Estado;
  /** Sin edición (teléfono) solo se pueden abrir las fotos. */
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

export default function Escenario({ ref, estado, edicion, alAbrirFoto }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [motor, setMotor] = useState<Motor | null>(null);
  const [sin3D, setSin3D] = useState(false);
  const { seleccion, pincel, ...acciones } = edicion ?? SOLO_MIRAR;
  const { arrastrada, borrador, manejadores } = useGestos(estado, motor, pincel !== null, {
    ...acciones,
    alTocarPieza: (pieza) => (esFoto(pieza) ? alAbrirFoto(pieza) : acciones.alTocarPieza(pieza)),
  });

  useEffect(() => {
    let nuevo: Motor;
    try {
      nuevo = crearMotor(lienzo.current!);
    } catch (error) {
      console.error("No se pudo iniciar WebGL:", error);
      setSin3D(true);
      return;
    }
    setMotor(nuevo);
    return nuevo.destruir;
  }, []);

  const clase = pincel?.clase;
  const estilo = pincel?.estilo;
  useEffect(() => {
    motor?.actualizar({
      estado,
      seleccion: seleccion?.id ?? null,
      arrastrada,
      borrador: borrador && clase && estilo ? { clase, estilo, puntos: borrador } : null,
    });
  }, [motor, estado, seleccion, arrastrada, borrador, clase, estilo]);

  useImperativeHandle(ref, () => ({ capturar: () => motor!.capturar() }), [motor]);

  if (sin3D) return <p className="pt-24 text-center">Este dispositivo no puede mostrar el árbol en 3D.</p>;

  return (
    <canvas
      ref={lienzo}
      className={`mx-auto block aspect-[5/6] h-full max-h-full w-auto max-w-full select-none rounded-2xl ${edicion ? "touch-none" : ""}`}
      role="img"
      aria-label={`Nuestro árbol de Navidad, con ${estado.items.length} adornos y ${estado.fotos.length} fotos`}
      // Solo mirando no se arrastra nada: un toque sobre una Polaroid la abre.
      {...(edicion
        ? manejadores
        : {
            onClick: (e) => {
              const id = motor?.localizar(e.clientX, e.clientY).pieza;
              const foto = estado.fotos.find((f) => f.id === id);
              if (foto) alAbrirFoto(foto);
            },
          })}
    />
  );
}
