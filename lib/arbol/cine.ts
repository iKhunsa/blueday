// La sesión de cine compartida: qué casete está puesto y por dónde va. Puro, lo
// usan el navegador y el servidor.

export type Cinta = { titulo: string; url: string };

export type Cine = {
  cintas: [Cinta, Cinta];
  /** Casete dentro de la videocasetera. */
  puesta: 0 | 1 | null;
  play: boolean;
  /** Segundo de la película en el instante `desde`. */
  pos: number;
  /** Hora del servidor (ms) en que se fijó `pos`. */
  desde: number;
};

export const CINE_INICIAL: Cine = {
  cintas: [
    { titulo: "Mi pobre angelito", url: "https://ok.ru/video/4772245342851" },
    { titulo: "Mi pobre angelito 2", url: "https://ok.ru/video/8876986075771" },
  ],
  puesta: null,
  play: false,
  pos: 0,
  desde: 0,
};

/** Segundo por el que va ahora. `ahora` es la hora del servidor. */
export const posicion = (c: Cine, ahora: number) => c.pos + (c.play ? Math.max(0, ahora - c.desde) / 1000 : 0);

export function idYouTube(url: string): string | null {
  return /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(url)?.[1] ?? null;
}

export function idOk(url: string): string | null {
  return /(?:^|[/.])ok\.ru\/(?:video|videoembed)\/(\d+)/.exec(url)?.[1] ?? null;
}

/** Vacía, de YouTube o de ok.ru, o un archivo de video por https. */
export const urlValida = (url: string) =>
  url === "" || (url.length <= 500 && url.startsWith("https://") && URL.canParse(url));

const esCinta = (v: unknown): v is Cinta => {
  const c = v as Cinta | null;
  return typeof c?.titulo === "string" && c.titulo.length <= 60 && typeof c.url === "string" && urlValida(c.url);
};

const VALIDOS: { [K in keyof Cine]: (v: unknown) => boolean } = {
  cintas: (v) => Array.isArray(v) && v.length === 2 && v.every(esCinta),
  puesta: (v) => v === null || v === 0 || v === 1,
  play: (v) => typeof v === "boolean",
  pos: (v) => typeof v === "number" && v >= 0 && v <= 100_000,
  desde: (v) => typeof v === "number" && v >= 0 && Number.isFinite(v),
};

export const cambiosDeCine = (v: unknown): v is Partial<Cine> =>
  typeof v === "object" && v !== null && !Array.isArray(v) &&
  Object.entries(v).every(([k, valor]) => Object.hasOwn(VALIDOS, k) && VALIDOS[k as keyof Cine](valor));
