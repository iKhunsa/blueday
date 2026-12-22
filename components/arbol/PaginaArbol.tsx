"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import Cielo from "@/components/Cielo";
import Editor from "./Editor";
import Entrada from "./Entrada";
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

  return (
    <>
      <Cielo navidad />
      <main className="pagina-arbol mx-auto flex h-dvh max-w-6xl flex-col gap-3 p-3 pt-[calc(env(safe-area-inset-top)+2rem)]">
        <header className="no-imprimir flex items-center justify-between gap-3">
          <Link href="/" className="boton-arbol">← Volver</Link>
          <h1 className="font-frase text-xl italic sm:text-2xl">Nuestro árbol</h1>
          <p role="status" className="w-24 text-right text-xs text-[var(--texto-suave)]">{AVISOS[conexion]}</p>
        </header>
        {conexion === "sin-sesion" ? (
          <Entrada alEntrar={arbol.sincronizar} />
        ) : conexion === "cargando" ? null : escritorio ? (
          <Editor {...arbol} />
        ) : (
          <Visor estado={estado} />
        )}
      </main>
    </>
  );
}
