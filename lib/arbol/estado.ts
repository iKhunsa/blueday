// Estado del árbol y operaciones sobre él. Puro y sin dependencias: lo usan el
// navegador (para pintar al instante) y el servidor (para guardar).

import { ANIMACIONES, RITMOS, type Animacion } from "./animacion.ts";
import { CINE_INICIAL, anotarPresencia, cambiosDeCine, type Cine } from "./cine.ts";

export const ESFERAS = [
  "roja", "dorada", "azul", "verde", "plateada", "morada", "rosa", "naranja", "turquesa", "cobre",
  "nevada", "brillante", "rayada", "plata-antigua", "gota", "finial", "campana-vidrio",
  "menta", "medianoche", "perla", "escocesa", "lunares", "zigzag",
  "fresa", "arlequin", "ocaso", "escarcha-oro", "confeti", "glaciar",
] as const;
export const CLASICOS = [
  "baston", "baston-menta", "campana", "lazo", "copo", "carambano", "pina", "corazon",
  "estrella-fieltro", "arbol-fieltro", "caramelo", "pepinillo", "corona",
  "galleta", "muneco", "bota", "cascabel", "casita", "farolillo", "muerdago",
  "reno", "pinguino", "gatito", "tambor", "miton", "vela", "carta", "hongo",
] as const;
export const REGALOS = [
  "regalo-rojo", "regalo-verde", "regalo-azul", "regalo-dorado",
  "regalo-rayas", "regalo-morado", "sombrerera", "bolsa",
  "regalo-rosa", "regalo-celeste", "regalo-kraft", "regalo-noche",
  "regalo-lila", "regalo-largo", "caja-corazon",
] as const;
export const PUNTAS = [
  "estrella-oro", "estrella-norte", "estrella-rubi", "destello", "copo-punta", "lazo-punta", "angel",
  "estrella-cristal", "luna", "corazon-punta", "gorro-punta",
  "nochebuena", "estrella-polar", "corona-punta",
] as const;
export const GUIRNALDAS = [
  "oropel-oro", "oropel-plata", "oropel-rojo", "palomitas",
  "cuentas-oro", "perlas", "cinta-roja", "cadena-papel",
  "oropel-verde", "oropel-rosa", "cascabeles", "caramelos", "arandanos", "cinta-verde",
  "estrellitas", "lacitos", "bolitas", "pinas",
] as const;
export const LUCES = ["multicolor", "calida", "azulada", "secuencia", "dorada", "rosada", "hielo", "navidad", "arcoiris", "ambar", "violeta", "oceano"] as const;
export const FORMAS = ["clasico", "nevado", "azul", "alto", "mesa", "frondoso", "pisos", "blanco", "rosa", "dorado", "cipres", "redondo", "lila", "otono"] as const;
export const TAMANOS = ["grande", "mediano"] as const;
export const FALDAS = ["roja", "escocesa", "blanca", "verde", "estrellas", "rayas"] as const;

export const LIMITES = { items: 300, trazos: 60, fotos: 40, puntos: 400, texto: 80, operaciones: 500 } as const;

export type Punto = [number, number];
/** Punto sobre una rama: lado en grados, altura en el lienzo y cuánto queda bajo el contorno. */
export type Apoyo = [number, number, number];
export type Item = { id: string; tipo: string; x: number; y: number; giro?: number; a?: number; r?: string };
/** `a` es el lado del árbol, en grados alrededor del tronco (0 = frente). */
export type Trazo = { id: string; clase: "guirnalda" | "luz"; estilo: string; puntos: Punto[]; a?: number; q?: Apoyo[] };
export type Foto = { id: string; fotoId: string; texto: string; x: number; y: number; giro: number; a?: number; r?: string };

export type Config = {
  forma: (typeof FORMAS)[number];
  tamano: (typeof TAMANOS)[number];
  falda: (typeof FALDAS)[number];
  punta: (typeof PUNTAS)[number] | null;
  encendido: boolean;
  /** Luz del techo de la sala. */
  luz: boolean;
  /** Foto que entrega Papá Noel (identificador de la subida; vacío si no hay). */
  regalo: string;
  /** La lámpara de pie junto al sofá. */
  lampara: boolean;
  /** Ventanas abiertas, un bit cada una. */
  ventanas: number;
  /** Velas apagadas, un bit cada una. */
  velas: number;
  /** Cómo alumbran las luces del árbol, y a qué velocidad. */
  animacion: Animacion;
  ritmo: number;
  /** Fotos puestas en los cuadros: cuadro → foto. */
  cuadros: Record<string, string>;
  /** La foto que hay dentro de cada regalo del árbol: regalo → foto. */
  regalos: Record<string, string>;
};

