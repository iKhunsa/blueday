"use client";

// La película a pantalla completa. El estado compartido dice qué casete está
// puesto y por dónde va; cada navegador se ajusta a eso.
import { ponerOk } from "./reproductorOk";
import { useEffect, useRef, useState } from "react";
import { idOk, idYouTube, posicion, presentes, type Cine as Sesion } from "@/lib/arbol/cine";

/** Lo mínimo que se le pide a un reproductor, sea <video> o YouTube. */
type Reproductor = {
  tiempo: () => number;
  duracion: () => number;
  irA: (s: number) => void;
  andando: () => boolean;
  cargando: () => boolean;
  reproducir: () => Promise<void> | void;
  pausar: () => void;
  silenciar: (si: boolean) => void;
};

type YT = {
  getCurrentTime(): number; getDuration(): number; seekTo(s: number, ya: boolean): void; getPlayerState(): number;
  playVideo(): void; pauseVideo(): void; mute(): void; unMute(): void; destroy(): void;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opciones: object) => YT };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiYouTube: Promise<void> | null = null;
const cargarYouTube = () =>
  (apiYouTube ??= new Promise((listo, fallo) => {
    if (window.YT?.Player) return listo();
    window.onYouTubeIframeAPIReady = () => listo();
    const guion = document.createElement("script");
    guion.src = "https://www.youtube.com/iframe_api";
    guion.onerror = fallo;
    document.head.append(guion);
  }));

function deVideo(v: HTMLVideoElement): Reproductor {
  return {
    tiempo: () => v.currentTime,
    duracion: () => v.duration || 0,
    irA: (s) => (v.currentTime = s),
    andando: () => !v.paused,
    cargando: () => v.readyState < 3,
    reproducir: () => v.play(),
    pausar: () => v.pause(),
    silenciar: (si) => (v.muted = si),
  };
}

const deYouTube = (p: YT): Reproductor => ({
  tiempo: () => p.getCurrentTime(),
  duracion: () => p.getDuration(),
  irA: (s) => p.seekTo(s, true),
  andando: () => p.getPlayerState() === 1 || p.getPlayerState() === 3,
  cargando: () => p.getPlayerState() === 3,
  reproducir: () => p.playVideo(),
  pausar: () => p.pauseVideo(),
  silenciar: (si) => (si ? p.mute() : p.unMute()),
});

