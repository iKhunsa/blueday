// Catálogo: nombre de cada pieza, cómo se construye y qué talla toca a cada adorno.
import type { Config } from "../estado.ts";
import { CLASICOS_MODELOS } from "./clasicos.ts";
import { ESPECIALES, esEsfera, esferaDe, type Talla } from "./esferas.ts";
import type { Modelo } from "./modelo.ts";
import { PUNTAS_MODELOS } from "./puntas.ts";
import { REGALOS_MODELOS } from "./regalos.ts";

export const NOMBRES_PIEZA: Record<string, string> = {
  roja: "Roja", dorada: "Dorada", azul: "Azul", verde: "Verde", plateada: "Plateada", morada: "Morada",
  rosa: "Rosa", naranja: "Naranja", turquesa: "Turquesa", cobre: "Cobre", nevada: "Nevada", brillante: "Brillante",
  rayada: "Rayada", "plata-antigua": "Plata antigua", gota: "Gota", finial: "Finial", "campana-vidrio": "Campana de vidrio",
  menta: "Menta", medianoche: "Medianoche", perla: "Perla", escocesa: "Escocesa", lunares: "Lunares", zigzag: "Zigzag",
  galleta: "Galleta", muneco: "Muñeco de nieve", bota: "Bota", cascabel: "Cascabel", casita: "Casita", farolillo: "Farolillo", muerdago: "Muérdago",
  "regalo-rosa": "Rosa", "regalo-celeste": "Celeste", "regalo-kraft": "Kraft", "regalo-noche": "Noche",
  "estrella-cristal": "Cristal", luna: "Luna", "corazon-punta": "Corazón", "gorro-punta": "Gorro",
  fresa: "Fresa", arlequin: "Arlequín", ocaso: "Ocaso", "escarcha-oro": "Escarcha oro", confeti: "Confeti", glaciar: "Glaciar",
  reno: "Reno", pinguino: "Pingüino", gatito: "Gatito", tambor: "Tambor", miton: "Manopla", vela: "Vela", carta: "Carta", hongo: "Hongo",
  "regalo-lila": "Lila", "regalo-largo": "Alargado", "caja-corazon": "Corazón",
  nochebuena: "Nochebuena", "estrella-polar": "Estrella polar", "corona-punta": "Corona",
  baston: "Bastón", "baston-menta": "Bastón menta", campana: "Campana", lazo: "Lazo", copo: "Copo",
  carambano: "Carámbano", pina: "Piña", corazon: "Corazón", "estrella-fieltro": "Estrella de fieltro",
  "arbol-fieltro": "Arbolito", caramelo: "Caramelo", pepinillo: "Pepinillo", corona: "Corona",
  "regalo-rojo": "Rojo", "regalo-verde": "Verde", "regalo-azul": "Azul", "regalo-dorado": "Dorado",
  "regalo-rayas": "Rayas", "regalo-morado": "Morado", sombrerera: "Sombrerera", bolsa: "Bolsa",
  "estrella-oro": "Estrella dorada", "estrella-norte": "Estrella del norte", "estrella-rubi": "Estrella rubí",
  destello: "Destello", "copo-punta": "Copo", "lazo-punta": "Lazo", angel: "Ángel",
};

const cache = new Map<string, Modelo>();

/** El modelo se construye la primera vez que se pide y se reutiliza. */
export function modeloDe(tipo: string, talla: Talla = "m"): Modelo {
  const clave = esEsfera(tipo) ? `${tipo}:${talla}` : tipo;
  let guardado = cache.get(clave);
  if (!guardado) {
    const construir = ESPECIALES[tipo] ?? CLASICOS_MODELOS[tipo] ?? REGALOS_MODELOS[tipo] ?? PUNTAS_MODELOS[tipo];
    cache.set(clave, (guardado = esEsfera(tipo) ? esferaDe(tipo, talla) : construir()));
  }
  return guardado;
}

/**
 * Talla de una esfera: medianas sobre todo, sin guardar nada nuevo. Sale de su
 * identificador (estable) y de la altura: hacia la copa son más pequeñas.
 */
export function tallaDe(id: string, y: number): Talla {
  let suma = 0;
  for (const letra of id) suma = (suma * 31 + letra.charCodeAt(0)) % 997;
  const azar = suma / 997;
  if (y < 260) return azar < 0.55 ? "p" : "m";
  if (y > 430) return azar < 0.3 ? "g" : azar < 0.9 ? "m" : "p";
  return azar < 0.15 ? "p" : azar < 0.85 ? "m" : "g";
}

export const ESTILOS_LUZ: Record<string, { nombre: string; colores: string[] }> = {
  dorada: { nombre: "Cozy Christmas", colores: ["#ffab48", "#ffc677", "#ff9836", "#ffd79a"] },
  multicolor: { nombre: "Multicolor", colores: ["#d9443a", "#e8a23c", "#35a66e", "#4274c9"] },
  calida: { nombre: "Blanco cálido", colores: ["#ffb65c"] },
  azulada: { nombre: "Blanco azulado", colores: ["#dbeaff", "#8ab4f4"] },
  secuencia: { nombre: "En secuencia", colores: ["#ff5348", "#4fce85", "#ffe2a6"] },
  rosada: { nombre: "Rosada", colores: ["#ff8fb1", "#ffc2d4", "#ffe0c2"] },
  hielo: { nombre: "Hielo", colores: ["#9fe8ff", "#e6fbff", "#b9c8ff"] },
  navidad: { nombre: "Rojo y verde", colores: ["#ff4438", "#3ecf6e"] },
  arcoiris: { nombre: "Arcoíris", colores: ["#ff4d4d", "#ff9f40", "#ffd93d", "#4cd97b", "#4aa8ff", "#9b6bff"] },
  ambar: { nombre: "Ámbar", colores: ["#ff8a1e", "#ffb03a"] },
  violeta: { nombre: "Violeta", colores: ["#b77bff", "#e2c4ff", "#8f6bff"] },
  oceano: { nombre: "Océano", colores: ["#2fd1c5", "#3f9bff", "#8af0ff"] },
};

export const NOMBRES_FORMA: Record<Config["forma"], string> = {
  clasico: "Pino clásico", nevado: "Nevado", azul: "Abeto azul", alto: "Alto y delgado", mesa: "De mesa",
  frondoso: "Frondoso", pisos: "Por pisos", blanco: "Blanco", rosa: "Rosa", dorado: "Dorado",
  cipres: "Ciprés", redondo: "Redondo", lila: "Lila", otono: "Otoño",
};
export const NOMBRES_TAMANO: Record<Config["tamano"], string> = { grande: "Grande", mediano: "Mediano" };
export const ESTILOS_FALDA: Record<Config["falda"], { nombre: string; tela: string; pliegue: string; borde: string }> = {
  roja: { nombre: "Roja y peluche", tela: "#8a171d", pliegue: "#6d1217", borde: "#eee8dd" },
  escocesa: { nombre: "Escocesa", tela: "#7d2029", pliegue: "#285a43", borde: "#285a43" },
  blanca: { nombre: "Blanca nieve", tela: "#e6ecf4", pliegue: "#c9d6e8", borde: "#f6f8fb" },
  verde: { nombre: "Terciopelo verde", tela: "#1f4a37", pliegue: "#163629", borde: "#c6a15b" },
  estrellas: { nombre: "Estrellas", tela: "#1b2a4a", pliegue: "#142039", borde: "#c6a15b" },
  rayas: { nombre: "Caramelo", tela: "#e4d5b8", pliegue: "#b12c35", borde: "#b11112" },
};
