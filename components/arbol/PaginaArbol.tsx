"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import Cielo from "@/components/Cielo";
import Editor from "./Editor";
import Entrada from "./Entrada";
import Recorrido from "./Recorrido";
import { useArbol, type Conexion } from "./useArbol";
import Visor from "./Visor";

const ESCRITORIO = "(min-width: 900px)";

function useEsEscritorio() {
  return useSyncExternalStore(
    (avisar) => {
      const consulta = window.matchMedia(ESCRITORIO);
      consulta.addEventListener("change", avisar);
      return () => consulta.removeEventListener("change", avisar);
    },
    () => window.matchMedia(ESCRITORIO).matches,
    () => false,
  );
}

const AVISOS: Record<Conexion, string> = {
  cargando: "Trayendo el árbol…",
  "sin-sesion": "",
  guardado: "Guardado",
  pendiente: "Guardando…",
  error: "Sin conexión: se reintentará",
};

export default function PaginaArbol() {
  const arbol = useArbol();
  const escritorio = useEsEscritorio();
  const { estado, conexion } = arbol;
  const [recorriendo, setRecorriendo] = useState(false);
  const listo = conexion !== "sin-sesion" && conexion !== "cargando";

  return (
    <>
      <Cielo navidad />
      <main className="pagina-arbol mx-auto flex h-dvh max-w-6xl flex-col gap-3 p-3 pt-[calc(env(safe-area-inset-top)+2rem)]">
        <header className="no-imprimir flex items-center justify-between gap-3">
          <Link href="/" className="boton-arbol">← Volver</Link>
          <h1 className="font-frase sr-only text-xl italic sm:not-sr-only sm:text-2xl">Nuestro árbol</h1>
          {listo && <button onClick={() => setRecorriendo(true)} className="boton-arbol">🚶 Recorrer</button>}
          <p role="status" className="w-24 text-right text-xs text-[var(--texto-suave)]">{AVISOS[conexion]}</p>
        </header>
        {conexion === "sin-sesion" ? (
          <Entrada alEntrar={arbol.sincronizar} />
        ) : !listo ? null : recorriendo ? (
          // El editor se desmonta mientras tanto: un solo lienzo 3D a la vez.
          <Recorrido
            estado={estado}
            alSalir={() => setRecorriendo(false)}
            alPulsarLuz={() => arbol.cambiar([{ t: "config", cambios: { luz: estado.config.luz === false } }])}
          />
        ) : escritorio ? (
          <Editor {...arbol} />
        ) : (
          <Visor estado={estado} />
        )}
      </main>
    </>
  );
}
