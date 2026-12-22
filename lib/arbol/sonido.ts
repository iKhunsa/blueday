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

/** Reproduce una grabación de public/sonidos; `velocidad` cambia también el tono. */
function grabacion(nombre: string, volumen: number, retraso = 0, velocidad = 1) {
  const a = new Audio(`/sonidos/${nombre}.mp3`);
  a.volume = Math.min(1, volumen);
  a.muted = callado;
  a.preservesPitch = false;
  a.playbackRate = velocidad;
  grabaciones.add(a);
  a.onended = a.onpause = () => void grabaciones.delete(a);
  const sonar = () => void a.play().catch(() => {});
  if (retraso) window.setTimeout(sonar, retraso * 1000);
  else sonar();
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
let ultimoPaso = 0;

/** Pisada sobre madera: una de seis grabaciones, nunca dos veces la misma seguida. */
export function paso() {
  ultimoPaso = (ultimoPaso + 1 + Math.floor(Math.random() * 5)) % 6;
  grabacion(`paso${ultimoPaso + 1}`, entre(0.128, 0.192), 0, entre(0.93, 1.07));
}

export const salto = () => void grabacion("cloth3", 0.18, 0, 1.1);
export const aterrizaje = () => {
  grabacion("paso2", 0.5, 0, 0.75);
  grabacion("paso5", 0.3, 0.06, 0.8);
};

/** Sentarse: un cojín mullido que se hunde. */
export const sentarse = () => void grabacion("sofa", 0.55);
export const interruptorClic = () => ruidoSeco(3200, 0.04, 0.14);

/** El casete entra: deslizamiento y dos golpes del mecanismo. */
export function casetera() {
  ruidoSeco(1600, 0.45, 0.12);
  ruidoSeco(700, 0.09, 0.22, 0.55);
  ruidoSeco(2600, 0.05, 0.14, 0.72);
}

/** Sorbo corto y tragos: solo aire y líquido, sin notas. */
export function sorbo() {
  for (let i = 0; i < 7; i++) ruidoSeco(1100 + i * 140, 0.09, 0.05, i * 0.055, "bandpass");
  ruidoSeco(320, 0.12, 0.09, 0.62);
  ruidoSeco(300, 0.12, 0.07, 0.9);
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

// ---- sorpresas ----

/** "¡Jo, jo, jo!": tres sílabas graves que bajan. */
export function jojojo() {
  [0, 0.42, 0.84].forEach((t, i) => {
    nota(165 - i * 12, t, 0.3, 0.09, "sawtooth");
    nota(330 - i * 24, t, 0.22, 0.035, "triangle");
    ruidoSeco(900, 0.09, 0.05, t, "bandpass");
  });
}

export function cascabeles() {
  for (let i = 0; i < 14; i++) nota(1600 + Math.random() * 900, i * 0.09, 0.14, 0.022);
}

/** El leño cae al fuego: golpe de madera, crujido y chisporroteo grabado. */
export function lena() {
  grabacion("dropLeather", 0.4, 0, 0.7);
  grabacion("creak2", 0.22, 0.25, 0.75);
  grabacion("lena", 0.9, 0.35);
  grabacion("lena", 0.45, 3.2, 0.92);
}

export function estallido() {
  ruidoSeco(1500, 0.14, 0.22);
  [0, 4, 7, 12, 16].forEach((s, i) => nota(784 * 2 ** (s / 12), 0.08 + i * 0.07, 0.35, 0.04, "triangle"));
}

export function crac() {
  ruidoSeco(3000, 0.05, 0.35, 0, "bandpass");
  ruidoSeco(1200, 0.08, 0.2, 0.04);
}

/** Toque de tambor y corneta del cascanueces. */
export function marcha() {
  [0, 0, 7, 7, 12].forEach((s, i) => {
    nota(392 * 2 ** (s / 12), i * 0.14, 0.13, 0.04, "square");
    ruidoSeco(1800, 0.05, 0.08, i * 0.14, "bandpass");
  });
}

export const madera = () => {
  nota(190, 0, 0.12, 0.05, "triangle");
  nota(150, 0.18, 0.12, 0.035, "triangle");
};

export const tela = () => ruidoSeco(1100, 0.28, 0.07, 0, "bandpass");

/** Golpe de mazo sobre el cincel, con su viruta. */
export function tallar() {
  ruidoSeco(1900 + Math.random() * 700, 0.05, 0.2, 0, "bandpass");
  nota(210 + Math.random() * 60, 0, 0.09, 0.035, "triangle");
  ruidoSeco(3600, 0.11, 0.035, 0.05, "bandpass");
}

/** Una hoja al pasar. */
export const pagina = () => {
  ruidoSeco(2600, 0.22, 0.05, 0, "bandpass");
  ruidoSeco(1400, 0.16, 0.035, 0.08, "bandpass");
};

/** Brisa de invierno en bucle, para cuando hay una ventana abierta. */
export function brisa() {
  const ctx = audio();
  const bufer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const datos = bufer.getChannelData(0);
  for (let i = 0, previo = 0; i < datos.length; i++) {
    previo = previo * 0.97 + (Math.random() * 2 - 1) * 0.03;
    datos[i] = previo * 6;
  }
  const fuente = ctx.createBufferSource();
  const filtro = ctx.createBiquadFilter();
  const ganancia = ctx.createGain();
  const rafaga = ctx.createOscillator(), alcance = ctx.createGain();
  fuente.buffer = bufer;
  fuente.loop = true;
  filtro.type = "bandpass";
  filtro.frequency.value = 480;
  filtro.Q.value = 0.8;
  // El silbido sube y baja despacio.
  rafaga.frequency.value = 0.13;
  alcance.gain.value = 190;
  rafaga.connect(alcance).connect(filtro.frequency);
  ganancia.gain.value = 0;
  fuente.connect(filtro).connect(ganancia).connect(salida());
  fuente.start();
  rafaga.start();
  return {
    volumen: (v: number) => ganancia.gain.setTargetAtTime(v, ctx.currentTime, 0.4),
    parar: () => {
      fuente.stop();
      rafaga.stop();
    },
  };
}

/** Tres golpes de nudillos en la puerta. */
export const toctoc = () => [0, 0.22, 0.44].forEach((t) => {
  ruidoSeco(520, 0.09, 0.4, t);
  nota(140, t, 0.08, 0.08, "triangle");
});

/** La puerta girando sobre sus bisagras. */
export function rechinar() {
  grabacion("creak1", 0.5, 0, 0.85);
  grabacion("creak2", 0.35, 0.55, 0.9);
}
