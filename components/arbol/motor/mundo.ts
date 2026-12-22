// Paso entre el lienzo lógico de 600×720 (en el que se guarda todo) y el mundo 3D.
import { aArbol, medioAncho, type Escala } from "@/lib/arbol/geometria";
import type { Punto } from "@/lib/arbol/estado";

/** Cámara fija del editor. */
export const CAMARA = [0, 4.3, 14.2] as const;
const SUELO_Y = 650;
const SUELO_Z = 2.2;

export const mundoX = (x: number) => (x - 300) / 100;
export const mundoY = (y: number) => (SUELO_Y - y) / 100;
export const lienzoDeFrente = (x: number, y: number): Punto => [300 + x * 100, SUELO_Y - y * 100];

/** En el suelo, bajar en el lienzo es acercarse a la cámara. */
export const zDeSuelo = (y: number) => SUELO_Z + (y - SUELO_Y) / 100;
export const lienzoDeSuelo = (x: number, z: number): Punto => [300 + x * 100, SUELO_Y + (z - SUELO_Z) * 100];

/** Radio del follaje a la altura `y` del lienzo, con pisos y ramas irregulares. */
export function radioArbol(y: number, angulo: number, escala: Escala): number {
  const [, canonica] = aArbol([300, y], escala);
  const altura = (canonica - 96) / 494; // 0 en la punta, 1 en la base
  if (altura < 0 || altura > 1) return 0;
  const piso = (altura * 5) % 1;
  const vuelo = altura >= 0.999 ? 1.1 : 0.74 + 0.36 * piso;
  const ramas = 1 + 0.1 * Math.sin(angulo * 9 + Math.floor(altura * 5) * 2.3) + 0.06 * Math.sin(angulo * 17 + altura * 31);
  return (medioAncho(canonica) / 100) * escala.sx * vuelo * ramas;
}

/** Profundidad de la superficie en un punto del lienzo, vista desde el lado `lado` (radianes). */
function zDeArbol(x: number, y: number, lado: number, escala: Escala): number {
  const dx = mundoX(x);
  let radio = radioArbol(y, lado, escala);
  radio = radioArbol(y, lado + Math.asin(Math.max(-1, Math.min(1, dx / (radio || 1)))), escala);
  return Math.sqrt(Math.max(radio * radio - dx * dx, radio * radio * 0.12));
}

const MUESTRAS = [-1, -0.5, 0, 0.5, 1];

/**
 * Posición de algo colgado, por delante de todo el follaje que hay bajo su
 * silueta. Se adelanta hacia la cámara, así en pantalla queda donde se tocó.
 */
export function sobreArbol(
  [x, y]: Punto, mitadAncho: number, mitadAlto: number, fondo: number, lado: number, escala: Escala,
): [number, number, number] {
  const superficie = zDeArbol(x, y, lado, escala);
  let maxima = superficie;
  for (const dx of MUESTRAS)
    for (const dy of MUESTRAS)
      maxima = Math.max(maxima, zDeArbol(x + dx * mitadAncho * 100, y + dy * mitadAlto * 100, lado, escala));

  const origen = [mundoX(x), mundoY(y), superficie];
  const avance = (maxima + fondo + 0.09 - superficie) / (CAMARA[2] - superficie);
  return origen.map((v, i) => v + (CAMARA[i] - v) * avance) as [number, number, number];
}
