"use client";

import { useState } from "react";
import { regaloDeVisita } from "@/lib/arbol/acciones";
import { CINE_INICIAL } from "@/lib/arbol/cine";
import Casetes from "./Casetes";
import Cine from "./Cine";
import Editor from "./Editor";
import Entrada from "./Entrada";
import Recorrido from "./Recorrido";
import { useArbol, type Conexion } from "./useArbol";

const AVISOS: Record<Conexion, string> = {
  cargando: "Trayendo el árbol…",
  "sin-sesion": "",
  guardado: "Guardado",
  pendiente: "Guardando…",
  error: "Sin conexión: se reintentará",
};

export default function PaginaArbol() {
  const arbol = useArbol();
  const { estado, conexion } = arbol;
  const [recorriendo, setRecorriendo] = useState(false);
  const listo = conexion !== "sin-sesion" && conexion !== "cargando";
  const cine = estado.cine ?? CINE_INICIAL;
  const [casetes, setCasetes] = useState(false);
  /** Casete cuya pantalla cerré yo; la película sigue para los demás. */
  const [oculta, setOculta] = useState<number | null>(null);
  const hayPelicula = listo && cine.puesta !== null;
  // Al entrar o recargar se ve el editor, aunque hubiera una cinta puesta.
  const [recibido, setRecibido] = useState(false);
  if (listo && !recibido) {
    setRecibido(true);
    setOculta(cine.puesta);
  }
  if (cine.puesta === null && oculta !== null) setOculta(null);

  const meterCinta = (n: 0 | 1) => {
    if (!cine.cintas[n].url) return setCasetes(true);
    setOculta(null);
    arbol.emitir({ puesta: n, play: false, pos: 0 });
  };

  return (
      <main className="pagina-arbol">
        {conexion === "sin-sesion" ? (
          <Entrada alEntrar={arbol.sincronizar} />
        ) : !listo ? (
          <p role="status" className="nota grid h-full place-items-center">{AVISOS.cargando}</p>
        ) : recorriendo ? (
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
        ) : (
          <Editor
            {...arbol}
            aviso={AVISOS[conexion]}
            hayPelicula={hayPelicula}
            // Puesta desde otro aparato, o desde antes de recargar: se ofrece verla.
            enCartel={hayPelicula && oculta === cine.puesta ? cine.cintas[cine.puesta!].titulo : null}
            alRecorrer={() => setRecorriendo(true)}
            alPelicula={() => (hayPelicula ? setOculta(null) : setCasetes(true))}
          />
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
            alPresencia={arbol.presencia}
            alOcultar={() => setOculta(cine.puesta)}
          />
        )}
      </main>
  );
}
