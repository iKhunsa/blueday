// Trayectorias 3D de guirnaldas y luces: curva sobre el follaje real, medida
// por longitud de arco, sin torsiones ni saltos entre niveles.
import { CatmullRomCurve3, Vector3 } from "three";
import type { Apoyo, Config, Punto, Trazo } from "./estado.ts";
import { ocupado } from "./anclajes.ts";
import { aArbol, aPantalla, escalaDe, repartir } from "./geometria.ts";
import { mundoY, radianes, sobreElArbol } from "./superficie.ts";
import { follaje } from "./voxel/follaje.ts";

type Arbol = Pick<Config, "forma" | "tamano">;

/** Saca el punto fuera del follaje si ha quedado dentro. */
function fuera(p: Vector3, config: Arbol, separar: number) {
  const radio = follaje(config).radio(p.y, Math.atan2(p.x, p.z)) + separar;
  const actual = Math.hypot(p.x, p.z) || 1e-6;
  if (actual < radio) {
    p.x *= radio / actual;
    p.z *= radio / actual;
  }
  return p;
}

/**
 * Puntos muy juntos de un trazo guardado (`puntos` del lienzo, vistos desde
 * `lado`), a `separar` del follaje y colgando en festones de `caida`.
 */
export function trayectoria(puntos: Punto[], lado: number, config: Arbol, separar: number, caida: number): Vector3[] {
  const guia = repartir(puntos, 14);
  guia.push(puntos[puntos.length - 1]);
  const FESTON = 0.75;
  let largo = 0;
  let previo: Vector3 | null = null;
  const control = guia.map((p) => {
    const { pos, angulo, altura } = sobreElArbol(p, lado, config);
    const r = Math.hypot(pos[0], pos[2]) + separar;
    const punto = new Vector3(Math.sin(angulo) * r, altura, Math.cos(angulo) * r);
    if (previo) largo += Math.hypot(punto.x - previo.x, punto.z - previo.z);
    previo = punto.clone();
    punto.y -= caida * Math.abs(Math.sin((Math.PI * largo) / FESTON));
    return punto;
  });
  if (control.length < 2) return control;

  const curva = new CatmullRomCurve3(control, false, "centripetal");
  const n = Math.max(8, Math.ceil(curva.getLength() / 0.012));
  let finos = curva.getSpacedPoints(n).map((p) => fuera(p, config, separar * 0.7));
  // Suaviza los escalones del mapa de radios sin mover los extremos.
  for (let pasada = 0; pasada < 4; pasada++) {
    finos = finos.map((p, i) =>
      i === 0 || i === finos.length - 1 ? p : p.clone().multiplyScalar(2).add(finos[i - 1]).add(finos[i + 1]).multiplyScalar(0.25),
    );
  }
  // El suavizado puede volver a hundir algún punto: se corrige al final.
  return finos.map((p) => fuera(p, config, separar * 0.6));
}

/** Un punto del follaje (mundo, árbol sin girar) como apoyo que se puede guardar. */
export function apoyoDe([x, y, z]: [number, number, number], config: Arbol): Apoyo {
  const angulo = Math.atan2(x, z);
  const lienzo = aArbol([300, 650 - y * 100], escalaDe(config))[1];
  const fondo = follaje(config).radio(y, angulo) - Math.hypot(x, z);
  const redondo = (n: number) => Math.round(n * 1000) / 1000;
  return [redondo((angulo * 180) / Math.PI), redondo(lienzo), redondo(fondo)];
}

/**
 * La tira dibujada a mano: pasa por donde se dibujó, sin festones añadidos.
 * Solo se suaviza la profundidad y se saca lo que quede dentro de una rama.
 */
export function sobreApoyos(apoyos: Apoyo[], config: Arbol, separar: number): Vector3[] {
  const f = follaje(config);
  const escala = escalaDe(config);
  const control = apoyos.map(([grados, lienzo], i) => {
    const vecinos = apoyos.slice(Math.max(0, i - 2), i + 3);
    const fondo = vecinos.reduce((s, p) => s + p[2], 0) / vecinos.length;
    const angulo = radianes(grados);
    const y = mundoY(aPantalla([300, lienzo], escala)[1]);
    const r = Math.max(0.05, f.radio(y, angulo) - fondo) + separar;
    return new Vector3(Math.sin(angulo) * r, y, Math.cos(angulo) * r);
  });
  if (control.length < 2) return control;
  const curva = new CatmullRomCurve3(control, false, "centripetal");
  return curva.getSpacedPoints(Math.max(8, Math.ceil(curva.getLength() / 0.012))).map((p) => {
    for (let paso = 0; paso < 14 && ocupado(f, p.x, p.y, p.z); paso++) {
      const r = Math.hypot(p.x, p.z) || 1;
      p.x *= (r + 0.02) / r;
      p.z *= (r + 0.02) / r;
    }
    return p;
  });
}

/** La línea de una tira guardada: a mano (por sus apoyos) o envuelta (por el contorno). */
export function lineaDe(trazo: Omit<Trazo, "id">, config: Arbol, separar: number, caida: number): Vector3[] {
  return trazo.q ? sobreApoyos(trazo.q, config, separar) : trayectoria(trazo.puntos, trazo.a ?? 0, config, separar, caida);
}

export const longitud = (linea: Vector3[]) => linea.reduce((s, p, i) => (i ? s + p.distanceTo(linea[i - 1]) : 0), 0);

export type Puesto = { pos: Vector3; tangente: Vector3; fuera: Vector3; i: number };

/**
 * Coloca centros a lo largo de la línea dejando entre uno y el siguiente al
 * menos `distancia(i)` en línea recta: así nunca se interpenetran en las curvas.
 */
export function repartirEnLinea(linea: Vector3[], distancia: (i: number) => number): Puesto[] {
  const puestos: Puesto[] = [];
  const poner = (pos: Vector3, j: number) => {
    const tangente = new Vector3().subVectors(linea[Math.min(linea.length - 1, j + 2)], linea[Math.max(0, j - 2)]).normalize();
    const radial = new Vector3(pos.x, 0, pos.z).normalize();
    const hacia = radial.addScaledVector(tangente, -radial.dot(tangente)).normalize();
    puestos.push({ pos, tangente, fuera: hacia, i: puestos.length });
  };
  if (linea.length < 2) return puestos;
  poner(linea[0].clone(), 0);
  for (let j = 1; j < linea.length; j++) {
    for (;;) {
      const ultimo = puestos[puestos.length - 1].pos;
      const falta = distancia(puestos.length - 1);
      if (linea[j].distanceTo(ultimo) < falta) break;
      // Intersección del segmento con la esfera de radio `falta` en el último centro.
      const d = new Vector3().subVectors(linea[j], linea[j - 1]);
      const o = new Vector3().subVectors(linea[j - 1], ultimo);
      const a = d.lengthSq(), b = 2 * o.dot(d), c = o.lengthSq() - falta * falta;
      const t = Math.min(1, Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a)));
      poner(linea[j - 1].clone().addScaledVector(d, t), j - 1);
      if (puestos.length > 4000) return puestos;
    }
  }
  return puestos;
}

export { radianes };
