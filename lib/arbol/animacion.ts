// Cómo alumbran las luces del árbol con el paso del tiempo. Puro: lo usan el
// motor y los selectores. Nada de destellos rápidos.

export const ANIMACIONES = ["respiran", "fijas", "fundido", "intermitentes", "ola", "destellos"] as const;
export type Animacion = (typeof ANIMACIONES)[number];

export const NOMBRES_ANIMACION: Record<Animacion, string> = {
  respiran: "Respiran", fijas: "Fijas", fundido: "Fundido", intermitentes: "Encienden y apagan",
  ola: "Ola de abajo arriba", destellos: "Destellos",
};

export const RITMOS = [0.5, 1, 1.8] as const;
export const NOMBRES_RITMO: Record<number, string> = { 0.5: "Lento", 1: "Normal", 1.8: "Rápido" };

const azar = (i: number, k: number) => {
  const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const suave = (v: number) => {
  const c = Math.max(0, Math.min(1, v));
  return c * c * (3 - 2 * c);
};

/**
 * Fuerza de la bombilla `i` (de 0, apagada, a unos 2). `altura` va de 0 en la
 * base del árbol a 1 en la copa.
 */
export function brillo(modo: Animacion, t: number, i: number, altura: number): number {
  switch (modo) {
    case "fijas":
      return 1.75;
    case "fundido":
      return 0.15 + 1.85 * suave(0.5 + 0.62 * Math.sin(t * 1.1));
    case "intermitentes":
      // Dos grupos que se turnan, con el borde suavizado.
      return 0.15 + 1.85 * suave(0.5 + 1.5 * Math.sin(t * 2 + (i % 2) * Math.PI));
    case "ola":
      return 0.25 + 1.75 * suave(0.5 + 0.8 * Math.sin(t * 2.4 - altura * 8));
    case "destellos":
      return 0.8 + 1.3 * Math.max(0, Math.sin(t * (1 + azar(i, 1)) + azar(i, 2) * 6.3)) ** 10;
    default:
      // Respiran casi a la vez, con un leve desfase entre ellas.
      return 1.25 + 0.6 * Math.sin(t * 0.9 + azar(i, 2) * 0.7) + 0.12 * Math.sin(t * (0.7 + azar(i, 1)) + azar(i, 2) * 6.3);
  }
}

/** Muestra representativa de bombillas, para saber cuánto alumbran juntas. */
export function media(modo: Animacion, t: number, grupo: 0 | 1, altura = 0.5): number {
  let suma = 0;
  for (let k = 0; k < 8; k++) suma += brillo(modo, t, k * 2 + grupo, altura);
  return suma / 8 / 1.75;
}
