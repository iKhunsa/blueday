"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import Cielo from "@/components/Cielo";
import { regaloDeVisita } from "@/lib/arbol/acciones";
import { CINE_INICIAL } from "@/lib/arbol/cine";
import Casetes from "./Casetes";
import Cine from "./Cine";
import BotonPantalla from "./BotonPantalla";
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
  const cine = estado.cine ?? CINE_INICIAL;
  const [casetes, setCasetes] = useState(false);
  /** Casete cuya pantalla cerré yo; la película sigue para los demás. */
  const [oculta, setOculta] = useState<number | null>(null);
  const hayPelicula = listo && cine.puesta !== null;
  if (cine.puesta === null && oculta !== null) setOculta(null);

  const meterCinta = (n: 0 | 1) => {
    if (!cine.cintas[n].url) return setCasetes(true);
    setOculta(null);
    arbol.emitir({ puesta: n, play: true, pos: 0 });
  };

  return (
    <>
      <Cielo navidad />
      <main className="pagina-arbol mx-auto flex h-dvh max-w-6xl flex-col gap-3 p-3 pt-[calc(env(safe-area-inset-top)+2rem)]">
        <header className="no-imprimir flex items-center justify-between gap-3">
          <Link href="/" className="boton-arbol">← Volver</Link>
          <h1 className="font-frase sr-only text-xl italic sm:not-sr-only sm:text-2xl">Nuestro árbol</h1>
          {listo && <button onClick={() => setRecorriendo(true)} className="boton-arbol">🚶 Recorrer</button>}
          {listo && <button onClick={() => (hayPelicula && oculta !== null ? setOculta(null) : setCasetes(true))} className="boton-arbol">
            {hayPelicula && oculta !== null ? "📺 Ver película" : "📼 Casetes"}
          </button>}
          <BotonPantalla />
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
            alMeterCinta={meterCinta}
            alVerPelicula={() => setOculta(null)}
            alConfigurar={(cambios) => arbol.cambiar([{ t: "config", cambios }])}
            alRecibirRegalo={() => arbol.cambiar(regaloDeVisita(estado))}
            pausado={casetes || (hayPelicula && oculta !== cine.puesta)}
          />
        ) : escritorio ? (
          <Editor {...arbol} />
        ) : (
          <Visor estado={estado} />
        )}
        {casetes && (
          <Casetes cintas={cine.cintas} alGuardar={(cintas) => arbol.emitir({ cintas })} alCerrar={() => setCasetes(false)} />
        )}
        {hayPelicula && oculta !== cine.puesta && cine.cintas[cine.puesta!].url && (
          <Cine
            key={cine.cintas[cine.puesta!].url}
            sesion={cine}
            desfase={arbol.desfase.current}
            alCambiar={arbol.emitir}
            alOcultar={() => setOculta(cine.puesta)}
          />
        )}
      </main>
    </>
  );
}
