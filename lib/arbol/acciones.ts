// Cada acción del usuario es una función pura que devuelve operaciones:
// así se pinta, se guarda y se deshace igual, sea cual sea.
import {
  CLASICOS, CONFIG_INICIAL, ESFERAS, GUIRNALDAS, LUCES, PUNTAS, REGALOS,
  type Apoyo, type Estado, type Item, type Operacion, type Pieza, type Punto, type Trazo,
} from "./estado.ts";
import { anclajesDe, type Anclaje } from "./anclajes.ts";
import { colocar, colocarTodas, cuelga, fichaDe } from "./colocacion.ts";
import { escalaDe, medioAncho, puntoDeColgado } from "./geometria.ts";
import { alLienzo } from "./superficie.ts";
import { follaje } from "./voxel/follaje.ts";

export const MEZCLA = "mezcla";

type Azar = () => number;
const nuevoId = () => crypto.randomUUID();
const elegir = <T>(lista: readonly T[], azar: Azar): T => lista[Math.floor(azar() * lista.length)];
const entre = (min: number, max: number, azar: Azar) => min + azar() * (max - min);
const gradosDe = (rad: number) => (Math.round((rad * 180) / Math.PI) + 360) % 360;

const poner = (valor: Item): Operacion => ({ t: "poner", coleccion: "items", valor });

/** Guarda la rama en la que queda, esquivando lo que ya hay. */
export function enSuRama<P extends Pieza>(estado: Estado, pieza: P): P {
  if (!cuelga(pieza)) return pieza;
  const resto = [...estado.items, ...estado.fotos].filter((p) => p.id !== pieza.id);
  const ocupadas = [...colocarTodas(resto, estado.config).values()].map((c) => c.volumen);
  const { anclaje } = colocar({ ...pieza, r: undefined }, estado.config, ocupadas);
  return { ...pieza, r: anclaje.id };
}

/** `lado` es la cara del árbol que se está mirando, en grados. */
export function colgarPieza(estado: Estado, elegida: string, punto: Punto, lado = 0, azar: Azar = Math.random): Operacion[] {
  const tipo = elegida === MEZCLA ? elegir(ESFERAS, azar) : elegida;
  const [x, y] = puntoDeColgado(tipo, punto, escalaDe(estado.config));
  return [poner(enSuRama(estado, { id: nuevoId(), tipo, x, y, a: lado }))];
}

export const nuevoTrazo = (clase: Trazo["clase"], estilo: string, puntos: Punto[], a = 0, q?: Apoyo[]): Operacion => ({
  t: "poner",
  coleccion: "trazos",
  valor: { id: nuevoId(), clase, estilo, puntos, a, ...(q ? { q } : {}) },
});

export type ModoEnvolver = "espiral" | "anillos";
const PASOS = 26;
const ARRIBA = 175;
const ABAJO = 545;

/** Media vuelta de lado a lado del árbol, bajando de `y0` a `y1` (lienzo). */
const mediaVuelta = (y0: number, y1: number): Punto[] =>
  Array.from({ length: PASOS + 1 }, (_, i) => {
    const t = i / PASOS;
    const y = y0 + (y1 - y0) * t;
    // Reparte los puntos por ángulo, no por anchura.
    const x = 300 + Math.sin((t - 0.5) * Math.PI) * medioAncho(y);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  });

/**
 * "Envolver por mí". En espiral, cada media vuelta empieza donde acaba la
 * anterior (delante, detrás, delante…); en anillos, cada altura se cierra.
 */
export function envolverArbol(
  clase: Trazo["clase"], estilo: string, modo: ModoEnvolver = "espiral", vueltas = 4,
): Operacion[] {
  const paso = (ABAJO - ARRIBA) / vueltas;
  return Array.from({ length: vueltas * 2 }, (_, i) => {
    const [y0, y1] = modo === "espiral"
      ? [ARRIBA + (i * paso) / 2, ARRIBA + ((i + 1) * paso) / 2]
      : [ARRIBA + paso * (Math.floor(i / 2) + 0.5), ARRIBA + paso * (Math.floor(i / 2) + 0.5)];
    return nuevoTrazo(clase, estilo, mediaVuelta(y0, y1), (i % 2) * 180);
  });
}

