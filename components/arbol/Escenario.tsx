"use client";

import type { Ref } from "react";
import { esFoto, type Estado, type Foto, type Pieza, type Trazo } from "@/lib/arbol/estado";
import { ALTO, ANCHO, PUNTA, aPantalla, escalaDe, marcoDe } from "@/lib/arbol/geometria";
import { Polaroid, Tramo } from "./Adornos";
import { PIEZAS } from "./catalogo";
import { Arbol, Fondo } from "./Decorado";
import { useGestos, type Acciones } from "./useGestos";

export type Seleccion = { coleccion: "items" | "trazos"; id: string } | null;

type Edicion = Acciones & {
  seleccion: Seleccion;
  /** Con pincel activo, arrastrar dibuja una guirnalda o luces. */
  pincel: Pick<Trazo, "clase" | "estilo"> | null;
};

type Props = {
  ref?: Ref<SVGSVGElement>;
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
  const { config } = estado;
  const escala = escalaDe(config);
  const { seleccion, pincel, ...acciones } = edicion ?? SOLO_MIRAR;
  const { arrastrada, borrador, manejadores } = useGestos(estado, escala, pincel !== null, {
    ...acciones,
    alTocarPieza: (pieza) => (esFoto(pieza) ? alAbrirFoto(pieza) : acciones.alTocarPieza(pieza)),
  });

  const pintar = (original: Pieza) => {
    const pieza = arrastrada?.id === original.id ? arrastrada : original;
    const [x, y] = aPantalla([pieza.x, pieza.y], marcoDe(pieza, escala));
    return (
      <g key={pieza.id} data-pieza={pieza.id} transform={`translate(${x} ${y})`} cursor="pointer"
        onClick={!edicion && esFoto(pieza) ? () => alAbrirFoto(pieza) : undefined}>
        {seleccion?.id === pieza.id && (
          <circle data-no-exportar r="34" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="6 5" />
        )}
        {esFoto(pieza) ? <Polaroid foto={pieza} /> : PIEZAS[pieza.tipo].dibujo}
      </g>
    );
  };

  const [puntaX, puntaY] = aPantalla(PUNTA, escala);

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      className={`block h-full w-full select-none rounded-2xl ${edicion ? "touch-none" : ""}`}
      role="img"
      aria-label={`Nuestro árbol de Navidad, con ${estado.items.length} adornos y ${estado.fotos.length} fotos`}
      {...(edicion ? manejadores : {})}
    >
      <Fondo escena={config.escena} />
      <Arbol config={config} escala={escala} />
      {/* "Encender": la habitación se oscurece y lo que se cuelga sigue brillando encima */}
      {config.encendido && <rect width={ANCHO} height={ALTO} fill="#000814" opacity="0.45" />}
      {estado.trazos.map((t) => (
        <g key={t.id} data-trazo={t.id} opacity={seleccion?.id === t.id ? 0.55 : 1}>
          <Tramo {...t} puntos={t.puntos.map((p) => aPantalla(p, escala))} encendido={config.encendido} />
        </g>
      ))}
      {borrador && borrador.length > 1 && pincel && (
        <Tramo {...pincel} puntos={borrador.map((p) => aPantalla(p, escala))} />
      )}
      {estado.items.map(pintar)}
      {config.punta && (
        <g transform={`translate(${puntaX} ${puntaY})`}>
          {config.encendido && <circle r="56" fill="#ffe9a8" opacity="0.35" />}
          {PIEZAS[config.punta].dibujo}
        </g>
      )}
      {estado.fotos.map(pintar)}
    </svg>
  );
}
