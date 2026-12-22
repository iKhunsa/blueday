// El rincón de tallar: un tocón junto a la chimenea, un taco de madera donde se
// va grabando un corazón con "A + L", y el cincel. 1 u ≈ 55 cm.
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { caja, elipsoide, esfera, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { geometria, malla } from "./malla";

const voxel = (lado: number, partes: Parte[]) => malla(geometria(voxelizar(lado, partes)));
const veta = (a: string, b: string, escala: number) => (x: number, y: number, z: number) =>
  Math.sin(Math.hypot(x, z) * escala + ruido(Math.round(x * 30), Math.round(y * 30), Math.round(z * 30))) > 0.3 ? a : b;

const ANCHO = 0.46, ALTO = 0.44, FONDO = 0.1;
const LIENZO = 256;

type Punto = [number, number];
const trozos = (n: number, f: (t: number) => Punto): Punto[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Los trazos del dibujo, en orden de tallado, sobre un lienzo de 256. */
const TRAZOS: Punto[][] = [
  trozos(48, (t) => {
    const a = t * Math.PI * 2, x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return [128 + x * 6.6, 118 - y * 6.6];
  }),
  [[66, 140], [84, 92], [102, 140]],
  [[74, 120], [94, 120]],
  [[128, 104], [128, 132]],
  [[114, 118], [142, 118]],
  [[160, 92], [160, 140], [190, 140]],
];
const TRAMOS = TRAZOS.flatMap((t) => t.slice(1).map((p, i): [Punto, Punto] => [t[i], p]));

export function tocon() {
  const tronco = voxel(0.03, [
    { f: tubo([[0, 0, 0], [0, 0.62, 0]], (t) => 0.34 - t * 0.05), c: veta("#5b3a26", "#43251f", 60) },
    { f: tubo([[0, 0.62, 0], [0, 0.66, 0]], 0.27), c: veta("#c89a68", "#b58a5c", 70) },
    ...[0, 2.2, 4.3].map((a): Parte => ({ f: tubo([[0, 0.14, 0], [Math.sin(a) * 0.45, 0.03, Math.cos(a) * 0.45]], (t) => 0.1 * (1 - t) + 0.03), c: "#43251f" })),
  ]);

  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = LIENZO;
  const ctx = lienzo.getContext("2d")!;
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;

  const taco = voxel(0.012, [{ f: caja([0, 0, 0], [ANCHO / 2, ALTO / 2, FONDO / 2], 0.02), c: veta("#c89a68", "#bd8f5f", 55), m: "satinado" }]);
  const cara = new Mesh(new PlaneGeometry(ANCHO * 0.94, ALTO * 0.94), new MeshStandardMaterial({ map: textura, transparent: true, roughness: 0.55 }));
  cara.position.z = FONDO / 2 + 0.012;
  const pieza = new Group().add(taco, cara);

  let ultimo = -1;
  /** Graba hasta `progreso` (0..1). Devuelve dónde está la punta, en la pieza. */
  function grabar(progreso: number): Vec3 {
    const hasta = Math.round(Math.max(0, Math.min(1, progreso)) * TRAMOS.length);
    if (hasta !== ultimo) {
      ultimo = hasta;
      ctx.clearRect(0, 0, LIENZO, LIENZO);
      ctx.lineCap = ctx.lineJoin = "round";
      // Surco oscuro con un filo claro debajo: se lee como tallado.
      for (const [color, grosor, baja] of [["#f1d3a6", 9, 3], ["#6e4126", 8, 0]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = grosor;
        ctx.beginPath();
        for (const [[x0, y0], [x1, y1]] of TRAMOS.slice(0, hasta)) {
          ctx.moveTo(x0, y0 + baja);
          ctx.lineTo(x1, y1 + baja);
        }
        ctx.stroke();
      }
      textura.needsUpdate = true;
    }
    const [x, y] = TRAMOS[Math.min(TRAMOS.length - 1, hasta)][1];
    return [(x / LIENZO - 0.5) * ANCHO * 0.94, (0.5 - y / LIENZO) * ALTO * 0.94, FONDO / 2 + 0.02];
  }

  /** Apoyada sobre el tocón, algo reclinada. */
  const apoyar = () => {
    pieza.position.set(0, 0.66 + ALTO / 2, 0.02);
    pieza.rotation.set(-0.16, 0, 0);
  };
  apoyar();
  grabar(0);

  const agarre = new Mesh(new BoxGeometry(0.75, 1.2, 0.75), new MeshBasicMaterial({ visible: false }));
  agarre.position.y = 0.6;
  const grupo = new Group().add(tronco, pieza, agarre);
  grupo.userData.accion = "talla";
  return { grupo, pieza, grabar, apoyar };
}

/** Cincel con mango de madera; la punta está en el origen y el mango sube hacia +Z. */
export function cincel(): Group {
  return new Group().add(voxel(0.008, [
    { f: caja([0, 0, 0.055], [0.016, 0.006, 0.055]), c: "#c6c9d2", m: "metal" },
    { f: toro([0, 0, 0.115], 0.018, 0.009), c: "#c6a15b", m: "metal" },
    { f: tubo([[0, 0, 0.12], [0, 0, 0.26]], 0.026), c: "#6e4432", m: "satinado" },
    { f: esfera([0, 0, 0.265], 0.028), c: "#5b3a26", m: "satinado" },
    { f: elipsoide([0, 0, 0.19], [0.03, 0.03, 0.02]), c: "#8a5a38", m: "satinado" },
  ]));
}
