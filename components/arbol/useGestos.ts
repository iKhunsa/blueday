"use client";

import { useRef, useState, type PointerEvent as EventoPuntero } from "react";
import { LIMITES, type Apoyo, type Estado, type Pieza, type Punto } from "@/lib/arbol/estado";
import { dentroDelArbol, dentroDelLienzo, escalaDe, puntoDeColgado } from "@/lib/arbol/geometria";
import type { Motor } from "./motor/motor";

export type Acciones = {
  alTocar: (punto: Punto, lado: number) => void;
  alTocarPieza: (pieza: Pieza) => void;
  alTocarTrazo: (id: string) => void;
  alMover: (pieza: Pieza) => void;
  alDibujar: (puntos: Punto[], lado: number, apoyos: Apoyo[]) => void;
};

type Gesto =
  | { modo: "tocar"; x: number; y: number; pieza: Pieza | null; trazo: string | null }
  | { modo: "girar"; x: number }
  | { modo: "mover"; x: number; y: number; pieza: Pieza; destino: Pieza | null }
  | { modo: "dibujar"; puntos: Punto[]; apoyos: Apoyo[]; lado: number; x: number; y: number };

const UMBRAL = 7;
const RADIANES_POR_PIXEL = 0.01;

/**
 * Tocar cuelga o elige, arrastrar una pieza la mueve, arrastrar el resto gira
 * el árbol y, con pincel, dibuja.
 */
export function useGestos(estado: Estado, motor: Motor | null, dibujando: boolean, editable: boolean, acciones: Acciones) {
  const gesto = useRef<Gesto | null>(null);
  // Vista previa mientras dura el gesto; nada se guarda hasta soltar.
  const [arrastrada, setArrastrada] = useState<Pieza | null>(null);
  const [borrador, setBorrador] = useState<{ puntos: Punto[]; a: number; q: Apoyo[] } | null>(null);

  const limpiar = () => {
    gesto.current = null;
    setArrastrada(null);
    setBorrador(null);
  };

  const onPointerDown = (evento: EventoPuntero) => {
    if (evento.button !== 0 || !motor) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    const { punto, pieza: id, trazo, lado, apoyo } = motor.localizar(evento.clientX, evento.clientY);
    const pieza = [...estado.items, ...estado.fotos].find((p) => p.id === id) ?? null;
    const { clientX: x, clientY: y } = evento;
    if (dibujando) {
      // Puede empezar fuera del árbol: el primer apoyo será la primera rama que toque.
      gesto.current = { modo: "dibujar", puntos: apoyo ? [dentroDelArbol(punto)] : [], apoyos: apoyo ? [apoyo] : [], lado, x, y };
    }
    else if (pieza && editable) gesto.current = { modo: "mover", x, y, pieza, destino: null };
    else gesto.current = { modo: "tocar", x, y, pieza, trazo };
  };

  const onPointerMove = (evento: EventoPuntero) => {
    const actual = gesto.current;
    if (!actual || !motor) return;
    const { clientX, clientY } = evento;

    if (actual.modo === "tocar") {
      if (Math.abs(clientX - actual.x) > UMBRAL) gesto.current = { modo: "girar", x: clientX };
      return;
    }
    if (actual.modo === "girar") {
      motor.girar((clientX - actual.x) * RADIANES_POR_PIXEL);
      actual.x = clientX;
      return;
    }
    const { punto, lado, apoyo } = motor.localizar(clientX, clientY);
    if (actual.modo === "dibujar") {
      // Solo cuentan las ramas: en un hueco, la tira pasa de un apoyo al siguiente.
      if (!apoyo || actual.apoyos.length >= LIMITES.puntos) return;
      if (actual.apoyos.length && Math.hypot(clientX - actual.x, clientY - actual.y) < 6) return;
      Object.assign(actual, { x: clientX, y: clientY });
      actual.puntos.push(dentroDelArbol(punto));
      actual.apoyos.push(apoyo);
      setBorrador({ puntos: [...actual.puntos], a: actual.lado, q: [...actual.apoyos] });
      return;
    }
    if (!actual.destino && Math.hypot(clientX - actual.x, clientY - actual.y) < UMBRAL) return;
    // Se coloca donde está el puntero, en la cara que se está mirando.
    const tipo = "tipo" in actual.pieza ? actual.pieza.tipo : "foto";
    const [x, y] = dentroDelLienzo(puntoDeColgado(tipo, punto, escalaDe(estado.config)));
    actual.destino = { ...actual.pieza, x, y, a: lado };
    setArrastrada(actual.destino);
  };

  const onPointerUp = (evento: EventoPuntero) => {
    const actual = gesto.current;
    limpiar();
    if (!actual || !motor) return;
    if (actual.modo === "dibujar") {
      // Se guarda justo lo que mostraba la vista previa.
      if (actual.apoyos.length > 1) acciones.alDibujar(actual.puntos, actual.lado, actual.apoyos);
    } else if (actual.modo === "mover") {
      // Se guarda la rama que mostraba la vista previa.
      if (actual.destino) acciones.alMover({ ...actual.destino, r: motor.ramaDe(actual.destino.id) });
      else acciones.alTocarPieza(actual.pieza);
    } else if (actual.modo === "tocar") {
      // Un barrido vertical no es un toque.
      if (Math.abs(evento.clientY - actual.y) > UMBRAL * 2) return;
      const { punto, lado } = motor.localizar(evento.clientX, evento.clientY);
      if (actual.pieza) acciones.alTocarPieza(actual.pieza);
      else if (actual.trazo) acciones.alTocarTrazo(actual.trazo);
      else acciones.alTocar(punto, lado);
    }
  };

  return { arrastrada, borrador, manejadores: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: limpiar } };
}
