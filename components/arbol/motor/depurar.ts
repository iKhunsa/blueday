// Modo de depuración (solo desarrollo, con `/arbol?depurar`): anclajes libres en
// verde, ocupados en amarillo y sin sitio en rojo; cajas, pivotes, hilos, choques
// (cajas rojas) y el último rayo.
import {
  Box3, Box3Helper, BufferGeometry, Float32BufferAttribute, Group, Line, LineBasicMaterial, Points,
  PointsMaterial, Ray, SphereGeometry, Mesh, MeshBasicMaterial, Vector3,
} from "three";
import { anclajesDe, type Arbol } from "@/lib/arbol/anclajes";
import type { Colocacion } from "@/lib/arbol/colocacion";

export const depurando = () =>
  process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).has("depurar");

const linea = (a: Vector3, b: Vector3, color: string) =>
  new Line(new BufferGeometry().setFromPoints([a, b]), new LineBasicMaterial({ color, depthTest: false }));

export function capaDepuracion(arbol: Arbol, colocaciones: Colocacion[], rayo: Ray | null): Group {
  const grupo = new Group();
  const ocupados = new Set(colocaciones.map((c) => c.anclaje.id));
  const posiciones: number[] = [], colores: number[] = [];
  for (const a of anclajesDe(arbol).lista) {
    posiciones.push(...a.pos);
    // Sin aire suficiente para una esfera mediana: inválido.
    colores.push(...(ocupados.has(a.id) ? [1, 0.85, 0.1] : a.libre < 0.18 ? [1, 0.25, 0.2] : [0.2, 1, 0.45]));
  }
  const geo = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(posiciones, 3))
    .setAttribute("color", new Float32BufferAttribute(colores, 3));
  grupo.add(new Points(geo, new PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true })));

  for (const c of colocaciones) {
    const centro = new Vector3(...c.volumen.centro);
    const caja = new Box3().setFromCenterAndSize(centro, new Vector3().setScalar(c.volumen.radio * 2));
    grupo.add(new Box3Helper(caja, c.valido ? "#58f0ff" : "#ff3b30"));
    grupo.add(linea(new Vector3(...c.anclaje.pos), new Vector3(...c.enganche), "#ff66ff"));
    const pivote = new Mesh(new SphereGeometry(0.012, 6, 4), new MeshBasicMaterial({ color: "#ffffff", depthTest: false }));
    pivote.position.set(...c.enganche);
    grupo.add(pivote);
  }
  if (rayo) grupo.add(linea(rayo.origin.clone(), rayo.at(20, new Vector3()), "#ffd75e"));
  grupo.traverse((o) => (o.raycast = () => {}));
  return grupo;
}
