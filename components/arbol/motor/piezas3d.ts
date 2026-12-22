// Ladrillos básicos del decorado. Los materiales se comparten por aspecto.
import { BoxGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from "three";

const materiales = new Map<string, MeshStandardMaterial | MeshBasicMaterial>();

export function liso(color: string, extra: { emissive?: string; roughness?: number; metalness?: number } = {}) {
  const id = color + JSON.stringify(extra);
  let m = materiales.get(id);
  if (!m) materiales.set(id, (m = new MeshStandardMaterial({ color, roughness: 0.88, envMapIntensity: 0.35, ...extra })));
  return m as MeshStandardMaterial;
}

export function plano(color: string, fuerza = 1) {
  const id = `plano${color}${fuerza}`;
  let m = materiales.get(id);
  if (!m) materiales.set(id, (m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza) })));
  return m;
}

const CUBO = new BoxGeometry(1, 1, 1);

export type Medida = [number, number, number];

export function bloque(tamano: Medida, posicion: Medida, material: MeshStandardMaterial | MeshBasicMaterial, giro = 0): Mesh {
  const salida = new Mesh(CUBO, material);
  salida.scale.set(...tamano);
  salida.position.set(...posicion);
  salida.rotation.z = giro;
  salida.receiveShadow = true;
  return salida;
}

/** Muchos bloques del mismo material en una sola llamada de dibujo. */
export function bloques(lista: [Medida, Medida, number?][], material: MeshStandardMaterial | MeshBasicMaterial): InstancedMesh {
  const salida = new InstancedMesh(CUBO, material, lista.length);
  lista.forEach(([tamano, posicion, giro = 0], i) => {
    const m = new Matrix4().makeRotationZ(giro);
    m.scale(new Vector3(...tamano)).setPosition(...posicion);
    salida.setMatrixAt(i, m);
  });
  salida.receiveShadow = true;
  salida.computeBoundingSphere();
  return salida;
}
