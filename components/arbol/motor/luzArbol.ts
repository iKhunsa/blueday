// La luz de las bombillas sobre lo que tienen cerca, sin una luz por bombilla:
// se hornea en una textura 3D alrededor del árbol y el material voxel la suma a
// cada píxel según dónde cae. Ramas, adornos, tronco y falda la reciben.
import { Color, Data3DTexture, LinearFilter, RGBAFormat, Vector2 } from "three";
import type { Foco } from "./brillos";

const MIN = [-2.6, 0, -2.6], TAMANO = [5.2, 7.8, 5.2];
const CELDAS = [80, 120, 80];
/** Hasta dónde alcanza una bombilla, en unidades (≈ 24 cm). */
const ALCANCE = 0.44;

const datos = new Uint8Array(CELDAS[0] * CELDAS[1] * CELDAS[2] * 4);
const volumen = new Data3DTexture(datos, CELDAS[0], CELDAS[1], CELDAS[2]);
volumen.format = RGBAFormat;
volumen.minFilter = volumen.magFilter = LinearFilter;

export const LUZ_ARBOL = {
  luzVol: { value: volumen },
  /** Giro del árbol, para leer la textura en su espacio. */
  luzGiro: { value: 0 },
  luzFuerza: { value: 0 },
  /** Fuerza de cada uno de los dos turnos de bombillas. */
  luzTurnos: { value: new Vector2(1, 1) },
  /** 1 si la luz sube por el árbol como una ola, y su fase. */
  luzOla: { value: 0 },
  luzFase: { value: 0 },
  luzMin: { value: MIN },
  luzTam: { value: TAMANO },
};

let firma = "";
/** 2400 K, en lineal. */
const CALIDO = new Color("#ffb060");

export function hornearLuz(focos: Foco[]) {
  const nueva = `${focos.length}:${focos.reduce((s, f) => s + f.pos.x * 3 + f.pos.y * 7 + f.pos.z * 11 + f.color.r + f.color.b * 2, 0).toFixed(3)}`;
  if (nueva === firma) return;
  firma = nueva;
  const suma = new Float32Array(datos.length);
  const paso = TAMANO.map((t, i) => t / CELDAS[i]);
  const rebote = new Color();
  // Cuánta de la luz de cada celda es del primer turno.
  const primero = new Float32Array(datos.length / 4);
  for (const { pos, color: bombilla, i: turno } of focos) {
    const color = rebote.copy(bombilla).lerp(CALIDO, 0.45);
    const p = [pos.x, pos.y, pos.z];
    const desde = p.map((v, i) => Math.max(0, Math.floor((v - ALCANCE - MIN[i]) / paso[i])));
    const hasta = p.map((v, i) => Math.min(CELDAS[i] - 1, Math.ceil((v + ALCANCE - MIN[i]) / paso[i])));
    for (let z = desde[2]; z <= hasta[2]; z++)
      for (let y = desde[1]; y <= hasta[1]; y++)
        for (let x = desde[0]; x <= hasta[0]; x++) {
          const d = Math.hypot(MIN[0] + (x + 0.5) * paso[0] - p[0], MIN[1] + (y + 0.5) * paso[1] - p[1], MIN[2] + (z + 0.5) * paso[2] - p[2]);
          if (d >= ALCANCE) continue;
          const k = (1 - d / ALCANCE) ** 2;
          const i = (x + CELDAS[0] * (y + CELDAS[1] * z)) * 4;
          suma[i] += color.r * k;
          suma[i + 1] += color.g * k;
          suma[i + 2] += color.b * k;
          if (turno % 2 === 0) primero[i / 4] += (color.r + color.g + color.b) * k;
        }
  }
  // Curva suave: donde se juntan varias, satura sin quemarse.
  for (let i = 0; i < datos.length; i += 4) {
    for (let c = 0; c < 3; c++) datos[i + c] = 255 * (1 - Math.exp(-suma[i + c] * 1.1));
    const total = suma[i] + suma[i + 1] + suma[i + 2];
    datos[i + 3] = total ? (255 * primero[i / 4]) / total : 128;
  }
  volumen.needsUpdate = true;
}
