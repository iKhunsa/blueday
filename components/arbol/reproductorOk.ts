// El reproductor de ok.ru incrustado. Obedece órdenes {action} y va avisando de
// por dónde va, así que se sincroniza como cualquier otro.

export function ponerOk(hueco: HTMLElement, id: string, desde: number) {
  const marco = document.createElement("iframe");
  marco.allow = "autoplay; fullscreen";
  marco.allowFullscreen = true;
  marco.className = "h-full w-full border-0";
  marco.title = "Película";
  let tiempo = desde, duracion = 0, andando = false, ultimo = 0;

  const alAviso = (e: MessageEvent) => {
    if (e.source !== marco.contentWindow || !e.data) return;
    try {
      // Llegan como objetos; sus estadísticas, como texto.
      const aviso: { event?: string; time?: number; duration?: number } = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      if (aviso.event === "started" || aviso.event === "resumed") andando = true;
      if (aviso.event === "paused") andando = false;
      if (aviso.event === "timeupdate" && typeof aviso.time === "number") {
        tiempo = aviso.time;
        duracion = aviso.duration || duracion;
        ultimo = Date.now();
      }
    } catch {
      // Mensajes de sus estadísticas, que no son para nosotros.
    }
  };
  window.addEventListener("message", alAviso);
  // Empieza a mandar sus avisos cuando se le saluda, y tarda en estar listo.
  const saludo = window.setInterval(() => {
    if (!ultimo) marco.contentWindow?.postMessage({ method: "init" }, "*");
  }, 1500);
  const orden = (action: string, datos?: { time: number }) =>
    marco.contentWindow?.postMessage({ action, ...datos }, "https://ok.ru");

  marco.src = `https://ok.ru/videoembed/${id}?autoplay=1&fromTime=${Math.floor(desde)}`;
  hueco.append(marco);
  return {
    tiempo: () => tiempo,
    duracion: () => duracion,
    irA(s: number) {
      tiempo = s;
      orden("seek", { time: s });
    },
    andando: () => andando,
    // En pausa no avisa: solo está cargando si debería avanzar y no avanza.
    cargando: () => !ultimo || (andando && Date.now() - ultimo > 1500),
    reproducir: () => void orden("play"),
    pausar: () => void orden("pause"),
    silenciar: (si: boolean) => void orden(si ? "mute" : "unmute"),
    quitar() {
      window.clearInterval(saludo);
      window.removeEventListener("message", alAviso);
      marco.remove();
    },
  };
}
