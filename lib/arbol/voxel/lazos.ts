// Lazos con volumen: dos bucles huecos, nudo y dos cabos que caen.
import { banda, curva, elipsoide } from "./formas.ts";
import type { Material, Parte, Vec3 } from "./rejilla.ts";

type Opciones = {
  centro: Vec3;
  /** Ancho total del lazo, de punta a punta de los bucles. */
  ancho: number;
  cinta: number;
  color: string;
  sombra: string;
  m?: Material;
  /** Cuánto se levantan los bucles (0 = tumbados). */
  alzado?: number;
  cabos?: number;
  grosor: number;
};

export function lazo({ centro, ancho, cinta, color, sombra, m = "tela", alzado = 0.5, cabos = 0.45, grosor }: Opciones): Parte[] {
  const [cx, cy, cz] = centro;
  const L = ancho / 2;
  const bucle = (lado: 1 | -1) => {
    // Lazada en forma de lágrima: sale del nudo, sube, se abre y vuelve.
    const puntos = curva((t): Vec3 => {
      const a = t * Math.PI * 2;
      const fuera = (1 - Math.cos(a)) / 2;
      return [
        cx + lado * L * fuera * 0.94,
        cy + Math.sin(a) * L * 0.44 + fuera * L * (0.2 + alzado * 0.55),
        cz - lado * Math.sin(a) * L * 0.16,
      ];
    }, 36);
    return banda(puntos, () => [0.12 * lado, 0, 1], cinta, grosor);
  };
  const cabo = (lado: 1 | -1) =>
    banda(
      curva((t): Vec3 => [
        cx + lado * L * 0.62 * t,
        cy + L * (0.1 * Math.sin(t * Math.PI) - cabos * t * t),
        cz + L * (0.55 * t),
      ], 14),
      () => [-lado * 0.75, 0, 0.66],
      cinta * 0.8,
      grosor,
    );
  return [
    { f: bucle(1), c: (x) => (Math.abs(x - cx) < L * 0.3 ? sombra : color), m },
    { f: bucle(-1), c: (x) => (Math.abs(x - cx) < L * 0.3 ? sombra : color), m },
    { f: cabo(1), c: color, m },
    { f: cabo(-1), c: color, m },
    { f: elipsoide([cx, cy + L * 0.05, cz], [L * 0.19, L * 0.17, Math.max(cinta * 0.62, L * 0.17)]), c: sombra, m },
  ];
}
