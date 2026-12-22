// Primera persona: orientación, movimiento y colisiones. Puro, para poder probarlo.
export type Paso = "adelante" | "atras" | "izquierda" | "derecha";
/** `alto`: hasta dónde llega. Saltando por encima se puede pisar; sin él, no. */
export type Obstaculo = { x0: number; x1: number; z0: number; z1: number; alto?: number };
export type Zona = { x0: number; x1: number; z0: number; z1: number; solidos: Obstaculo[] };
export type Postura = { x: number; z: number; rumbo: number; cabeceo: number };

export const RADIO_CUERPO = 0.4;
export const VELOCIDAD = 3.2;
export const SENSIBILIDAD = 0.0032;
const CABECEO_MAXIMO = 1.25;

/**
 * Girar con el ratón como en un juego: a la derecha mira a la derecha, arriba
 * mira arriba. En Three.js un rumbo positivo gira a la izquierda, por eso resta.
 */
export function mirar(p: Postura, dx: number, dy: number, sensibilidad = 1, invertirY = false): Postura {
  const k = SENSIBILIDAD * sensibilidad;
  const cabeceo = p.cabeceo - dy * k * (invertirY ? -1 : 1);
  return { ...p, rumbo: p.rumbo - dx * k, cabeceo: Math.max(-CABECEO_MAXIMO, Math.min(CABECEO_MAXIMO, cabeceo)) };
}

const roza = (x: number, z: number, s: Obstaculo) => {
  const dx = x - Math.max(s.x0, Math.min(x, s.x1));
  const dz = z - Math.max(s.z0, Math.min(z, s.z1));
  return dx * dx + dz * dz < RADIO_CUERPO * RADIO_CUERPO;
};
const HOLGURA = 0.06;

/** La altura sobre la que se está: el mueble más alto que queda bajo los pies. */
export const sueloEn = (x: number, z: number, pies: number, zona: Zona): number =>
  zona.solidos.reduce((mayor, s) => (s.alto !== undefined && s.alto <= pies + HOLGURA && roza(x, z, s) ? Math.max(mayor, s.alto) : mayor), 0);

const libre = (x: number, z: number, zona: Zona, tronco: number, pies: number) =>
  x >= zona.x0 + RADIO_CUERPO && x <= zona.x1 - RADIO_CUERPO &&
  z >= zona.z0 + RADIO_CUERPO && z <= zona.z1 - RADIO_CUERPO &&
  Math.hypot(x, z) >= tronco + RADIO_CUERPO &&
  zona.solidos.every((s) => (s.alto !== undefined && s.alto <= pies + HOLGURA) || !roza(x, z, s));

/** Avanza `dt` segundos hacia donde mira; si algo estorba, resbala por un eje. */
export function andar(p: Postura, pasos: ReadonlySet<Paso>, dt: number, zona: Zona, tronco: number, pies = 0): Postura {
  const frente = Number(pasos.has("adelante")) - Number(pasos.has("atras"));
  const lado = Number(pasos.has("derecha")) - Number(pasos.has("izquierda"));
  if (!frente && !lado) return p;
  const tramo = (VELOCIDAD * dt) / Math.hypot(frente, lado);
  const dx = (-Math.sin(p.rumbo) * frente + Math.cos(p.rumbo) * lado) * tramo;
  const dz = (-Math.cos(p.rumbo) * frente - Math.sin(p.rumbo) * lado) * tramo;
  const intentos: [number, number][] = [[p.x + dx, p.z + dz], [p.x + dx, p.z], [p.x, p.z + dz]];
  // Alrededor del tronco, además, se resbala por la tangente.
  const d = Math.hypot(p.x, p.z) || 1;
  const t = (-p.z * dx + p.x * dz) / d;
  intentos.push([p.x - (p.z / d) * t, p.z + (p.x / d) * t]);
  const destino = intentos.find(([x, z]) => libre(x, z, zona, tronco, pies));
  return destino ? { ...p, x: destino[0], z: destino[1] } : p;
}