export function nuevaFoto(fotoId: string, texto: string, cuantas: number, lado = 0): Operacion {
  // Se reparten en zigzag para que no queden una encima de otra.
  const x = 300 + ((cuantas % 3) - 1) * 70;
  const y = 270 + (Math.floor(cuantas / 3) % 4) * 80;
  return {
    t: "poner",
    coleccion: "fotos",
    valor: { id: nuevoId(), fotoId, texto, x, y, a: lado, giro: Math.round(entre(-7, 7, Math.random)) },
  };
}

export const empezarDeNuevo = (estado: Estado): Operacion[] => [
  ...(["items", "trazos", "fotos"] as const).flatMap((coleccion) =>
    estado[coleccion].map(({ id }): Operacion => ({ t: "quitar", coleccion, id })),
  ),
  // La foto del regalo no es decoración: se queda.
  { t: "config", cambios: { ...CONFIG_INICIAL, regalo: estado.config.regalo } },
];

/** Ramas repartidas, exteriores y con aire debajo. */
function ramasSeparadas(anclajes: Anclaje[], cuantas: number, separacion: number, azar: Azar): Anclaje[] {
  const libres = anclajes.filter((r) => r.fondo < 0.08 && r.libre >= 0.2);
  const elegidas: Anclaje[] = [];
  while (libres.length && elegidas.length < cuantas) {
    const [rama] = libres.splice(Math.floor(azar() * libres.length), 1);
    const lejos = elegidas.every((o) => Math.hypot(...rama.pos.map((v, i) => v - o.pos[i])) >= separacion);
    if (lejos) elegidas.push(rama);
  }
  return elegidas;
}

/** Árbol vacío: lo decora entero, por los 360°. Si ya tiene cosas, añade unas cuantas. */
export function sorprender(estado: Estado, azar: Azar = Math.random): Operacion[] {
  const vacio = !estado.items.length && !estado.trazos.length;
  const { cima } = follaje(estado.config);
  const utiles = anclajesDe(estado.config).lista.filter((r) => r.pos[1] < cima - 0.45);
  const colgarEn = (ramas: Anclaje[], tipos: readonly string[]) =>
    ramas.map((rama, i) => {
      // Alternar el catálogo barajado equilibra los colores.
      const tipo = tipos[(i * 5 + Math.floor(azar() * 2)) % tipos.length];
      const id = nuevoId();
      // (x, y) describen dónde queda el cuerpo: bajo la rama, de frente a su cara.
      const alto = fichaDe({ id, tipo, x: 300, y: 350 }).alto;
      const y = alLienzo([0, rama.pos[1] - alto / 2, 1], estado.config)[1];
      return poner({ id, tipo, x: 300, y: Math.round(y), a: gradosDe(rama.angulo), r: rama.id });
    });

  if (!vacio) return colgarEn(ramasSeparadas(utiles, 6, 0.4, azar), ESFERAS);
  const ramas = ramasSeparadas(utiles, 46, 0.4, azar);
  return [
    ...envolverArbol("luz", elegir(LUCES, azar), "espiral", 5),
    ...envolverArbol("guirnalda", elegir(GUIRNALDAS, azar), "espiral", 3),
    ...colgarEn(ramas.slice(0, 32), ESFERAS),
    ...colgarEn(ramas.slice(32), CLASICOS),
    ...[0, 55, 140, 215, 300].flatMap((lado, i) =>
      colgarPieza(estado, elegir(REGALOS, azar), [i % 2 ? 190 : 410, entre(650, 690, azar)], lado, azar),
    ),
    { t: "config", cambios: { punta: elegir(PUNTAS, azar), encendido: true } },
  ];
}

/** El regalo que trae una visita: un hueco libre alrededor del árbol. */
export function regaloDeVisita(estado: Estado): Operacion[] {
  const cuantos = estado.items.filter((i) => (REGALOS as readonly string[]).includes(i.tipo)).length;
  // Con diez ya no cabe ninguno más sin amontonarse.
  if (cuantos >= 10) return [];
  const valor: Item = {
    id: nuevoId(),
    tipo: REGALOS[cuantos % REGALOS.length],
    x: cuantos % 2 ? 410 : 190,
    y: 655 + (cuantos % 3) * 8,
    a: (cuantos * 67 + 20) % 360,
  };
  return [{ t: "poner", coleccion: "items", valor }];
}
