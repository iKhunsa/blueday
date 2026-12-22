"use client";

import { useSyncExternalStore } from "react";

const escuchar = (avisar: () => void) => {
  document.addEventListener("fullscreenchange", avisar);
  return () => document.removeEventListener("fullscreenchange", avisar);
};

/** Entra y sale de pantalla completa. Donde el navegador no la permite (iPhone), no sale. */
export default function BotonPantalla({ className = "" }: { className?: string }) {
  const completa = useSyncExternalStore(escuchar, () => Boolean(document.fullscreenElement), () => false);
  const disponible = useSyncExternalStore(escuchar, () => document.fullscreenEnabled, () => false);
  if (!disponible) return null;
  return (
    <button className={`boton-arbol ${className}`} aria-pressed={completa}
      onClick={() => void (completa ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
      {completa ? "⤡ Salir de pantalla completa" : "⛶ Pantalla completa"}
    </button>
  );
}
