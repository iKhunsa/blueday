"use client";

// Miniaturas de la caja: la vista frontal del mismo modelo que se cuelga.
import { useEffect, useRef } from "react";
import type { Rejilla, Voxel } from "@/lib/arbol/voxel/rejilla";

export default function Icono({ rejilla }: { rejilla: () => Rejilla }) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const frente = new Map<string, Voxel>();
    for (const v of rejilla().celdas.values()) {
      const previo = frente.get(`${v.x},${v.y}`);
      if (!previo || v.z > previo.z) frente.set(`${v.x},${v.y}`, v);
    }
    const celdas = [...frente.values()];
    const xs = celdas.map((v) => v.x), ys = celdas.map((v) => v.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const lado = Math.max(x1 - x0, y1 - y0) + 1;
    const canvas = lienzo.current!;
    canvas.width = canvas.height = lado;
    const ctx = canvas.getContext("2d")!;
    for (const v of celdas) {
      ctx.fillStyle = v.c;
      ctx.fillRect(v.x - x0 + (lado - (x1 - x0 + 1)) / 2, y1 - v.y + (lado - (y1 - y0 + 1)) / 2, 1, 1);
    }
  }, [rejilla]);

  return <canvas ref={lienzo} className="h-10 w-10" aria-hidden="true" />;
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
