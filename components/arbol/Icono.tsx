// Miniaturas de la caja: la vista frontal del mismo modelo que se cuelga.
import type { Voxel } from "@/lib/arbol/voxel/voxel";

export default function Icono({ voxeles }: { voxeles: Voxel[] }) {
  const frente = new Map<string, Voxel>();
  for (const v of voxeles) {
    const previo = frente.get(`${v.x},${v.y}`);
    if (!previo || v.z > previo.z) frente.set(`${v.x},${v.y}`, v);
  }
  const celdas = [...frente.values()];
  const xs = celdas.map((v) => v.x);
  const ys = celdas.map((v) => -v.y);
  const lado = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 2;
  const centro = (valores: number[]) => (Math.max(...valores) + Math.min(...valores) + 1) / 2 - lado / 2;

  return (
    <svg viewBox={`${centro(xs)} ${centro(ys)} ${lado} ${lado}`} className="h-10 w-10" shapeRendering="crispEdges" aria-hidden="true">
      {celdas.map((v) => (
        <rect key={`${v.x},${v.y}`} x={v.x} y={-v.y} width="1.04" height="1.04" fill={v.c} />
      ))}
    </svg>
  );
}

export function IconoTramo({ colores }: { colores: string[] }) {
  return (
    <svg viewBox="0 0 24 8" className="h-8 w-full" shapeRendering="crispEdges" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={1 + i * 2} y={Math.round(4 * Math.sin((Math.PI * i) / 10))} width="2" height="2" fill={colores[i % colores.length]} />
      ))}
    </svg>
  );
}
