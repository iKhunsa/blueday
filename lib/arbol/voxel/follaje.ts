// Abeto procedural: guía central, pisos irregulares de ramas con ramillas y
// penachos de agujas. Determinista: la misma configuración da el mismo árbol.
import type { Config } from "../estado.ts";
import { ALTURA_MESA, aPantalla, escalaDe } from "../geometria.ts";
import { clave, ruido, type Rejilla, type Vec3 } from "./rejilla.ts";

export const LADO_HOJA = 0.042;

/** Diámetros máximos por forma (u): el clásico queda en 4,3. */
const RADIO_MAXIMO: Record<Config["forma"], number> = {
  clasico: 1.93, nevado: 1.93, azul: 1.86, alto: 1.55, mesa: 1.35, frondoso: 2.1, pisos: 2, blanco: 1.9, rosa: 1.75, dorado: 1.82, cipres: 1.15, redondo: 1.8, lila: 1.85, otono: 1.9,
};
const ESCALA_TAMANO: Record<Config["tamano"], number> = { grande: 1, mediano: 0.86 };

const VERDES = ["#0f241c", "#173a29", "#244e35", "#35653f", "#4f7a4c"];
const AZULADOS = ["#16303a", "#21474f", "#315f66", "#47797c", "#6f9a98"];
/** Colores de aguja, de lo hondo a lo expuesto; los que no están usan el verde. */
const PALETAS: Partial<Record<Config["forma"], string[]>> = {
  azul: AZULADOS,
  blanco: ["#7d8b9e", "#9dabbd", "#bfcbd9", "#dbe4ee", "#f2f6fb"],
  rosa: ["#5e2b3f", "#8a415c", "#b5607c", "#d98a9f", "#f0b7c4"],
  dorado: ["#4a3512", "#6f5119", "#977226", "#c29a3c", "#e5c46a"],
  lila: ["#35264f", "#4f3a73", "#6d5498", "#9278bd", "#bba4dd"],
  otono: ["#4a1d12", "#7a2e17", "#a9501c", "#cc7a22", "#e3a83a"],
};

export type Anclaje = { id: string; pos: Vec3; normal: Vec3 };
export type Follaje = {
  rejilla: Rejilla;
  /** Puntos de rama donde se puede colgar. */
  anclajes: Anclaje[];
  /** Cima de la guía central, donde se monta la punta. */
  copa: Vec3;
  /** Radio real del follaje a una altura y un ángulo, medido sobre los vóxeles. */
  radio: (y: number, angulo: number) => number;
  base: number;
  cima: number;
};

function aleatorio(semilla: number) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PASO_Y = 0.07;
const SECTORES = 72;
const mundoY = (lienzo: number) => (650 - lienzo) / 100;

/** Alturas (mundo) de la primera rama y de la cima, según forma y tamaño. */
export function alturas(config: Pick<Config, "forma" | "tamano">) {
  const escala = escalaDe(config);
  const base = mundoY(aPantalla([300, 590], escala)[1]);
  const cima = mundoY(aPantalla([300, 96], escala)[1]);
  return { base, cima, apoyo: config.forma === "mesa" ? ALTURA_MESA / 100 : 0 };
}

const cache = new Map<string, Follaje>();

export function follaje(config: Pick<Config, "forma" | "tamano">): Follaje {
  const id = `${config.forma}:${config.tamano}`;
  let guardado = cache.get(id);
  if (!guardado) cache.set(id, (guardado = generar(config)));
  return guardado;
}

