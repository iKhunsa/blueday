// Convención de diseño (no una medición): los ojos de la cámara, a 2,90 u,
// equivalen a 1,60 m.

export const ALTURA_OJOS = 2.9;
export const METROS_POR_UNIDAD = 1.6 / ALTURA_OJOS;
export const ALTURA_PERSONA = 1.72 / METROS_POR_UNIDAD;

/** Centímetros físicos → unidades del mundo. */
export const cm = (valor: number) => valor / 100 / METROS_POR_UNIDAD;
export const aCm = (unidades: number) => unidades * METROS_POR_UNIDAD * 100;
