// El árbol: follaje de vóxeles finos, tronco y falda (o mesa).
import { Group } from "three";
import type { Config } from "@/lib/arbol/estado";
import type { Escala } from "@/lib/arbol/geometria";
import { ESTILOS_FALDA } from "@/lib/arbol/voxel/modelos";
import { caja, ruido, type Voxel } from "@/lib/arbol/voxel/voxel";
import { geometria, malla } from "./malla";
import { mundoY, radioArbol } from "./mundo";

const HOJA = 0.05;
const MUEBLE = 0.1;
const CORTEZA = 4; // grosor de las ramas, en vóxeles
const VERDES = ["#123f2a", "#1a5636", "#236e43", "#31874f"];
const VERDES_AZULADOS = ["#1a434c", "#235a63", "#2e7075", "#418a8c"];

function follaje(config: Config, escala: Escala) {
  const paleta = config.forma === "azul" ? VERDES_AZULADOS : VERDES;
  const hojas: (Voxel & { hondo: number })[] = [];
  const interior = new Set<string>();

  for (let y = 0; y <= 128; y++) {
    const yLienzo = 650 - y * HOJA * 100;
    const maximo = (radioArbol(yLienzo, 0, escala) * 1.3) / HOJA;
    if (!maximo) continue;
    for (let x = -Math.ceil(maximo); x <= maximo; x++) {
      for (let z = -Math.ceil(maximo); z <= maximo; z++) {
        const dist = Math.hypot(x, z) + (ruido(x, y, z) - 0.5) * 2.6;
        if (dist > maximo) continue;
        const radio = radioArbol(yLienzo, Math.atan2(x, z), escala) / HOJA;
        if (dist > radio) continue;
        // El interior no se dibuja: solo cuenta para no generar caras ocultas.
        if (dist < radio - CORTEZA) {
          interior.add(`${x},${y},${z}`);
          continue;
        }
        const hondo = radio - dist;
        // Manojos de 2×2×2 del mismo tono: parecen agujas y no ruido.
        const tono = Math.floor(ruido(z >> 1, x >> 1, y >> 1) * 2) + (hondo < 1.8 ? 2 : 0);
        hojas.push({ x, y, z, c: paleta[tono], hondo });
      }
    }
  }

  if (config.forma === "nevado") {
    const ocupadas = new Set(hojas.map((v) => `${v.x},${v.y},${v.z}`));
    for (const v of hojas) {
      const alAire = !ocupadas.has(`${v.x},${v.y + 1},${v.z}`);
      if (alAire && v.hondo < 3.5 && ruido(v.x >> 1, v.z >> 1, v.y >> 1) > 0.25) v.c = "#e9f1fb";
    }
  }
  return geometria(hojas, HOJA, interior);
}

function disco(radio: number, color: (x: number, z: number, borde: boolean) => string): Voxel[] {
  const salida: Voxel[] = [];
  for (let x = -radio; x <= radio; x++)
    for (let z = -radio; z <= radio; z++) {
      const d = Math.hypot(x, z);
      if (d <= radio) salida.push({ x, y: 0, z, c: color(x, z, d > radio - 3.5) });
    }
  return salida;
}

export function arbol(config: Config, escala: Escala): Group {
  const falda = ESTILOS_FALDA[config.falda];
  const hojas = malla(follaje(config, escala));
  hojas.name = "arbol";

  const base = Math.round(mundoY(escala.base) / MUEBLE);
  const tronco = caja(-2, 0, -2, 5, base + 6, 5, "#5b3a22");
  const grupo = new Group().add(hojas);

  if (config.forma === "mesa") {
    const mesa = [
      ...caja(-13, base - 2, -8, 27, 2, 17, "#8a5a35"),
      ...[-12, 11].flatMap((x) => [-7, 6].flatMap((z) => caja(x, 0, z, 2, base - 2, 2, "#5f3c22"))),
      ...caja(-4, base, -4, 9, 4, 9, falda.tela),
      ...caja(-5, base + 3, -5, 11, 1, 11, falda.borde),
    ];
    grupo.add(malla(geometria([...tronco, ...mesa], MUEBLE)));
  } else {
    const tela = disco(Math.round(34 * escala.sx), (x, z, borde) =>
      borde && (config.falda !== "rayas" || (x + z) & 4) ? falda.borde : falda.tela,
    );
    grupo.add(malla(geometria(tronco, MUEBLE)), malla(geometria(tela, HOJA)));
  }
  return grupo;
}
