// La radio de la estantería. Un solo reproductor para toda la página: sigue
// sonando al cerrar el panel o salir del recorrido. Las canciones se apuntan en
// public/musica/lista.json.

export type Pista = { titulo: string; archivo: string };
export type Radio = { pistas: Pista[]; indice: number; sonando: boolean; volumen: number };

let estado: Radio = { pistas: [], indice: 0, sonando: false, volumen: 0.6 };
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

export const cambiarPista = (salto: number) =>
  elegirPista((estado.indice + salto + estado.pistas.length) % estado.pistas.length);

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
