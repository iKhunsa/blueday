"use client";

import { useRef, useState, type PointerEvent as EventoPuntero } from "react";
import { LIMITES, type Estado, type Pieza, type Punto } from "@/lib/arbol/estado";
import {
  aArbol, aPantalla, colgar, dentroDelArbol, dentroDelLienzo, marcoDe, type Escala,
} from "@/lib/arbol/geometria";

export type Acciones = {
  alTocar: (punto: Punto) => void;
  alTocarPieza: (pieza: Pieza) => void;
  alTocarTrazo: (id: string) => void;
  alMover: (pieza: Pieza) => void;
  alDibujar: (puntos: Punto[]) => void;
};

type Gesto =
  | { modo: "tocar"; inicio: Punto; trazo: string | null }
  | { modo: "mover"; inicio: Punto; pieza: Pieza; destino: Pieza | null }
  | { modo: "dibujar"; puntos: Punto[] };

const UMBRAL = 6;
const distancia = ([ax, ay]: Punto, [bx, by]: Punto) => Math.hypot(ax - bx, ay - by);

/** Distingue tocar, arrastrar una pieza y dibujar con el dedo sobre el SVG. */
export function useGestos(estado: Estado, escala: Escala, dibujando: boolean, acciones: Acciones) {
  const gesto = useRef<Gesto | null>(null);
  // Vista previa mientras dura el gesto; nada se guarda hasta soltar.
  const [arrastrada, setArrastrada] = useState<Pieza | null>(null);
  const [borrador, setBorrador] = useState<Punto[] | null>(null);

  const puntoDe = (evento: EventoPuntero<SVGSVGElement>): Punto => {
    const matriz = evento.currentTarget.getScreenCTM()!.inverse();
    const p = new DOMPoint(evento.clientX, evento.clientY).matrixTransform(matriz);
    return [p.x, p.y];
  };

  const limpiar = () => {
    gesto.current = null;
    setArrastrada(null);
    setBorrador(null);
  };

  const onPointerDown = (evento: EventoPuntero<SVGSVGElement>) => {
    if (evento.button !== 0) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    const inicio = puntoDe(evento);
    const marcado = (atributo: string) => (evento.target as Element).closest(`[${atributo}]`)?.getAttribute(atributo) ?? null;
    const id = marcado("data-pieza");
    const pieza = [...estado.items, ...estado.fotos].find((p) => p.id === id);
    if (dibujando) gesto.current = { modo: "dibujar", puntos: [dentroDelArbol(aArbol(inicio, escala))] };
    else if (pieza) gesto.current = { modo: "mover", inicio, pieza, destino: null };
    else gesto.current = { modo: "tocar", inicio, trazo: marcado("data-trazo") };
  };

  const onPointerMove = (evento: EventoPuntero<SVGSVGElement>) => {
    const actual = gesto.current;
    if (!actual || actual.modo === "tocar") return;
    const punto = puntoDe(evento);

    if (actual.modo === "dibujar") {
      const nuevo = dentroDelArbol(aArbol(punto, escala));
      if (distancia(nuevo, actual.puntos[actual.puntos.length - 1]) < 7) return;
      if (actual.puntos.length >= LIMITES.puntos) return;
      actual.puntos.push(nuevo);
      setBorrador([...actual.puntos]);
      return;
    }

    if (!actual.destino && distancia(punto, actual.inicio) < UMBRAL) return;
    const marco = marcoDe(actual.pieza, escala);
    const [px, py] = aPantalla([actual.pieza.x, actual.pieza.y], marco);
    const movido: Punto = [px + punto[0] - actual.inicio[0], py + punto[1] - actual.inicio[1]];
    const [x, y] = dentroDelLienzo(aArbol(movido, marco));
    actual.destino = { ...actual.pieza, x, y };
    setArrastrada(actual.destino);
  };

  const onPointerUp = (evento: EventoPuntero<SVGSVGElement>) => {
    const actual = gesto.current;
    limpiar();
    if (!actual) return;
    if (actual.modo === "dibujar") {
      if (actual.puntos.length > 2) acciones.alDibujar(colgar(actual.puntos));
    } else if (actual.modo === "mover") {
      if (actual.destino) acciones.alMover(actual.destino);
      else acciones.alTocarPieza(actual.pieza);
    } else if (distancia(puntoDe(evento), actual.inicio) < UMBRAL * 2) {
      // Un barrido no es un toque: no se cuelga ni se elige nada al pasar por encima.
      if (actual.trazo) acciones.alTocarTrazo(actual.trazo);
      else acciones.alTocar(actual.inicio);
    }
  };

  return { arrastrada, borrador, manejadores: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: limpiar } };
}
