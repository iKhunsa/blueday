// Volúmenes básicos (distancias con signo) para componer modelos.
import type { Forma, Vec3 } from "./rejilla.ts";

const largo = Math.hypot;
const limitar = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const alrededor = (c: Vec3, r: Vec3): Pick<Forma, "min" | "max"> => ({
  min: [c[0] - r[0], c[1] - r[1], c[2] - r[2]],
  max: [c[0] + r[0], c[1] + r[1], c[2] + r[2]],
});

export const esfera = (c: Vec3, r: number): Forma => ({
  d: (x, y, z) => largo(x - c[0], y - c[1], z - c[2]) - r,
  ...alrededor(c, [r, r, r]),
});

export const elipsoide = (c: Vec3, r: Vec3): Forma => ({
  d: (x, y, z) => (largo((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * Math.min(...r),
  ...alrededor(c, r),
});

/** Caja de semilados `s` con esquinas redondeadas `r`. */
export const caja = (c: Vec3, s: Vec3, r = 0): Forma => ({
  d: (x, y, z) => {
    const q = [Math.abs(x - c[0]) - s[0] + r, Math.abs(y - c[1]) - s[1] + r, Math.abs(z - c[2]) - s[2] + r];
    return largo(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r;
  },
  ...alrededor(c, s),
});

/** Cápsula de `a` a `b`, con radio que puede variar entre extremos. */
export function capsula(a: Vec3, b: Vec3, ra: number, rb = ra): Forma {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
  const r = Math.max(ra, rb);
  return {
    d: (x, y, z) => {
      const t = limitar(((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / l2, 0, 1);
      return largo(x - a[0] - ab[0] * t, y - a[1] - ab[1] * t, z - a[2] - ab[2] * t) - (ra + (rb - ra) * t);
    },
    min: [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r],
    max: [Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r],
  };
}

export function unir(...formas: Forma[]): Forma {
  return {
    d: (x, y, z) => formas.reduce((m, f) => Math.min(m, f.d(x, y, z)), Infinity),
    min: [0, 1, 2].map((i) => Math.min(...formas.map((f) => f.min[i]))) as Vec3,
    max: [0, 1, 2].map((i) => Math.max(...formas.map((f) => f.max[i]))) as Vec3,
  };
}

export const restar = (a: Forma, b: Forma): Forma => ({ ...a, d: (x, y, z) => Math.max(a.d(x, y, z), -b.d(x, y, z)) });
export const cortar = (a: Forma, b: Forma): Forma => ({ ...a, d: (x, y, z) => Math.max(a.d(x, y, z), b.d(x, y, z)) });

/** Tubo a lo largo de una línea de puntos; `radio` puede depender de la posición (0..1). */
export function tubo(puntos: Vec3[], radio: number | ((t: number) => number)): Forma {
  const r = typeof radio === "number" ? () => radio : radio;
  const n = puntos.length - 1;
  return unir(...puntos.slice(1).map((p, i) => capsula(puntos[i], p, r(i / n), r((i + 1) / n))));
}

/** Puntos de una curva paramétrica t ∈ [0, 1]. */
export const curva = (f: (t: number) => Vec3, pasos = 24): Vec3[] => Array.from({ length: pasos + 1 }, (_, i) => f(i / pasos));

/** Anillo de radio `R` y grosor `r` alrededor del eje indicado. */
export function toro(c: Vec3, R: number, r: number, eje: "x" | "y" | "z" = "z"): Forma {
  const punto = (t: number): Vec3 => {
    const a = Math.cos(t * Math.PI * 2) * R, b = Math.sin(t * Math.PI * 2) * R;
    return eje === "z" ? [c[0] + a, c[1] + b, c[2]] : eje === "y" ? [c[0] + a, c[1], c[2] + b] : [c[0], c[1] + a, c[2] + b];
  };
  return tubo(curva(punto, 28), r);
}

/** Banda plana (cinta) a lo largo de `puntos`: `ancho` en la dirección `u`, `grosor` en la perpendicular. */
export function banda(puntos: Vec3[], u: (t: number) => Vec3, ancho: number, grosor: number): Forma {
  const n = puntos.length - 1;
  const tramos = puntos.slice(1).map((b, i) => {
    const a = puntos[i];
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = largo(...t) || 1;
    const eje = t.map((v) => v / l);
    const w = u((i + 0.5) / n);
    const p = w[0] * eje[0] + w[1] * eje[1] + w[2] * eje[2];
    const ws = [w[0] - p * eje[0], w[1] - p * eje[1], w[2] - p * eje[2]];
    const lw = largo(...ws) || 1;
    const ancho1 = ws.map((v) => v / lw);
    const nor = [
      eje[1] * ancho1[2] - eje[2] * ancho1[1],
      eje[2] * ancho1[0] - eje[0] * ancho1[2],
      eje[0] * ancho1[1] - eje[1] * ancho1[0],
    ];
    return { a, eje, ancho1, nor, l };
  });
  const margen = ancho / 2 + grosor;
  return {
    d: (x, y, z) => {
      let mejor = Infinity;
      for (const s of tramos) {
        const q = [x - s.a[0], y - s.a[1], z - s.a[2]];
        const e = q[0] * s.eje[0] + q[1] * s.eje[1] + q[2] * s.eje[2];
        const fuera = Math.max(-e, e - s.l, 0);
        if (fuera > margen) continue;
        const enAncho = Math.abs(q[0] * s.ancho1[0] + q[1] * s.ancho1[1] + q[2] * s.ancho1[2]) - ancho / 2;
        const enGrosor = Math.abs(q[0] * s.nor[0] + q[1] * s.nor[1] + q[2] * s.nor[2]) - grosor / 2;
        mejor = Math.min(mejor, Math.max(enAncho, enGrosor, fuera - grosor / 2));
      }
      return mejor;
    },
    min: [0, 1, 2].map((i) => Math.min(...puntos.map((p) => p[i])) - margen) as Vec3,
    max: [0, 1, 2].map((i) => Math.max(...puntos.map((p) => p[i])) + margen) as Vec3,
  };
}

/** Polígono del plano XY extruido en Z, con bisel: el canto es más fino que el centro. */
export function prisma(puntos: [number, number][], fondo: number, bisel = 0, z = 0): Forma {
  const dentro2d = (x: number, y: number) => {
    let d = Infinity;
    let signo = 1;
    for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
      const [ax, ay] = puntos[i], [bx, by] = puntos[j];
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = limitar((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
      d = Math.min(d, largo(wx - ex * t, wy - ey * t));
      const c = [y >= ay, y < by, ex * wy > ey * wx];
      if (c.every(Boolean) || !c.some(Boolean)) signo = -signo;
    }
    return signo * d;
  };
  const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
  return {
    d: (x, y, pz) => {
      const d2 = dentro2d(x, y);
      const semi = bisel ? Math.min(fondo / 2, fondo / 2 - bisel + Math.max(0, -d2) * 1.2) : fondo / 2;
      return Math.max(d2, Math.abs(pz - z) - semi);
    },
    min: [Math.min(...xs), Math.min(...ys), z - fondo / 2],
    max: [Math.max(...xs), Math.max(...ys), z + fondo / 2],
  };
}

export const estrellaPuntos = (puntas: number, R: number, r: number, cy = 0): [number, number][] =>
  Array.from({ length: puntas * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / puntas;
    const radio = i % 2 ? r : R;
    return [radio * Math.cos(a), cy + radio * Math.sin(a)];
  });
