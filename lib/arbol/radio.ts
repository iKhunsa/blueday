// La radio de la estantería. Un solo reproductor para toda la página: sigue
// sonando al cerrar el panel o salir del recorrido. Las canciones se apuntan en
// public/musica/lista.json.

export type Pista = { titulo: string; archivo: string };
export type Radio = { pistas: Pista[]; indice: number; sonando: boolean; volumen: number; aleatorio: boolean; repetir: boolean };

let estado: Radio = { pistas: [], indice: 0, sonando: false, volumen: 0.6, aleatorio: false, repetir: false };
let audio: HTMLAudioElement | null = null;
/** Atenuación por distancia y silencio general, aparte del volumen elegido. */
let cercania = 1;
let muda = false;
const oyentes = new Set<() => void>();

const publicar = (cambios: Partial<Radio>) => {
  estado = { ...estado, ...cambios };
  oyentes.forEach((f) => f());
};

export const leerRadio = () => estado;
export const escucharRadio = (f: () => void) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};

function reproductor() {
  if (audio) return audio;
  audio = new Audio();
  audio.volume = estado.volumen * cercania;
  audio.muted = muda;
  audio.loop = estado.repetir;
  audio.onended = () => cambiarPista(1);
  audio.onplay = () => publicar({ sonando: true });
  audio.onpause = () => publicar({ sonando: false });
  return audio;
}

export async function cargarPistas() {
  if (estado.pistas.length) return;
  const respuesta = await fetch("/musica/lista.json");
  if (respuesta.ok) publicar({ pistas: await respuesta.json() });
}

export function elegirPista(indice: number) {
  const pista = estado.pistas[indice];
  if (!pista) return;
  publicar({ indice });
  const r = reproductor();
  r.src = `/musica/${encodeURIComponent(pista.archivo)}`;
  r.play().catch((error) => console.error("No se pudo poner la canción:", error));
}

/** En aleatorio salta a cualquier otra; si no, a la de al lado. */
export function cambiarPista(salto: number) {
  const n = estado.pistas.length;
  const paso = estado.aleatorio && n > 1 ? 1 + Math.floor(Math.random() * (n - 1)) : salto;
  elegirPista((estado.indice + paso + n) % n);
}

export const alternarAleatorio = () => publicar({ aleatorio: !estado.aleatorio });

/** La canción puesta vuelve a empezar al acabar, hasta que se cambie. */
export function alternarRepetir() {
  publicar({ repetir: !estado.repetir });
  reproductor().loop = estado.repetir;
}

export function alternarRadio() {
  const r = reproductor();
  if (!r.src) return elegirPista(estado.indice);
  if (r.paused) void r.play();
  else r.pause();
}

export function ponerVolumen(volumen: number) {
  reproductor().volume = volumen * cercania;
  publicar({ volumen });
}

export function acercarRadio(factor: number) {
  cercania = factor;
  if (audio) audio.volume = estado.volumen * factor;
}

export function silenciarRadio(si: boolean) {
  muda = si;
  if (audio) audio.muted = si;
}

export const pausarRadio = () => audio?.pause();
