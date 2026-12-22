// Lo que hace que una luz se note: un halo suave alrededor de cada foco (barato,
// en cualquier calidad) y unas pocas luces reales que bañan lo que tienen cerca.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Points, PointsMaterial, Vector3,
} from "three";

let disco: CanvasTexture | null = null;

function textura(): CanvasTexture {
  if (disco) return disco;
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 64;
  const ctx = lienzo.getContext("2d")!;
  const degradado = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  degradado.addColorStop(0, "rgba(255,255,255,1)");
  degradado.addColorStop(0.25, "rgba(255,255,255,0.55)");
  degradado.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, 64, 64);
  return (disco = new CanvasTexture(lienzo));
}

/** Halos en los puntos dados; `tamano` es su diámetro en unidades. */
export function halos(puntos: Vector3[], colores: Color[], tamano: number, fuerza = 0.6): Points {
  const geo = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(puntos.flatMap((p) => [p.x, p.y, p.z]), 3))
    .setAttribute("color", new Float32BufferAttribute(colores.flatMap((c) => [c.r, c.g, c.b]), 3));
  const salida = new Points(geo, new PointsMaterial({
    map: textura(), size: tamano, vertexColors: true, transparent: true, opacity: fuerza,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  salida.raycast = () => {};
  return salida;
}

export type Foco = { pos: Vector3; color: Color; /** Su sitio en la tira: marca su turno. */ i: number };
export type Mancha = { pos: Vector3; color: Color; cuantos: number; focos: Foco[] };

/**
 * Reparte las bombillas en `n` zonas alrededor del árbol (cuatro lados por altura)
 * para iluminar con pocas luces reales, cada una con el color medio de su zona.
 */
export function agrupar(focos: Foco[], n: number): Mancha[] {
  if (!focos.length) return [];
  const alturas = focos.map((f) => f.pos.y);
  const [abajo, arriba] = [Math.min(...alturas), Math.max(...alturas)];
  const pisos = n / 4;
  const zonas: Foco[][] = Array.from({ length: n }, () => []);
  for (const foco of focos) {
    const lado = Math.floor(((Math.atan2(foco.pos.x, foco.pos.z) + Math.PI) / (Math.PI * 2)) * 4) % 4;
    const piso = Math.min(pisos - 1, Math.floor(((foco.pos.y - abajo) / (arriba - abajo + 0.01)) * pisos));
    zonas[piso * 4 + lado].push(foco);
  }
  return zonas.filter((z) => z.length).map((zona) => {
    const pos = new Vector3(), color = new Color(0, 0, 0);
    for (const f of zona) {
      pos.add(f.pos);
      color.add(f.color);
    }
    pos.divideScalar(zona.length);
    color.multiplyScalar(1 / zona.length);
    // Un poco por fuera de las ramas, para que bañe el follaje y los adornos.
    const radio = Math.hypot(pos.x, pos.z) || 1;
    const fuera = (zona.reduce((s, f) => s + Math.hypot(f.pos.x, f.pos.z), 0) / zona.length + 0.3) / radio;
    pos.x *= fuera;
    pos.z *= fuera;
    return { pos, color, cuantos: zona.length, focos: zona };
  });
}