function generar(config: Pick<Config, "forma" | "tamano">): Follaje {
  const { base, cima } = alturas(config);
  const alto = cima - base;
  const radioMax = RADIO_MAXIMO[config.forma] * ESCALA_TAMANO[config.tamano];
  const paleta = PALETAS[config.forma] ?? VERDES;
  // Por pisos: faldones separados, con el aire entre uno y otro a la vista.
  const pisos = config.forma === "pisos";
  const azar = aleatorio([...config.forma].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) >>> 0);
  const rejilla: Rejilla = { lado: LADO_HOJA, celdas: new Map() };
  const anclajes: Anclaje[] = [];
  // Cómo se afina hacia arriba: el clásico es casi un cono; el ciprés sube
  // como una columna y el redondo hace cúpula.
  const afinado = config.forma === "cipres" ? 0.5 : config.forma === "redondo" ? 0.45 : 0.92;
  const envolvente = (y: number) => radioMax * Math.max(0, (cima - y) / alto) ** afinado;

  const pintar = (p: Vec3, color: string) => {
    const [i, j, k] = p.map((v) => Math.round(v / LADO_HOJA));
    rejilla.celdas.set(clave(i, j, k), { x: i, y: j, z: k, c: color, m: "mate" });
  };

  /** Penacho de agujas: elipsoide achatado y alargado en la dirección `dir`. */
  const penacho = (c: Vec3, dir: Vec3, largo: number, ancho: number, grueso: number) => {
    const [i0, j0, k0] = c.map((v) => Math.round(v / LADO_HOJA));
    const n = Math.ceil(largo / LADO_HOJA);
    for (let i = i0 - n; i <= i0 + n; i++)
      for (let j = j0 - n; j <= j0 + n; j++)
        for (let k = k0 - n; k <= k0 + n; k++) {
          const q = [i * LADO_HOJA - c[0], j * LADO_HOJA - c[1], k * LADO_HOJA - c[2]];
          const a = q[0] * dir[0] + q[1] * dir[1] + q[2] * dir[2];
          const lat = Math.hypot(q[0] - a * dir[0], q[2] - a * dir[2]);
          const d = (a / largo) ** 2 + (lat / ancho) ** 2 + ((q[1] - a * dir[1]) / grueso) ** 2;
          // Borde deshilachado: sin él parecerían huevos.
          if (d > 1 - 0.55 * ruido(i, j, k)) continue;
          const lejos = Math.hypot(i * LADO_HOJA, k * LADO_HOJA) / (envolvente(j * LADO_HOJA) + 0.15);
          const arriba = q[1] > grueso * 0.25 ? 1 : q[1] < -grueso * 0.3 ? -1 : 0;
          // El tono sale de la profundidad y la exposición, agrupado por manojos.
          const tono = lejos * 3 + arriba + (ruido(i >> 2, j >> 2, k >> 2) - 0.5) * 1.4;
          const color = config.forma === "nevado" && arriba > 0 && lejos > 0.62 && ruido(i >> 1, 9, k >> 1) > 0.35
            ? "#eaf1f8"
            : paleta[Math.max(0, Math.min(4, Math.round(tono)))];
          rejilla.celdas.set(clave(i, j, k), { x: i, y: j, z: k, c: color, m: "mate" });
        }
  };

  // Pisos de ramas con separación y giro irregulares (ángulo áureo).
  let y = base + 0.08;
  let giro = azar() * 6.28;
  let piso = 0;
  while (y < cima - 0.3) {
    const largo = envolvente(y);
    const ramas = Math.max(4, Math.round((4 + largo * 2.3) * (pisos ? 2.6 : 1)));
    for (let r = 0; r < ramas; r++) {
      const ang = giro + (r / ramas) * Math.PI * 2 + (azar() - 0.5) * 0.5;
      const l = largo * (0.82 + azar() * 0.26);
      // Cada rama nace a su altura: así no se forman anillos.
      const y0 = y + (azar() - 0.5) * (pisos ? 0.08 : 0.3);
      const radial: Vec3 = [Math.sin(ang), 0, Math.cos(ang)];
      // La rama baja al salir y levanta la punta.
      const punto = (t: number): Vec3 => [radial[0] * l * t, y0 + l * (0.22 * (1 - t) - 0.2 * t + 0.16 * t ** 3), radial[2] * l * t];
      for (let t = 0; t <= 1; t += LADO_HOJA / (l + 0.05)) if (t < 0.6) pintar(punto(t), "#3a271c");
      const trozos = Math.max(2, Math.round(l / 0.19));
      for (let s = 0; s < trozos; s++) {
        const t = 0.28 + (0.72 * s) / Math.max(1, trozos - 1);
        const p = punto(t);
        const fino = 1 - t * 0.45;
        penacho(p, radial, 0.17, 0.11 * fino + 0.035, 0.095 * fino + 0.035);
        // Agujas colgantes bajo la rama: dan cuerpo entre un piso y el siguiente.
        if (s % 2 === 0 && !pisos) penacho([p[0], p[1] - 0.09, p[2]], radial, 0.11, 0.075, 0.08);
        // Ramillas a los lados, más cortas hacia la punta.
        for (const lado of [-1, 1]) {
          const a2 = ang + lado * (0.75 + azar() * 0.35);
          const d2: Vec3 = [Math.sin(a2), -0.12, Math.cos(a2)];
          const l2 = l * 0.24 * (1 - t * 0.7) + 0.05;
          penacho([p[0] + d2[0] * l2 * 0.6, p[1] + d2[1] * l2 * 0.6, p[2] + d2[2] * l2 * 0.6], d2, l2 * 0.75 + 0.05, 0.07, 0.05);
        }
      }
      const punta = punto(1);
      anclajes.push({ id: `${piso}-${r}`, pos: punta, normal: radial });
      if (l > 0.7) anclajes.push({ id: `${piso}-${r}m`, pos: punto(0.68), normal: radial });
    }
    y += pisos ? 0.56 : 0.15 + 0.07 * azar() + largo * 0.015;
    giro += 2.39996;
    piso++;
  }

  // Núcleo oscuro para que no se vea a través, sin rellenar el árbol entero.
  for (let h = base + 0.15; h < cima - 0.45; h += LADO_HOJA) {
    const r = envolvente(h) * (pisos ? 0.12 : 0.3);
    for (let a = 0; a < 6.28; a += LADO_HOJA / (r + 0.01)) pintar([Math.sin(a) * r, h, Math.cos(a) * r], paleta[0]);
  }
  // Copa: guía centrada en el eje (columna y coronilla de agujas).
  const filaCima = Math.round(cima / LADO_HOJA);
  for (let j = Math.round((cima - 0.55) / LADO_HOJA); j <= filaCima; j++) {
    const r = ((filaCima - j) * LADO_HOJA) / 0.55;
    const n = Math.round((r * 0.17) / LADO_HOJA);
    for (let i = -n; i <= n; i++)
      for (let k = -n; k <= n; k++)
        if (i * i + k * k <= n * n + (ruido(i, j, k) > 0.6 ? 1 : 0))
          rejilla.celdas.set(clave(i, j, k), { x: i, y: j, z: k, c: paleta[(j + i + k) % 2 ? 2 : 3], m: "mate" });
  }

  // Mapa de radios a partir de los vóxeles reales: las consultas son O(1).
  const filas = Math.ceil((cima + 1) / PASO_Y);
  const mapa = new Float32Array(filas * SECTORES);
  const sector = (ang: number) => ((Math.round((ang / (Math.PI * 2)) * SECTORES) % SECTORES) + SECTORES) % SECTORES;
  for (const v of rejilla.celdas.values()) {
    const fila = Math.floor((v.y * LADO_HOJA) / PASO_Y);
    if (fila < 0 || fila >= filas) continue;
    const i = fila * SECTORES + sector(Math.atan2(v.x, v.z));
    mapa[i] = Math.max(mapa[i], Math.hypot(v.x, v.z) * LADO_HOJA + LADO_HOJA / 2);
  }
  const radio = (alturaY: number, angulo: number) => {
    const fila = Math.floor(alturaY / PASO_Y);
    const s = sector(angulo);
    let m = 0;
    for (let f = fila - 1; f <= fila + 1; f++)
      for (let d = -1; d <= 1; d++)
        if (f >= 0 && f < filas) m = Math.max(m, mapa[f * SECTORES + ((s + d + SECTORES) % SECTORES)]);
    return m;
  };

  return { rejilla, anclajes, copa: [0, (filaCima + 0.5) * LADO_HOJA, 0], radio, base, cima };
}
