// Cada acción del usuario es una función pura que devuelve operaciones:
// así se pinta, se guarda y se deshace igual, sea cual sea.
import {
  CLASICOS, CONFIG_INICIAL, ESFERAS, GUIRNALDAS, LUCES, PUNTAS, REGALOS,
  type Estado, type Operacion, type Punto, type Trazo,
} from "./estado";
import { envolver, escalaDe, puntoDeColgado } from "./geometria";

export const MEZCLA = "mezcla";

const nuevoId = () => crypto.randomUUID();
const azar = <T>(lista: readonly T[]): T => lista[Math.floor(Math.random() * lista.length)];
const entre = (min: number, max: number) => min + Math.random() * (max - min);

export function colgarPieza(estado: Estado, elegida: string, punto: Punto): Operacion[] {
  const tipo = elegida === MEZCLA ? azar(ESFERAS) : elegida;
  const [x, y] = puntoDeColgado(tipo, punto, escalaDe(estado.config));
  return [{ t: "poner", coleccion: "items", valor: { id: nuevoId(), tipo, x, y } }];
}

export const nuevoTrazo = (clase: Trazo["clase"], estilo: string, puntos: Punto[], a = 0): Operacion => ({
  t: "poner",
  coleccion: "trazos",
  valor: { id: nuevoId(), clase, estilo, puntos, a },
});

export const envolverArbol = (clase: Trazo["clase"], estilo: string): Operacion[] =>
  // Una mitad por delante y otra por detrás: da la vuelta entera.
  envolver().flatMap((puntos) => [0, 180].map((a) => nuevoTrazo(clase, estilo, puntos, a)));

export function nuevaFoto(fotoId: string, texto: string, cuantas: number): Operacion {
  // Se reparten en zigzag para que no queden una encima de otra.
  const x = 300 + ((cuantas % 3) - 1) * 85;
  const y = 260 + (Math.floor(cuantas / 3) % 4) * 85;
  return {
    t: "poner",
    coleccion: "fotos",
    valor: { id: nuevoId(), fotoId, texto, x, y, giro: Math.round(entre(-9, 9)) },
  };
}

export const empezarDeNuevo = (estado: Estado): Operacion[] => [
  ...(["items", "trazos", "fotos"] as const).flatMap((coleccion) =>
    estado[coleccion].map(({ id }): Operacion => ({ t: "quitar", coleccion, id })),
  ),
  { t: "config", cambios: { ...CONFIG_INICIAL, escena: estado.config.escena } },
];

/** Árbol vacío: lo decora entero. Si ya tiene cosas, añade unas cuantas. */
export function sorprender(estado: Estado): Operacion[] {
  const vacio = !estado.items.length && !estado.trazos.length;
  const escala = escalaDe(estado.config);
  const colgarVarias = (tipos: readonly string[], cuantas: number) =>
    Array.from({ length: cuantas }, () =>
      colgarPieza(estado, azar(tipos), [entre(150, 450), escala.base - entre(60, 420) * escala.sy]),
    ).flat();

  if (!vacio) return colgarVarias([...ESFERAS, ...CLASICOS], 5);
  return [
    ...envolverArbol("guirnalda", azar(GUIRNALDAS)).filter((_, i) => i % 4 < 2),
    ...envolverArbol("luz", azar(LUCES)).filter((_, i) => i % 4 >= 2),
    ...colgarVarias(ESFERAS, 16),
    ...colgarVarias(CLASICOS, 8),
    ...[120, 190, 410, 480].flatMap((x) => colgarPieza(estado, azar(REGALOS), [x, entre(640, 690)])),
    { t: "config", cambios: { punta: azar(PUNTAS), encendido: true } },
  ];
}
