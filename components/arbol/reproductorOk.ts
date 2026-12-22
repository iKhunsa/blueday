// El reproductor de ok.ru, incrustado tal cual: se maneja con sus propios
// controles. Solo se le dice en qué segundo empezar y se le pregunta por dónde va.

export function ponerOk(hueco: HTMLElement, id: string, desde: number) {
  const marco = document.createElement("iframe");
  marco.allow = "autoplay; fullscreen";
  marco.allowFullscreen = true;
  marco.className = "h-full w-full border-0";
  marco.title = "Película";
  let tiempo = desde, avisando = false;

  const alAviso = (e: MessageEvent) => {
    if (e.source !== marco.contentWindow || typeof e.data !== "string") return;
    try {
      const aviso: { event?: string; time?: number } = JSON.parse(e.data);
      if (aviso.event === "timeupdate" && typeof aviso.time === "number") {
        tiempo = aviso.time;
        avisando = true;
      }
    } catch {
      // Mensajes de sus estadísticas, que no son para nosotros.
    }
  };
  window.addEventListener("message", alAviso);
  // Empieza a mandar sus avisos cuando se le saluda, y tarda en estar listo.
  const saludo = window.setInterval(() => {
    if (!avisando) marco.contentWindow?.postMessage({ method: "init" }, "*");
  }, 1500);

  marco.src = `https://ok.ru/videoembed/${id}?autoplay=1&fromTime=${Math.floor(desde)}`;
  hueco.append(marco);
  return {
    tiempo: () => tiempo,
    quitar() {
      window.clearInterval(saludo);
      window.removeEventListener("message", alAviso);
      marco.remove();
    },
  };
}
