"use client";

// Vista de computadora: el árbol con todas las herramientas para decorarlo.
import { useEffect, useRef, useState } from "react";
import {
  colgarPieza, empezarDeNuevo, envolverArbol, nuevaFoto, nuevoTrazo, sorprender,
} from "@/lib/arbol/acciones";
import { esFoto, type Estado, type Operacion } from "@/lib/arbol/estado";
import { descargar, subirFoto } from "@/lib/arbol/imagen";
import { brillo, campanita, golpecito, melodia } from "@/lib/arbol/sonido";
import Caja, { ELECCION_INICIAL, piezaDe, pincelDe, type Pestana } from "./Caja";
import Escenario, { type ControlEscenario, type Seleccion } from "./Escenario";
import VistaFoto from "./VistaFoto";

type Props = {
  estado: Estado;
  cambiar: (ops: Operacion[]) => void;
  deshacer: () => void;
  puedeDeshacer: boolean;
};

export default function Editor({ estado, cambiar, deshacer, puedeDeshacer }: Props) {
  const [pestana, setPestana] = useState<Pestana>("esferas");
  const [eleccion, setEleccion] = useState(ELECCION_INICIAL);
  const [seleccion, setSeleccion] = useState<Seleccion>(null);
  const [fotoAbierta, setFotoAbierta] = useState<string | null>(null);
  const [sonido, setSonido] = useState(true);
  const [musica, setMusica] = useState(false);
  const escenario = useRef<ControlEscenario>(null);

  const pincel = pincelDe(pestana, eleccion);
  const foto = estado.fotos.find((f) => f.id === fotoAbierta);
  const elegida = piezaDe(pestana, eleccion);

  const sonar = (efecto: () => void) => {
    if (sonido) efecto();
  };
  const hacer = (ops: Operacion[], efecto: () => void = campanita) => {
    const hayLuces = ops.some((op) => op.t === "poner" && op.coleccion === "trazos" && "clase" in op.valor && op.valor.clase === "luz");
    cambiar(hayLuces ? [...ops, { t: "config", cambios: { encendido: true } }] : ops);
    sonar(efecto);
  };
  const quitarSeleccion = () => {
    if (!seleccion) return;
    hacer([{ t: "quitar", ...seleccion }], golpecito);
    setSeleccion(null);
  };

  const girar = () => {
    const item = estado.items.find((i) => i.id === seleccion?.id);
    if (item) hacer([{ t: "poner", coleccion: "items", valor: { ...item, giro: ((item.giro ?? 0) + 45) % 360 } }], golpecito);
  };
  const guardarFoto = async () => {
    try {
      descargar(await escenario.current!.capturar());
    } catch (error) {
      console.error(error);
      alert("No se pudo guardar la foto.");
    }
  };

  useEffect(() => (musica ? melodia() : undefined), [musica]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Delete" || e.key === "Backspace") quitarSeleccion();
      else if (e.key === "Escape") setSeleccion(null);
      else if (e.key === "z" && (e.ctrlKey || e.metaKey)) deshacer();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  });

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_22rem] gap-4">
      <div className="flex min-h-0 flex-col items-center gap-3">
        <div className="min-h-0 w-full flex-1">
          <Escenario
            ref={escenario}
            estado={estado}
            alAbrirFoto={(f) => setFotoAbierta(f.id)}
            edicion={{
              seleccion,
              pincel,
              alTocar: (punto, lado) => {
                if (seleccion) setSeleccion(null);
                else if (elegida) hacer(colgarPieza(estado, elegida, punto, lado));
              },
              alTocarPieza: (pieza) => setSeleccion({ coleccion: "items", id: pieza.id }),
              alTocarTrazo: (id) => setSeleccion({ coleccion: "trazos", id }),
              alMover: (pieza) =>
                hacer([{ t: "poner", coleccion: esFoto(pieza) ? "fotos" : "items", valor: pieza }], golpecito),
              alDibujar: (puntos, lado, apoyos) => pincel && hacer([nuevoTrazo(pincel.clase, pincel.estilo, puntos, lado, apoyos)]),
            }}
          />
        </div>

        <div role="toolbar" aria-label="Herramientas" className="no-imprimir flex flex-wrap justify-center gap-2">
          {seleccion?.coleccion === "items" && <button onClick={girar} className="boton-arbol">Girar</button>}
          {seleccion && <button onClick={quitarSeleccion} className="boton-arbol">Quitar</button>}
          <button onClick={deshacer} disabled={!puedeDeshacer} className="boton-arbol">Deshacer</button>
          <button onClick={() => hacer(sorprender(estado), brillo)} className="boton-arbol">Sorpréndeme</button>
          <button
            onClick={() => hacer([{ t: "config", cambios: { encendido: !estado.config.encendido } }], brillo)}
            aria-pressed={estado.config.encendido}
            className="boton-arbol"
          >
            Encender
          </button>
          <button
            onClick={() => hacer([{ t: "config", cambios: { luz: estado.config.luz === false } }], golpecito)}
            aria-pressed={estado.config.luz !== false}
            className="boton-arbol"
          >
            💡 Luz de la sala
          </button>
          <button onClick={() => hacer(empezarDeNuevo(estado), golpecito)} className="boton-arbol">Empezar de nuevo</button>
          <button onClick={guardarFoto} className="boton-arbol">Guardar foto</button>
          <button onClick={() => window.print()} className="boton-arbol">Imprimir</button>
          <button onClick={() => setSonido(!sonido)} aria-pressed={sonido} className="boton-arbol">Sonidos</button>
          <button onClick={() => setMusica(!musica)} aria-pressed={musica} className="boton-arbol">♫ Música</button>
        </div>
      </div>

      <div className="no-imprimir flex min-h-0 flex-col">
        <Caja
          pestana={pestana}
          alCambiarPestana={(p) => {
            setPestana(p);
            setSeleccion(null);
          }}
          eleccion={eleccion}
          alElegir={setEleccion}
          config={estado.config}
          alConfigurar={(cambios) => hacer([{ t: "config", cambios }])}
          alEnvolver={(modo, vueltas) => pincel && hacer(envolverArbol(pincel.clase, pincel.estilo, modo, vueltas), brillo)}
          cuantasFotos={estado.fotos.length}
          alSubirFoto={async (archivo, texto) => {
            const fotoId = await subirFoto(archivo);
            hacer([nuevaFoto(fotoId, texto, estado.fotos.length, escenario.current?.lado())], brillo);
          }}
        />
      </div>

      {foto && (
        <VistaFoto
          foto={foto}
          alCerrar={() => setFotoAbierta(null)}
          alQuitar={() => {
            hacer([{ t: "quitar", coleccion: "fotos", id: foto.id }], golpecito);
            setFotoAbierta(null);
          }}
        />
      )}
    </div>
  );
}
