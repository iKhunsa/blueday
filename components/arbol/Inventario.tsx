"use client";

// El panel derecho: lo que se puede poner según la categoría elegida.
import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import { ImagePlus, Orbit, Rows3 } from "lucide-react";
import { MEZCLA, type ModoEnvolver } from "@/lib/arbol/acciones";
import { ANIMACIONES, NOMBRES_ANIMACION, NOMBRES_RITMO, RITMOS } from "@/lib/arbol/animacion";
import {
  CLASICOS, ESFERAS, FALDAS, FORMAS, GUIRNALDAS, LIMITES, LUCES, PUNTAS, REGALOS, TAMANOS,
  type Config, type Trazo,
} from "@/lib/arbol/estado";
import { GUIRNALDA_MODELOS, muestraDe } from "@/lib/arbol/voxel/guirnaldas";
import { ESTILOS_FALDA, ESTILOS_LUZ, NOMBRES_FORMA, NOMBRES_PIEZA, NOMBRES_TAMANO, modeloDe } from "@/lib/arbol/voxel/modelos";
import { siluetaDe } from "@/lib/arbol/voxel/silueta";
import { miniatura } from "./motor/miniaturas";

export const PESTANAS = {
  esferas: "Esferas",
  clasicos: "Clásicos",
  puntas: "Puntas",
  regalos: "Regalos",
  luces: "Luces",
  guirnaldas: "Guirnaldas",
  arbol: "Árbol",
  fotos: "Fotos",
} as const;
export type Pestana = keyof typeof PESTANAS;

export type Eleccion = Record<"esferas" | "clasicos" | "regalos" | "luces" | "guirnaldas", string>;
export const ELECCION_INICIAL: Eleccion = {
  esferas: MEZCLA,
  clasicos: "baston",
  regalos: "regalo-rojo",
  luces: "multicolor",
  guirnaldas: "oropel-oro",
};

/** Lo que dibuja el dedo en la categoría abierta, si es que dibuja. */
export function pincelDe(pestana: Pestana, eleccion: Eleccion): { clase: Trazo["clase"]; estilo: string } | null {
  if (pestana === "luces") return { clase: "luz", estilo: eleccion.luces };
  if (pestana === "guirnaldas") return { clase: "guirnalda", estilo: eleccion.guirnaldas };
  return null;
}

/** La pieza que se cuelga al tocar el árbol, según la categoría abierta. */
export const piezaDe = (pestana: Pestana, eleccion: Eleccion) =>
  pestana === "esferas" || pestana === "clasicos" || pestana === "regalos" ? eleccion[pestana] : null;

/** Se dibuja cuando el navegador tiene un hueco, para no frenar el panel. */
export function Miniatura({ clave, rejilla }: { clave: string; rejilla?: () => ReturnType<typeof muestraDe> }) {
  const [imagen, setImagen] = useState("");
  useEffect(() => {
    const turno = window.setTimeout(() => setImagen(miniatura(clave, rejilla ?? (() => modeloDe(clave).rejilla))), 0);
    return () => window.clearTimeout(turno);
  }, [clave, rejilla]);
  // eslint-disable-next-line @next/next/no-img-element
  return imagen ? <img src={imagen} alt="" className="miniatura" draggable={false} /> : <span className="miniatura" />;
}

const muestras = Object.fromEntries(GUIRNALDAS.map((k) => [k, () => muestraDe(k)]));
const siluetas = Object.fromEntries(FORMAS.map((k) => [k, () => siluetaDe(k)]));

const Puntos = ({ colores }: { colores: string[] }) => (
  <span className="muestra-luz" aria-hidden="true">
    {Array.from({ length: 5 }, (_, i) => <i key={i} style={{ background: colores[i % colores.length] }} />)}
  </span>
);

type Opcion = { clave: string; nombre: string; vista?: ReactNode; activa: boolean; elegir: () => void };

