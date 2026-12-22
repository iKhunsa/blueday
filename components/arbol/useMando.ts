// Mando de PlayStation (o cualquiera con la disposición estándar) en el
// recorrido. La API no avisa de botones: hay que preguntar en cada fotograma.
import { useEffect, useRef, useState } from "react";
import type { Paso } from "@/lib/arbol/caminar";

const BOTON = { equis: 0, circulo: 1, cuadrado: 2, triangulo: 3, l1: 4, r1: 5, l2: 6, r2: 7, options: 9, l3: 10 } as const;
export type Boton = keyof typeof BOTON;

/** Cuánto hay que mover la palanca para que cuente. */
const ZONA_MUERTA = 0.25;
/** Giro con la palanca a fondo, en «píxeles de ratón» por segundo. */
const GIRO = 750;

const palanca = (v = 0) => (Math.abs(v) < ZONA_MUERTA ? 0 : v);

type Acciones = {
  pulsar: (boton: Boton) => void;
  mirar: (dx: number, dy: number) => void;
  /** Hacia dónde anda la palanca izquierda y si se corre. */
  andar: (pasos: Set<Paso>, corre: boolean) => void;
};

export function useMando(acciones: Acciones): boolean {
  const vivo = useRef(acciones);
  const [conectado, setConectado] = useState(false);
  useEffect(() => {
    vivo.current = acciones;
  });

  useEffect(() => {
    const antes = new Set<Boton>();
    let previo = performance.now(), movia = false, cuadro = 0;
    const leer = (ahora: number) => {
      cuadro = requestAnimationFrame(leer);
      const dt = Math.min(0.05, (ahora - previo) / 1000);
      previo = ahora;
      const mando = navigator.getGamepads?.().find((m) => m?.mapping === "standard");
      setConectado(Boolean(mando));
      if (!mando) return;

      for (const [nombre, i] of Object.entries(BOTON) as [Boton, number][]) {
        const apretado = mando.buttons[i]?.pressed;
        if (apretado && !antes.has(nombre)) vivo.current.pulsar(nombre);
        if (apretado) antes.add(nombre);
        else antes.delete(nombre);
      }

      const [x, y, giroX, giroY] = [0, 1, 2, 3].map((i) => palanca(mando.axes[i]));
      const pasos = new Set<Paso>();
      if (y < 0) pasos.add("adelante");
      if (y > 0) pasos.add("atras");
      if (x < 0) pasos.add("izquierda");
      if (x > 0) pasos.add("derecha");
      // Con la palanca quieta no se toca nada: el teclado sigue mandando.
      if (pasos.size || movia) vivo.current.andar(pasos, antes.has("l3") || antes.has("l2") || antes.has("r2"));
      movia = pasos.size > 0;
      if (giroX || giroY) vivo.current.mirar(giroX * GIRO * dt, giroY * GIRO * dt);
    };
    cuadro = requestAnimationFrame(leer);
    return () => cancelAnimationFrame(cuadro);
  }, []);

  return conectado;
}
