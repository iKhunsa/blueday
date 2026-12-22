// Geometría del árbol. Las posiciones se guardan sobre el árbol "clásico grande"
// y se escalan desde la base, así los adornos siguen al árbol al cambiar de forma.
import { REGALOS, esFoto, type Config, type Pieza, type Punto } from "./estado.ts";

export const ANCHO = 600;
export const ALTO = 720;
export const PUNTA: Punto = [300, 92];
export const ALTURA_MESA = 80;

const CENTRO = 300;
const BASE = 610;
const PUNTA_Y = 96;
const MEDIO_ANCHO = 205;
const SUELO_MINIMO = 560;

const ESCALAS: Record<Config["forma"], [number, number]> = {
  clasico: [1, 1],
  nevado: [1, 1],
  azul: [1.08, 0.96],
  alto: [0.74, 1.08],
  mesa: [0.66, 0.66],
  frondoso: [1.12, 0.96],
  pisos: [1, 1],
  blanco: [1, 1],
  rosa: [0.9, 1.02],
  dorado: [0.95, 1.02],
  cipres: [0.6, 1.06],
  redondo: [0.98, 0.94],
  lila: [0.95, 1],
  otono: [1, 0.98],
};
const ESCALA_TAMANO: Record<Config["tamano"], number> = { grande: 1, mediano: 0.84 };

export function escalaDe({ forma, tamano }: Pick<Config, "forma" | "tamano">) {
  const [x, y] = ESCALAS[forma];
  const k = ESCALA_TAMANO[tamano];
  return { sx: x * k, sy: y * k, base: forma === "mesa" ? BASE - ALTURA_MESA : BASE };
}

export type Escala = ReturnType<typeof escalaDe>;

/** Los regalos se apoyan en el suelo: no siguen la forma del árbol. */
const SIN_ESCALA: Escala = { sx: 1, sy: 1, base: BASE };
export const enSuelo = (tipo: string) => (REGALOS as readonly string[]).includes(tipo);
export const marcoDe = (pieza: Pieza, escala: Escala): Escala =>
  !esFoto(pieza) && enSuelo(pieza.tipo) ? SIN_ESCALA : escala;

export const aPantalla = ([x, y]: Punto, e: Escala): Punto => [
  CENTRO + (x - CENTRO) * e.sx,
  e.base + (y - BASE) * e.sy,
];

export const aArbol = ([x, y]: Punto, e: Escala): Punto => [
  CENTRO + (x - CENTRO) / e.sx,
  BASE + (y - e.base) / e.sy,
];

const redondear = (n: number) => Math.round(n * 10) / 10;
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const medioAncho = (y: number) => (MEDIO_ANCHO * (y - PUNTA_Y)) / (BASE - 20 - PUNTA_Y);

export const dentroDelLienzo = ([x, y]: Punto): Punto => [
  redondear(limitar(x, 0, ANCHO)),
  redondear(limitar(y, 0, ALTO)),
];

/** Recorta un punto a la silueta del árbol. */
export function dentroDelArbol([x, y]: Punto): Punto {
  const alto = limitar(y, PUNTA_Y + 14, BASE - 25);
  const limite = Math.max(8, medioAncho(alto));
  return [redondear(limitar(x, CENTRO - limite, CENTRO + limite)), redondear(alto)];
}

/** Dónde queda una pieza nueva al tocar la pantalla en `punto`. */
export function puntoDeColgado(tipo: string, punto: Punto, escala: Escala): Punto {
  if (enSuelo(tipo)) return dentroDelLienzo([punto[0], Math.max(punto[1], SUELO_MINIMO)]);
  return dentroDelArbol(aArbol(punto, escala));
}

/** Un tramo dibujado cuelga con el centro caído: más si es horizontal. */
export function colgar(puntos: Punto[]): Punto[] {
  const [ax, ay] = puntos[0];
  const [bx, by] = puntos[puntos.length - 1];
  const cuerda = Math.hypot(bx - ax, by - ay);
  if (!cuerda) return puntos;
  const caida = (Math.min(28, cuerda * 0.12) * Math.abs(bx - ax)) / cuerda;
  return puntos.map(([x, y], i) => dentroDelArbol([x, y + caida * Math.sin((Math.PI * i) / (puntos.length - 1))]));
}

const PASOS = 24;

/** Vueltas completas para "Envolver por mí". */
export function envolver(): Punto[][] {
  return [200, 285, 370, 455, 530].map((y0) => {
    const limite = medioAncho(y0 + 20);
    return Array.from({ length: PASOS + 1 }, (_, i) => {
      const t = i / PASOS;
      return dentroDelArbol([CENTRO - limite + 2 * limite * t, y0 + 26 * t + 20 * Math.sin(Math.PI * t)]);
    });
  });
}

/** Puntos repartidos cada `paso` a lo largo de una línea (para los focos). */
export function repartir(puntos: Punto[], paso: number): Punto[] {
  const salida: Punto[] = [puntos[0]];
  let resto = paso;
  for (let i = 1; i < puntos.length; i++) {
    let [x, y] = puntos[i - 1];
    const [bx, by] = puntos[i];
    let tramo = Math.hypot(bx - x, by - y);
    while (tramo >= resto) {
      const t = resto / tramo;
      x += (bx - x) * t;
      y += (by - y) * t;
      salida.push([x, y]);
      tramo -= resto;
      resto = paso;
    }
    resto -= tramo;
  }
  return salida;
}