export type Colecciones = { items: Item[]; trazos: Trazo[]; fotos: Foto[] };
export type Estado = Colecciones & { config: Config; cine: Cine };
export type Coleccion = keyof Colecciones;
export type Pieza = Item | Foto;
export const esFoto = (pieza: Pieza): pieza is Foto => "fotoId" in pieza;

export type Operacion =
  | { t: "poner"; coleccion: Coleccion; valor: Item | Trazo | Foto }
  | { t: "quitar"; coleccion: Coleccion; id: string }
  | { t: "config"; cambios: Partial<Config> }
  | { t: "cine"; cambios: Partial<Cine> }
  /** Abro o cierro la película; `a` lo sella el servidor. */
  | { t: "listo"; id: string; esta: boolean; a: number };

export const CONFIG_INICIAL: Config = {
  forma: "clasico",
  tamano: "grande",
  falda: "roja",
  punta: null,
  encendido: false,
  luz: true,
  regalo: "",
  lampara: true,
  ventanas: 0,
  velas: 0,
  animacion: "respiran",
  ritmo: 1,
  cuadros: {},
  regalos: {},
};

export const estadoVacio = (): Estado => ({ config: { ...CONFIG_INICIAL }, cine: CINE_INICIAL, items: [], trazos: [], fotos: [] });

export function aplicar(estado: Estado, op: Operacion): Estado {
  if (op.t === "config") return { ...estado, config: { ...estado.config, ...op.cambios } };
  // Lo guardado antes no tiene sesión de cine.
  if (op.t === "cine") return { ...estado, cine: { ...CINE_INICIAL, ...estado.cine, ...op.cambios } };

  if (op.t === "listo") return { ...estado, cine: anotarPresencia({ ...CINE_INICIAL, ...estado.cine }, op.id, op.esta, op.a) };

  const lista: { id: string }[] = estado[op.coleccion];
  if (op.t === "quitar") {
    return { ...estado, [op.coleccion]: lista.filter((e) => e.id !== op.id) };
  }
  const existe = lista.some((e) => e.id === op.valor.id);
  if (!existe && lista.length >= LIMITES[op.coleccion]) return estado;
  const nueva = existe
    ? lista.map((e) => (e.id === op.valor.id ? op.valor : e))
    : [...lista, op.valor];
  return { ...estado, [op.coleccion]: nueva };
}

export const aplicarTodas = (estado: Estado, ops: Operacion[]): Estado => ops.reduce(aplicar, estado);

/** Operaciones que deshacen `ops` aplicadas sobre `estado`. */
export function invertir(estado: Estado, ops: Operacion[]): Operacion[] {
  const inversas: Operacion[] = [];
  let actual = estado;
  for (const op of ops) {
    // La película no se "deshace": es de quien la está viendo ahora.
    if (op.t === "cine" || op.t === "listo") continue;
    if (op.t === "config") {
      const claves = Object.keys(op.cambios) as (keyof Config)[];
      const previos = Object.fromEntries(claves.map((k) => [k, actual.config[k]]));
      inversas.unshift({ t: "config", cambios: previos });
    } else {
      const id = op.t === "quitar" ? op.id : op.valor.id;
      const previo = (actual[op.coleccion] as (Item | Trazo | Foto)[]).find((e) => e.id === id);
      if (previo) inversas.unshift({ t: "poner", coleccion: op.coleccion, valor: previo });
      else if (op.t === "poner") inversas.unshift({ t: "quitar", coleccion: op.coleccion, id });
    }
    actual = aplicar(actual, op);
  }
  return inversas;
}

// ---- Validación: todo lo que llega al servidor pasa por aquí ----

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null && !Array.isArray(v);
const esId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,40}$/.test(v);
const esNumero = (v: unknown): v is number => typeof v === "number" && v >= -100 && v <= 900;
const esUno = (lista: readonly string[], v: unknown): v is string => typeof v === "string" && lista.includes(v);

const TIPOS_ITEM: readonly string[] = [...ESFERAS, ...CLASICOS, ...REGALOS];

