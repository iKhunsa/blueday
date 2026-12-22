// Efectos y melodía generados con WebAudio: sin archivos que descargar.

let contexto: AudioContext | null = null;

// Solo se crea tras un gesto del usuario (lo exigen los navegadores).
function audio(): AudioContext {
  contexto ??= new AudioContext();
  if (contexto.state === "suspended") void contexto.resume();
  return contexto;
}

// Todo el sonido del juego pasa por aquí, para poder callarlo de una vez.
let maestro: GainNode | null = null;
let callado = false;
const grabaciones = new Set<HTMLAudioElement>();

function salida(): GainNode {
  if (!maestro) {
    maestro = audio().createGain();
    maestro.gain.value = callado ? 0 : 1;
    maestro.connect(audio().destination);
  }
  return maestro;
}

export const estaCallado = () => callado;

export function silenciar(si: boolean) {
  callado = si;
  if (maestro) maestro.gain.value = si ? 0 : 1;
  grabaciones.forEach((a) => (a.muted = si));
}

/** Volumen según la distancia a lo que suena: pleno al lado, casi nada al otro extremo. */
export const porDistancia = (d: number) => Math.max(0.03, 1 / (1 + (Math.max(0, d - 1.2) / 1.8) ** 2));

function nota(frecuencia: number, inicio: number, duracion: number, volumen: number, onda: OscillatorType = "sine") {
  const ctx = audio();
  const oscilador = ctx.createOscillator();
  const ganancia = ctx.createGain();
  const t = ctx.currentTime + inicio;
  oscilador.type = onda;
  oscilador.frequency.value = frecuencia;
  ganancia.gain.setValueAtTime(volumen, t);
  ganancia.gain.exponentialRampToValueAtTime(0.001, t + duracion);
  oscilador.connect(ganancia).connect(salida());
  oscilador.start(t);
  oscilador.stop(t + duracion);
  return oscilador;
}

export function campanita() {
  const base = 880 + Math.random() * 440;
  nota(base, 0, 0.25, 0.08);
  nota(base * 1.5, 0.05, 0.3, 0.05);
}

/** Reproduce una grabación de public/sonidos. */
function grabacion(nombre: string, volumen: number) {
  const a = new Audio(`/sonidos/${nombre}.mp3`);
  a.volume = volumen;
  a.muted = callado;
  grabaciones.add(a);
  a.onended = a.onpause = () => void grabaciones.delete(a);
  void a.play().catch(() => {});
  return a;
}

export function ronroneo() {
  const a = grabacion("ronroneo", 0.9);
  window.setTimeout(() => a.pause(), 5000);
}

/** El fuego en bucle. El volumen se ajusta según lo cerca que se esté. */
export function chimenea() {
  const a = grabacion("chimenea", 0);
  a.loop = true;
  return {
    volumen: (v: number) => (a.volume = Math.max(0, Math.min(1, v))),
    parar: () => a.pause(),
  };
}

/** Una ráfaga corta de ruido filtrado, con entrada suave para que no chasquee. */
function ruidoSeco(corte: number, duracion: number, volumen: number, inicio = 0, tipo: BiquadFilterType = "lowpass") {
  const ctx = audio();
  const bufer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duracion), ctx.sampleRate);
  const datos = bufer.getChannelData(0);
  const ataque = ctx.sampleRate * 0.008;
  for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * Math.min(1, i / ataque) * (1 - i / datos.length) ** 3;
  const fuente = ctx.createBufferSource();
  const filtro = ctx.createBiquadFilter();
  const ganancia = ctx.createGain();
  fuente.buffer = bufer;
  filtro.type = tipo;
  filtro.frequency.value = corte;
  ganancia.gain.value = volumen;
  fuente.connect(filtro).connect(ganancia).connect(salida());
  fuente.start(ctx.currentTime + inicio);
}

const entre = (a: number, b: number) => a + Math.random() * (b - a);
let pie = 0;

/**
 * Pisada en calcetines sobre madera: talón sordo, suela que roza y, de vez en
 * cuando, una tabla que cruje. Ninguna suena igual que la anterior.
 */
export function paso() {
  pie = 1 - pie;
  const fuerza = entre(0.7, 1.1);
  ruidoSeco(entre(170, 260) + pie * 30, entre(0.1, 0.15), 0.11 * fuerza);
  ruidoSeco(entre(700, 1300), entre(0.07, 0.12), 0.016 * fuerza, entre(0.035, 0.07), "bandpass");
  if (Math.random() < 0.12) {
    const tono = entre(150, 230);
    nota(tono, 0.05, 0.16, 0.006, "triangle");
    nota(tono * 1.07, 0.1, 0.14, 0.004, "triangle");
  }
}

export const salto = () => ruidoSeco(800, 0.12, 0.05, 0, "bandpass");
export const aterrizaje = () => {
  ruidoSeco(190, 0.2, 0.22);
  ruidoSeco(900, 0.1, 0.03, 0.02, "bandpass");
};
export const sentarse = () => ruidoSeco(500, 0.4, 0.09);
export const interruptorClic = () => ruidoSeco(3200, 0.04, 0.14);

/** El casete entra: deslizamiento y dos golpes del mecanismo. */
export function casetera() {
  ruidoSeco(1600, 0.45, 0.12);
  ruidoSeco(700, 0.09, 0.22, 0.55);
  ruidoSeco(2600, 0.05, 0.14, 0.72);
}

/** Sorbo: unas burbujas que suben. */
export function sorbo() {
  for (let i = 0; i < 9; i++) nota(230 + i * 34 + Math.random() * 60, 0.45 + i * 0.07, 0.07, 0.05, "triangle");
}

export function golpecito() {
  nota(260, 0, 0.15, 0.08, "triangle");
}

export function brillo() {
  [0, 4, 7, 12].forEach((s, i) => nota(988 * 2 ** (s / 12), i * 0.08, 0.3, 0.06));
}

// Estribillo de "Jingle Bells" (dominio público): [semitonos sobre do, tiempos].
const ESTRIBILLO: [number, number][] = [
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5],
  [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2],
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5],
  [7, 1], [7, 1], [5, 1], [2, 1], [0, 4],
];
const TIEMPO = 0.22;

/** Toca la melodía en bucle; devuelve cómo detenerla. */
export function melodia(): () => void {
  let sonando: OscillatorNode[] = [];
  let repetir = 0;
  const tocar = () => {
    let t = 0.05;
    sonando = ESTRIBILLO.map(([semitono, tiempos]) => {
      const oscilador = nota(523.25 * 2 ** (semitono / 12), t, tiempos * TIEMPO * 1.4, 0.04, "triangle");
      t += tiempos * TIEMPO;
      return oscilador;
    });
    repetir = window.setTimeout(tocar, (t + 2) * 1000);
  };
  tocar();
  return () => {
    window.clearTimeout(repetir);
    sonando.forEach((o) => o.stop());
  };
}
