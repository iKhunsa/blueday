// Ladrillos básicos del decorado: bloques lisos.
import { BoxGeometry, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial } from "three";

export const liso = (color: string, extra: { emissive?: string; roughness?: number } = {}) =>
  new MeshStandardMaterial({ color, roughness: 0.85, ...extra });

export const plano = (color: string) => new MeshBasicMaterial({ color });

export function bloque(
  [ancho, alto, fondo]: [number, number, number],
  [x, y, z]: [number, number, number],
  material: Material,
): Mesh {
  const salida = new Mesh(new BoxGeometry(ancho, alto, fondo), material);
  salida.position.set(x, y, z);
  salida.receiveShadow = true;
  return salida;
}