const reloj = (s: number) => {
  const [h, m, seg] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)];
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(seg).padStart(2, "0")}`;
};

type Props = {
  sesion: Sesion;
  /** Diferencia entre el reloj del servidor y el de este equipo, en ms. */
  desfase: number;
  alCambiar: (cambios: Partial<Sesion>) => void;
  alPresencia: (id: string, esta: boolean) => void;
  alOcultar: () => void;
};

/** Segundos de diferencia a partir de los que se salta. */
const TOLERANCIA = 1.2;

export default function Cine({ sesion, desfase, alCambiar, alPresencia, alOcultar }: Props) {
  const cinta = sesion.cintas[sesion.puesta!];
  const youtube = idYouTube(cinta.url);
  const ok = idOk(cinta.url);
  const dialogo = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hueco = useRef<HTMLDivElement>(null);
  const reproductor = useRef<Reproductor | null>(null);
  const vivo = useRef({ sesion, desfase });
  const [marcha, setMarcha] = useState({ tiempo: 0, duracion: 0 });
  const [mudo, setMudo] = useState(false);
  const [fallo, setFallo] = useState(false);
  /** Segundos que faltan para arrancar juntos. */
  const [cuenta, setCuenta] = useState(0);
  const [yo] = useState(() => Math.random().toString(36).slice(2));

  useEffect(() => {
    vivo.current = { sesion, desfase };
  }, [sesion, desfase]);
  useEffect(() => dialogo.current?.showModal(), []);
  useEffect(() => {
    alPresencia(yo, true);
    const latido = window.setInterval(() => alPresencia(yo, true), 60_000);
    return () => {
      window.clearInterval(latido);
      alPresencia(yo, false);
    };
  }, [alPresencia, yo]);

  useEffect(() => {
    if (ok) {
      const { sesion: s, desfase: d } = vivo.current;
      const suyo = ponerOk(hueco.current!, ok, posicion(s, Date.now() + d));
      reproductor.current = suyo;
      return () => {
        reproductor.current = null;
        suyo.quitar();
      };
    }
    if (!youtube) {
      reproductor.current = deVideo(video.current!);
      return () => void (reproductor.current = null);
    }
    let jugador: YT | null = null;
    let cancelado = false;
    // YouTube sustituye el nodo que se le da: va uno propio, fuera del control de React.
    const nodo = document.createElement("div");
    hueco.current!.append(nodo);
    cargarYouTube()
      .then(() => {
        if (cancelado) return;
        jugador = new window.YT!.Player(nodo, {
          videoId: youtube, width: "100%", height: "100%",
          playerVars: { controls: 0, rel: 0, playsinline: 1, disablekb: 1 },
          events: { onReady: () => (reproductor.current = deYouTube(jugador!)), onError: () => setFallo(true) },
        });
      })
      .catch(() => setFallo(true));
    return () => {
      cancelado = true;
      reproductor.current = null;
      jugador?.destroy();
      hueco.current?.replaceChildren();
    };
  }, [ok, youtube, cinta.url]);

  useEffect(() => {
    let parado = 0;
    // Cada salto tarda en cargar: se aprende cuánto y se apunta por delante.
    let adelanto = 0, saltado = 0, comprobar = false;
    const ajustar = () => {
      const r = reproductor.current;
      if (!r) return;
      const { sesion: s, desfase: d } = vivo.current;
      const ahora = Date.now() + d;
      const falta = s.play ? Math.max(0, s.desde - ahora) : 0;
      setCuenta(Math.ceil(falta / 1000));
      setMarcha({ tiempo: r.tiempo(), duracion: r.duracion() });
      if (!s.play || falta > 0) {
        parado = 0;
        if (r.andando()) r.pausar();
        if (!r.cargando() && Math.abs(r.tiempo() - s.pos) > TOLERANCIA) r.irA(s.pos);
        return;
      }
      const objetivo = posicion(s, ahora);
      if (!r.cargando() && ahora - saltado > 4000) {
        const error = objetivo - r.tiempo();
        if (comprobar) adelanto = Math.min(6, Math.max(0, adelanto + error));
        comprobar = false;
        if (Math.abs(error) > TOLERANCIA && objetivo < (r.duracion() || Infinity)) {
          r.irA(objetivo + adelanto);
          saltado = ahora;
          comprobar = true;
        }
      }
      if (r.andando()) return void (parado = 0);
      // El navegador no deja arrancar con sonido sin un toque: se arranca en silencio.
      if (++parado === 8) {
        r.silenciar(true);
        setMudo(true);
      }
      Promise.resolve(r.reproducir()).catch(() => {});
    };
    const intervalo = window.setInterval(ajustar, 500);
    return () => window.clearInterval(intervalo);
  }, []);

  const ahora = () => posicion(sesion, Date.now() + desfase);
  const saltar = (s: number) => {
    const destino = Math.max(0, s);
    reproductor.current?.irA(destino);
    alCambiar({ pos: destino, play: sesion.play });
  };

  const juntos = presentes(sesion, Date.now() + desfase);
  const empezar = () => alCambiar({ play: true, pos: sesion.pos });

  return (
    <dialog ref={dialogo} aria-label={`Viendo ${cinta.titulo}`}
      onClose={() => {
        // Si uno se va, se para para los dos y se retoma juntos.
        if (sesion.play) alCambiar({ play: false, pos: ahora() });
        alOcultar();
      }}
      className="m-0 flex h-dvh max-h-none w-screen max-w-none flex-col border-0 bg-black p-0 text-[var(--texto)]">
      <div className="relative min-h-0 flex-1">
        {ok
          // Admite toques, para poder saltar sus anuncios.
          ? <div ref={hueco} className="h-full w-full" />
          : youtube
          ? <div ref={hueco} className="pointer-events-none h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />
          : <video ref={video} src={cinta.url} playsInline preload="auto" onError={() => setFallo(true)} className="h-full w-full object-contain" />}
        {fallo && (
          <p role="alert" className="absolute inset-0 grid place-items-center p-8 text-center">
            No se pudo abrir este video. Revisa que el enlace sea público y de un formato que el navegador lea (MP4 o WebM).
          </p>
        )}
        {!sesion.play && !fallo && (
          <div role="status" className="sala-espera">
            <p>{juntos < 2 ? "Esperando espectadores" : sesion.pos ? "En pausa" : "Ya están los dos"} · {Math.min(juntos, 2)} de 2</p>
            <button className="boton-arbol" disabled={juntos < 2} onClick={empezar}>▶ {sesion.pos ? "Seguir" : "Empezar"} juntos</button>
            {juntos < 2 && <button className="boton-arbol" onClick={empezar}>Sin esperar</button>}
          </div>
        )}
        {cuenta > 0 && <p role="status" className="sala-espera">Empieza en {cuenta}…</p>}
        {mudo && (
          <button className="boton-arbol absolute left-1/2 top-6 -translate-x-1/2"
            onClick={() => {
              reproductor.current?.silenciar(false);
              void reproductor.current?.reproducir();
              setMudo(false);
            }}>
            🔊 Activar sonido
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <input type="range" aria-label="Posición" min={0} max={Math.max(1, marcha.duracion)} step={1}
          value={Math.min(marcha.tiempo, marcha.duracion)} onChange={(e) => saltar(Number(e.target.value))} className="w-full" />
        <span className="w-28 text-center text-xs tabular-nums">{reloj(marcha.tiempo)} / {reloj(marcha.duracion)}</span>
        <button className="boton-arbol" onClick={() => saltar(ahora() - 10)}>−10 s</button>
        {sesion.play && <button className="boton-arbol" onClick={() => alCambiar({ play: false, pos: ahora() })}>⏸ Pausa</button>}
        <button className="boton-arbol" onClick={() => saltar(ahora() + 10)}>+10 s</button>
        <button className="boton-arbol" onClick={() => void document.documentElement.requestFullscreen?.()}>⛶ Pantalla completa</button>
        <button className="boton-arbol" onClick={() => alCambiar({ puesta: null, play: false, pos: 0 })}>⏏ Sacar casete</button>
        <button className="boton-arbol" onClick={() => dialogo.current?.close()}>Volver a la sala</button>
      </div>
    </dialog>
  );
}