function validarValor(coleccion: Coleccion, v: unknown): Item | Trazo | Foto | null {
  if (!esObjeto(v) || !esId(v.id)) return null;
  const { id } = v;
  const lado = esNumero(v.a) ? { a: v.a } : {};
  // Rama elegida: opcional, los datos anteriores no la tienen.
  const rama = typeof v.r === "string" && esId(v.r) ? { r: v.r } : {};
  if (coleccion === "items") {
    if (!esUno(TIPOS_ITEM, v.tipo) || !esNumero(v.x) || !esNumero(v.y)) return null;
    const giro = esNumero(v.giro) ? { giro: v.giro } : {};
    return { id, tipo: v.tipo, x: v.x, y: v.y, ...giro, ...lado, ...rama };
  }
  if (coleccion === "fotos") {
    if (!esId(v.fotoId) || typeof v.texto !== "string") return null;
    if (!esNumero(v.x) || !esNumero(v.y) || !esNumero(v.giro)) return null;
    return { id, fotoId: v.fotoId, texto: v.texto.slice(0, LIMITES.texto), x: v.x, y: v.y, giro: v.giro, ...lado, ...rama };
  }
  const { clase, estilo, puntos } = v;
  if (clase !== "guirnalda" && clase !== "luz") return null;
  if (!esUno(clase === "luz" ? LUCES : GUIRNALDAS, estilo)) return null;
  if (!Array.isArray(puntos) || puntos.length < 2 || puntos.length > LIMITES.puntos) return null;
  const validos = puntos.every((p) => Array.isArray(p) && p.length === 2 && esNumero(p[0]) && esNumero(p[1]));
  if (!validos) return null;
  const q = v.q;
  const apoyado =
    Array.isArray(q) && q.length >= 2 && q.length <= LIMITES.puntos &&
    q.every((p) => Array.isArray(p) && p.length === 3 && p.every(esNumero));
  return { id, clase, estilo, puntos: puntos as Punto[], ...lado, ...(apoyado ? { q: q as Apoyo[] } : {}) };
}

/** Un mapa pequeño de cosa → foto. */
const esFotos = (v: unknown, maximo: number) =>
  esObjeto(v) && Object.keys(v).length <= maximo && Object.entries(v).every(([k, f]) => esId(k) && esId(f));

const VALORES_CONFIG: { [K in keyof Config]: (v: unknown) => boolean } = {
  forma: (v) => esUno(FORMAS, v),
  tamano: (v) => esUno(TAMANOS, v),
  falda: (v) => esUno(FALDAS, v),
  punta: (v) => v === null || esUno(PUNTAS, v),
  encendido: (v) => typeof v === "boolean",
  luz: (v) => typeof v === "boolean",
  regalo: (v) => v === "" || esId(v),
  lampara: (v) => typeof v === "boolean",
  ventanas: (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 7,
  velas: (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 31,
  animacion: (v) => esUno(ANIMACIONES, v),
  ritmo: (v) => (RITMOS as readonly unknown[]).includes(v),
  cuadros: (v) => esFotos(v, 16),
  regalos: (v) => esFotos(v, LIMITES.fotos),
};

export function validarOperacion(op: unknown): Operacion | null {
  if (!esObjeto(op)) return null;
  if (op.t === "cine") return cambiosDeCine(op.cambios) ? { t: "cine", cambios: op.cambios } : null;
  if (op.t === "listo") return esId(op.id) && typeof op.esta === "boolean" ? { t: "listo", id: op.id, esta: op.esta, a: 0 } : null;
  if (op.t === "config") {
    if (!esObjeto(op.cambios)) return null;
    const entradas = Object.entries(op.cambios);
    const validas = entradas.every(
      ([k, v]) => Object.hasOwn(VALORES_CONFIG, k) && VALORES_CONFIG[k as keyof Config](v),
    );
    return validas ? { t: "config", cambios: Object.fromEntries(entradas) } : null;
  }
  if (!esUno(["items", "trazos", "fotos"], op.coleccion)) return null;
  const coleccion = op.coleccion as Coleccion;
  if (op.t === "quitar") return esId(op.id) ? { t: "quitar", coleccion, id: op.id } : null;
  if (op.t !== "poner") return null;
  const valor = validarValor(coleccion, op.valor);
  return valor ? { t: "poner", coleccion, valor } : null;
}
