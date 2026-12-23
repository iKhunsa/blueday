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

/** El chillidito del peluche al apretarlo: dos «¡iii!» que suben. */
export function chillido() {
  [[0, 620, 1180, 0.16], [0.19, 760, 1560, 0.24]].forEach(([inicio, desde, hasta, dura]) => {
    const o = nota(desde, inicio, dura, 0.14, "triangle");
    const t = audio().currentTime + inicio;
    o.frequency.setValueAtTime(desde, t);
    o.frequency.exponentialRampToValueAtTime(hasta, t + dura * 0.55);
    o.frequency.exponentialRampToValueAtTime(hasta * 0.82, t + dura);
  });
  // Y el tintineo del corazón.
  [1319, 1661, 1976, 2637].forEach((f, i) => nota(f, 0.42 + i * 0.07, 0.5, 0.045));
}

/** La música de la fiesta; devuelve cómo apagarla poco a poco. */
export function musicaFiesta(): (segundos?: number) => void {
  const a = new Audio("/musica/adornen-los-salones.mp3");
  a.volume = 0.55;
  a.muted = callado;
  grabaciones.add(a);
  void a.play().catch(() => {});
  let bajando = 0;
  return (segundos = 1) => {
    // Ya se está apagando: no se vuelve a empezar.
    if (bajando) return;
    const paso = a.volume / (segundos * 20);
    bajando = window.setInterval(() => {
      a.volume = Math.max(0, a.volume - paso);
      if (a.volume > 0.001) return;
      window.clearInterval(bajando);
      a.pause();
      grabaciones.delete(a);
    }, 50);
  };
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
let pie = 0;

/** Pisada en calcetines sobre madera: talón sordo y suela que roza, sin notas. */
export function paso(volumen = 1) {
  pie = 1 - pie;
  const fuerza = entre(0.7, 1.1) * volumen;
  ruidoSeco(entre(170, 260) + pie * 30, entre(0.1, 0.15), 0.07 * fuerza);
  ruidoSeco(entre(700, 1300), entre(0.07, 0.12), 0.01 * fuerza, entre(0.035, 0.07), "bandpass");
}

// Saltar y caer suenan al mismo volumen que caminar.
export const salto = (volumen = 1) => ruidoSeco(800, 0.12, 0.03 * volumen, 0, "bandpass");
export const aterrizaje = (volumen = 1) => {
  ruidoSeco(190, 0.2, 0.07 * volumen);
  ruidoSeco(900, 0.1, 0.01 * volumen, 0.02, "bandpass");
};

/** Sentarse: un cojín mullido que se hunde. */
export const sentarse = () => void grabacion("sofa", 0.275);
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

// ---- sorpresas ----

/** "¡Jo, jo, jo!", grabado. */
export const jojojo = () => void grabacion("jojojo", 0.9);

export const cascabeles = (volumen = 0.5) => void grabacion("cascabeles", volumen);

/** El leño cae al fuego: golpe sordo y la madera estallando en las llamas. */
export function lena() {
  grabacion("dropLeather", 0.4, 0, 0.7);
  grabacion("estallidos", 1, 0.3);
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
  ruidoSeco(520, 0.09, 0.2, t);
  nota(140, t, 0.08, 0.04, "triangle");
});

export const abrirPuerta = () => void grabacion("puerta-abre", 0.3);
export const cerrarPuerta = () => void grabacion("puerta-cierra", 0.3);

/** El raspado de una cerilla y la llama que prende. */
export const cerilla = () => {
  ruidoSeco(4200, 0.16, 0.08, 0, "bandpass");
  ruidoSeco(1100, 0.35, 0.05, 0.14, "bandpass");
};
/** Un soplido corto. */
export const soplo = () => ruidoSeco(700, 0.25, 0.07, 0, "bandpass");

/** La música del baile de los duendes. */
export const musicaDuendes = () => void grabacion("duendes-baile", 0.32);

/** Las pisadas del bribón: pies grandes y blandos sobre la madera. */
export const pisadaLadron = () => {
  ruidoSeco(200, 0.14, 0.16);
  ruidoSeco(800, 0.07, 0.018, 0.02, "bandpass");
};
