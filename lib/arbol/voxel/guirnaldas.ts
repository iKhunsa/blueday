// Guirnaldas como sartas de "eslabones" de vóxeles que se repiten a lo largo del trazo.
import { caja, esfera, fundir, ruido, type Voxel } from "./voxel";

export type Guirnalda = {
  nombre: string;
  /** Variantes que se alternan en orden. */
  eslabones: Voxel[][];
  /** Tamaño del vóxel en el mundo y distancia entre eslabones en el lienzo. */
  lado: number;
  paso: number;
  /** Cómo gira cada eslabón alrededor del hilo, en radianes. */
  vuelta: (i: number) => number;
  metalica?: boolean;
  hilo?: string;
};

const DIRECCIONES = [-1, 0, 1]
  .flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z] as const)))
  .filter(([x, y, z]) => x || y || z);

/** Mechón de oropel: hebras que salen del centro en tres tonos. */
function mechon(colores: string[], semilla: number): Voxel[] {
  const hebras = DIRECCIONES.flatMap(([dx, dy, dz], i) => {
    const largo = 2 + Math.floor(ruido(i, semilla, 1) * 4);
    const c = colores[Math.floor(ruido(i, semilla, 2) * colores.length)];
    return Array.from({ length: largo }, (_, k) => ({ x: dx * k, y: dy * k, z: dz * k, c }));
  });
  return fundir(esfera(1.6, () => colores[0]), hebras);
}

const oropel = (nombre: string, colores: string[]): Guirnalda => ({
  nombre,
  eslabones: [1, 2, 3, 4, 5].map((s) => mechon(colores, s)),
  lado: 0.02,
  paso: 4,
  vuelta: (i) => i * 2.4,
  metalica: true,
});

/** Bolita con su punto de luz arriba a la izquierda. */
const cuenta = (radio: number, color: string, brillo: string) =>
  esfera(radio, (x, y, z) =>
    Math.hypot(x + radio / 2.4, y - radio / 2.4, z - radio / 1.4) <= radio / 2.4 ? brillo : color,
  );

/** Grumo irregular, como una palomita. */
const palomita = (semilla: number) =>
  esfera(3.4, (x, y, z) => (ruido(x + semilla, y, z) > 0.75 ? "#f2d99a" : "#fff6e0")).filter(
    (v) => Math.hypot(v.x, v.y, v.z) < 2.2 || ruido(v.x, v.y + semilla, v.z) > 0.45,
  );

/** Argolla de papel: un marco ovalado. */
function argolla(color: string, sombra: string): Voxel[] {
  const salida: Voxel[] = [];
  for (let x = -6; x <= 6; x++)
    for (let y = -4; y <= 4; y++) {
      const d = (x / 6.4) ** 2 + (y / 4.4) ** 2;
      if (d <= 1 && d >= 0.42) salida.push(...caja(x, y, -1, 1, 1, 2, y < 0 ? sombra : color));
    }
  return salida;
}

/** Tramo de cinta plana con ribete dorado. */
const cinta = fundir(
  caja(-3, -4, 0, 7, 9, 1, "#c8243c"),
  caja(-3, 0, 0, 7, 1, 1, "#e8485c"),
  caja(-3, 4, 0, 7, 1, 2, "#ffd36b"),
  caja(-3, -4, 0, 7, 1, 2, "#ffd36b"),
);

export const GUIRNALDA_MODELOS: Record<string, Guirnalda> = {
  "oropel-oro": oropel("Oropel dorado", ["#eab04a", "#ffdd8a", "#c4851f"]),
  "oropel-plata": oropel("Oropel plateado", ["#b9c4d4", "#f3f7ff", "#8794ab"]),
  "oropel-rojo": oropel("Oropel rojo", ["#c8243c", "#ff6f7f", "#8f1428"]),
  palomitas: {
    nombre: "Palomitas y arándanos",
    eslabones: [palomita(1), palomita(7), cuenta(2.6, "#a3173c", "#ff7a93"), palomita(13)],
    lado: 0.022,
    paso: 11,
    vuelta: (i) => i * 1.9,
    hilo: "#8a5a35",
  },
  "cuentas-oro": {
    nombre: "Cuentas doradas",
    eslabones: [cuenta(3.6, "#dc9d2e", "#fff0b8"), cuenta(1.8, "#b3781a", "#ffdd8a")],
    lado: 0.022,
    paso: 10,
    vuelta: () => 0,
    metalica: true,
    hilo: "#8a6318",
  },
  perlas: {
    nombre: "Perlas",
    eslabones: [cuenta(3.6, "#f1e9df", "#ffffff"), cuenta(2.4, "#e6dbea", "#ffffff")],
    lado: 0.022,
    paso: 10,
    vuelta: () => 0,
    metalica: true,
    hilo: "#b9ab98",
  },
  "cinta-roja": {
    nombre: "Cinta roja",
    eslabones: [cinta],
    lado: 0.022,
    paso: 5,
    vuelta: (i) => Math.sin(i * 0.42) * 1.15,
  },
  "cadena-papel": {
    nombre: "Cadena de papel",
    eslabones: [argolla("#c8243c", "#9d1a2e"), argolla("#2f8f5b", "#226b43")],
    lado: 0.02,
    paso: 11,
    vuelta: (i) => (i % 2 ? Math.PI / 2.3 : 0),
  },
};

/** Tres eslabones en fila, para el icono de la caja. */
export const muestraDe = (estilo: string): Voxel[] => {
  const { eslabones } = GUIRNALDA_MODELOS[estilo];
  return [0, 1, 2].flatMap((i) => eslabones[i % eslabones.length].map((v) => ({ ...v, x: v.x + i * 9 })));
};
