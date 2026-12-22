// Las frases de cada día repartidas entre los libros de la estantería, en orden
// de lectura. Puro: lo usan el servidor, el lector y el libro 3D.

/** El último libro termina en Navidad. */
export const ULTIMO_DIA = "2026-12-25";

export type Dia = { fecha: string; fechaLarga: string; texto: string; videoId?: string };

/**
 * Las páginas de días que aún no llegan salen en blanco, pero ocupan su sitio:
 * así cada libro conserva sus fechas y el último sigue acabando en Navidad.
 */
export const velar = (dias: Dia[], hoy: string): Dia[] =>
  dias.map((d) =>
    d.fecha <= hoy ? d : { fecha: d.fecha, fechaLarga: d.fechaLarga, texto: "Esta página todavía no se puede leer. Vuelve ese día." },
  );

/** Los días que caen en el libro `n` de `total`: tramos seguidos y sin huecos. */
export const tomoDe = <T,>(dias: T[], n: number, total: number): T[] =>
  dias.slice(Math.floor((n * dias.length) / total), Math.floor(((n + 1) * dias.length) / total));

/** Sin las marcas de negrita y cursiva. */
export const sinMarcas = (texto: string) => texto.replace(/\*\*|\*/g, "");

const corta = (fecha: string) =>
  new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${fecha}T12:00:00Z`));

/** "del 3 de julio al 6 de julio". */
export const rango = (dias: Dia[]) =>
  dias.length < 2 ? corta(dias[0]?.fecha ?? ULTIMO_DIA) : `del ${corta(dias[0].fecha)} al ${corta(dias.at(-1)!.fecha)}`;
