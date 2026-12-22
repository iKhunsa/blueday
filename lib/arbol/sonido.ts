// Efectos y melodía generados con WebAudio: sin archivos que descargar.

let contexto: AudioContext | null = null;

// Solo se crea tras un gesto del usuario (lo exigen los navegadores).
function audio(): AudioContext {
  contexto ??= new AudioContext();
  if (contexto.state === "suspended") void contexto.resume();
  return contexto;
}

function nota(frecuencia: number, inicio: number, duracion: number, volumen: number, onda: OscillatorType = "sine") {
  const ctx = audio();
  const oscilador = ctx.createOscillator();
  const ganancia = ctx.createGain();
  const t = ctx.currentTime + inicio;
  oscilador.type = onda;
  oscilador.frequency.value = frecuencia;
  ganancia.gain.setValueAtTime(volumen, t);
  ganancia.gain.exponentialRampToValueAtTime(0.001, t + duracion);
  oscilador.connect(ganancia).connect(ctx.destination);
  oscilador.start(t);
  oscilador.stop(t + duracion);
  return oscilador;
}

export function campanita() {
  const base = 880 + Math.random() * 440;
  nota(base, 0, 0.25, 0.08);
  nota(base * 1.5, 0.05, 0.3, 0.05);
}

/** Ronroneo: pulsos graves y seguidos. */
export function ronroneo() {
  for (let i = 0; i < 70; i++) nota(52 + (i % 2) * 6, i * 0.055, 0.05, 0.09, "sawtooth");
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