function Rejilla_({ titulo, opciones }: { titulo?: string; opciones: Opcion[] }) {
  const conVista = opciones.some((o) => o.vista);
  return (
    <section className="flex flex-col gap-2">
      {titulo && <h3 className="subtitulo">{titulo}</h3>}
      <div className={`grid gap-1 ${conVista ? "grid-cols-3" : "grid-cols-2"}`}>
        {opciones.map((o) => (
          <button key={o.clave} aria-pressed={o.activa} onClick={o.elegir} className={conVista ? "ficha" : "ficha ficha-texto"}>
            {o.vista}
            <span>{o.nombre}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

type Props = {
  pestana: Pestana;
  eleccion: Eleccion;
  alElegir: (eleccion: Eleccion) => void;
  config: Config;
  alConfigurar: (cambios: Partial<Config>) => void;
  alEnvolver: (modo: ModoEnvolver, vueltas: number) => void;
  cuantasFotos: number;
  alSubirFoto: (archivo: File, texto: string) => Promise<void>;
};

export default function Inventario(props: Props) {
  const { pestana, eleccion, config, alConfigurar } = props;
  const [vueltas, setVueltas] = useState(4);

  const elegibles = (grupo: keyof Eleccion, claves: readonly string[], datos: (k: string) => [string, ReactNode]) =>
    claves.map((clave): Opcion => {
      const [nombre, vista] = datos(clave);
      return { clave, nombre, vista, activa: eleccion[grupo] === clave, elegir: () => props.alElegir({ ...eleccion, [grupo]: clave }) };
    });
  const ajustes = <K extends keyof Config>(campo: K, valores: readonly Config[K][], nombre: (v: Config[K]) => string) =>
    valores.map((valor): Opcion => ({
      clave: String(valor), nombre: nombre(valor), activa: config[campo] === valor, elegir: () => alConfigurar({ [campo]: valor }),
    }));
  const pieza = (k: string): [string, ReactNode] => [NOMBRES_PIEZA[k], <Miniatura key={k} clave={k} />];

  const grupos: Record<Exclude<Pestana, "fotos">, () => { titulo?: string; opciones: Opcion[] }[]> = {
    esferas: () => [{
      opciones: [
        ...elegibles("esferas", [MEZCLA], () => ["Arcoíris", <span key="m" className="miniatura arcoiris" />]),
        ...elegibles("esferas", ESFERAS, pieza),
      ],
    }],
    clasicos: () => [{ opciones: elegibles("clasicos", CLASICOS, pieza) }],
    regalos: () => [{ opciones: elegibles("regalos", REGALOS, pieza) }],
    puntas: () => [{
      opciones: [null, ...PUNTAS].map((punta) => ({
        clave: punta ?? "ninguna",
        nombre: punta ? NOMBRES_PIEZA[punta] : "Sin punta",
        vista: punta ? <Miniatura clave={punta} /> : <span className="miniatura" />,
        activa: config.punta === punta,
        elegir: () => alConfigurar({ punta }),
      })),
    }],
    luces: () => [
      { titulo: "Color", opciones: elegibles("luces", LUCES, (k) => [ESTILOS_LUZ[k].nombre, <Puntos key={k} colores={ESTILOS_LUZ[k].colores} />]) },
      { titulo: "Cómo alumbran", opciones: ajustes("animacion", ANIMACIONES, (v) => NOMBRES_ANIMACION[v]) },
      { titulo: "Ritmo", opciones: ajustes("ritmo", RITMOS, (v) => NOMBRES_RITMO[v]) },
    ],
    guirnaldas: () => [{
      opciones: elegibles("guirnaldas", GUIRNALDAS, (k) => [GUIRNALDA_MODELOS[k].nombre, <Miniatura key={k} clave={`muestra-${k}`} rejilla={muestras[k]} />]),
    }],
    arbol: () => [
      {
        titulo: "Forma",
        opciones: ajustes("forma", FORMAS, (v) => NOMBRES_FORMA[v])
          .map((o) => ({ ...o, vista: <Miniatura clave={`arbol-${o.clave}`} rejilla={siluetas[o.clave]} /> })),
      },
      { titulo: "Tamaño", opciones: ajustes("tamano", TAMANOS, (v) => NOMBRES_TAMANO[v]) },
      { titulo: "Falda", opciones: ajustes("falda", FALDAS, (v) => ESTILOS_FALDA[v].nombre) },
    ],
  };

  if (pestana === "fotos") return <Polaroid cuantas={props.cuantasFotos} alSubir={props.alSubirFoto} />;

  return (
    <div className="flex flex-col gap-4">
      {pincelDe(pestana, eleccion) && (
        <section className="flex flex-col gap-2">
          <p className="nota">Arrastra sobre el árbol para dibujar, o envuélvelo entero.</p>
          <div className="grid grid-cols-2 gap-1">
            <button onClick={() => props.alEnvolver("espiral", vueltas)} className="boton"><Orbit size={16} />Espiral</button>
            <button onClick={() => props.alEnvolver("anillos", vueltas)} className="boton"><Rows3 size={16} />Anillos</button>
          </div>
          <label className="nota flex items-center gap-3">
            <span className="w-16">Vueltas {vueltas}</span>
            <input type="range" min="2" max="6" value={vueltas} onChange={(e) => setVueltas(Number(e.target.value))} className="flex-1" />
          </label>
        </section>
      )}
      {grupos[pestana]().map((grupo, i) => <Rejilla_ key={grupo.titulo ?? i} {...grupo} />)}
    </div>
  );
}

/** Soltar o elegir una foto, verla como Polaroid y colgarla. */
function Polaroid({ cuantas, alSubir }: { cuantas: number; alSubir: Props["alSubirFoto"] }) {
  const [texto, setTexto] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState("");
  const [encima, setEncima] = useState(false);
  const [estado, setEstado] = useState<"listo" | "subiendo" | "error">("listo");

  useEffect(() => {
    if (!archivo) return setPrevia("");
    const url = URL.createObjectURL(archivo);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  if (cuantas >= LIMITES.fotos) return <p className="nota">El árbol ya tiene {LIMITES.fotos} fotos.</p>;

  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setEncima(false);
    const f = e.dataTransfer.files[0];
    if (f?.type.startsWith("image/")) setArchivo(f);
  };
  const colgar = async () => {
    if (!archivo) return;
    setEstado("subiendo");
    try {
      await alSubir(archivo, texto.trim());
      setArchivo(null);
      setTexto("");
      setEstado("listo");
    } catch (error) {
      console.error(error);
      setEstado("error");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="zona-foto" data-encima={encima}
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={soltar}>
        {previa ? (
          <figure className="polaroid">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previa} alt="Vista previa de la Polaroid" />
            <figcaption>{texto || " "}</figcaption>
          </figure>
        ) : (
          <>
            <ImagePlus size={20} />
            <span>Arrastra una foto aquí o elígela</span>
          </>
        )}
        <input type="file" accept="image/*" className="sr-only"
          onChange={(e) => {
            setArchivo(e.target.files?.[0] ?? null);
            e.target.value = "";
          }} />
      </label>
      <label className="nota flex flex-col gap-1">
        Texto de la Polaroid (opcional)
        <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={LIMITES.texto} className="campo" />
      </label>
      <button className="boton boton-principal" disabled={!archivo || estado === "subiendo"} onClick={colgar}>
        {estado === "subiendo" ? "Subiendo…" : "Añadir al árbol"}
      </button>
      <p role="alert" className="nota text-[var(--peligro)]">{estado === "error" && "No se pudo subir esa foto. Prueba con otra."}</p>
    </div>
  );
}
