"use client";

import { useState, type ReactNode } from "react";
import {
  CLASICOS, ESFERAS, FALDAS, FORMAS, GUIRNALDAS, LIMITES, LUCES, PUNTAS, REGALOS, TAMANOS,
  type Config, type Punto, type Trazo,
} from "@/lib/arbol/estado";
import { MEZCLA } from "@/lib/arbol/acciones";
import { Tramo } from "./Adornos";
import {
  ESTILOS_FALDA, ESTILOS_GUIRNALDA, ESTILOS_LUZ, NOMBRES_FORMA, NOMBRES_TAMANO, PIEZAS,
} from "./catalogo";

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

/** Lo que dibuja el dedo en la pestaña abierta, si es que dibuja. */
export function pincelDe(pestana: Pestana, eleccion: Eleccion): { clase: Trazo["clase"]; estilo: string } | null {
  if (pestana === "luces") return { clase: "luz", estilo: eleccion.luces };
  if (pestana === "guirnaldas") return { clase: "guirnalda", estilo: eleccion.guirnaldas };
  return null;
}

/** La pieza que se cuelga al tocar el árbol, según la pestaña abierta. */
export const piezaDe = (pestana: Pestana, eleccion: Eleccion) =>
  pestana === "esferas" || pestana === "clasicos" || pestana === "regalos" ? eleccion[pestana] : null;

const MUESTRA: Punto[] = Array.from({ length: 13 }, (_, i) => [6 + i * 9, 10 + 14 * Math.sin((Math.PI * i) / 12)]);

const vistaPieza = (clave: string, caja = "-34 -34 68 68") => (
  <svg viewBox={caja} className="h-10 w-10" aria-hidden="true">{PIEZAS[clave].dibujo}</svg>
);
const vistaTramo = (clase: Trazo["clase"], estilo: string) => (
  <svg viewBox="0 0 120 36" className="h-10 w-full" aria-hidden="true">
    <Tramo clase={clase} estilo={estilo} puntos={MUESTRA} encendido={clase === "luz"} />
  </svg>
);

type Opcion = { clave: string; nombre: string; vista?: ReactNode; activa: boolean; elegir: () => void };
type Grupo = { titulo?: string; opciones: Opcion[] };

type Props = {
  pestana: Pestana;
  alCambiarPestana: (pestana: Pestana) => void;
  eleccion: Eleccion;
  alElegir: (eleccion: Eleccion) => void;
  config: Config;
  alConfigurar: (cambios: Partial<Config>) => void;
  alEnvolver: () => void;
  cuantasFotos: number;
  alSubirFoto: (archivo: File, texto: string) => Promise<void>;
};

export default function Caja(props: Props) {
  const { pestana, eleccion, config, alConfigurar } = props;

  const elegibles = (grupo: keyof Eleccion, claves: readonly string[], datos: (k: string) => [string, ReactNode]) =>
    claves.map((clave): Opcion => {
      const [nombre, vista] = datos(clave);
      return { clave, nombre, vista, activa: eleccion[grupo] === clave, elegir: () => props.alElegir({ ...eleccion, [grupo]: clave }) };
    });

  const ajustes = <K extends keyof Config>(campo: K, valores: readonly Config[K][], nombre: (v: Config[K]) => string) =>
    valores.map((valor): Opcion => ({
      clave: String(valor),
      nombre: nombre(valor),
      activa: config[campo] === valor,
      elegir: () => alConfigurar({ [campo]: valor }),
    }));

  const pieza = (k: string): [string, ReactNode] => [PIEZAS[k].nombre, vistaPieza(k)];

  const grupos: Record<Exclude<Pestana, "fotos">, () => Grupo[]> = {
    esferas: () => [{
      opciones: [
        ...elegibles("esferas", [MEZCLA], () => ["Arcoíris", <span key="m" className="arcoiris" />]),
        ...elegibles("esferas", ESFERAS, pieza),
      ],
    }],
    clasicos: () => [{ opciones: elegibles("clasicos", CLASICOS, pieza) }],
    regalos: () => [{ opciones: elegibles("regalos", REGALOS, (k) => [PIEZAS[k].nombre, vistaPieza(k, "-40 -70 80 74")]) }],
    puntas: () => [{
      opciones: [null, ...PUNTAS].map((punta) => ({
        clave: punta ?? "ninguna",
        nombre: punta ? PIEZAS[punta].nombre : "Sin punta",
        vista: punta && vistaPieza(punta, "-46 -46 92 92"),
        activa: config.punta === punta,
        elegir: () => alConfigurar({ punta }),
      })),
    }],
    luces: () => [{ opciones: elegibles("luces", LUCES, (k) => [ESTILOS_LUZ[k].nombre, vistaTramo("luz", k)]) }],
    guirnaldas: () => [{
      opciones: elegibles("guirnaldas", GUIRNALDAS, (k) => [ESTILOS_GUIRNALDA[k].nombre, vistaTramo("guirnalda", k)]),
    }],
    arbol: () => [
      { titulo: "Forma", opciones: ajustes("forma", FORMAS, (v) => NOMBRES_FORMA[v]) },
      { titulo: "Tamaño", opciones: ajustes("tamano", TAMANOS, (v) => NOMBRES_TAMANO[v]) },
      { titulo: "Falda", opciones: ajustes("falda", FALDAS, (v) => ESTILOS_FALDA[v].nombre) },
      { titulo: "Escena", opciones: ajustes("escena", ["sala", "noche"], (v) => (v === "sala" ? "Sala" : "Noche nevada")) },
    ],
  };

  return (
    <section aria-label="Caja de adornos" className="flex min-h-0 flex-col gap-3 rounded-2xl border border-white/10 bg-[#040d24]/90 p-3">
      <div role="tablist" className="grid grid-cols-4 gap-1.5">
        {(Object.keys(PESTANAS) as Pestana[]).map((p) => (
          <button key={p} role="tab" aria-selected={p === pestana} onClick={() => props.alCambiarPestana(p)} className="opcion-arbol">
            {PESTANAS[p]}
          </button>
        ))}
      </div>

      <div className="archivo-scroll min-h-0 flex-1 overflow-y-auto">
        {pincelDe(pestana, eleccion) && (
          <div className="mb-3 flex flex-col gap-2 text-center text-xs text-[var(--texto-suave)]">
            <p>Arrastra sobre el árbol para dibujar.</p>
            <button onClick={props.alEnvolver} className="boton-arbol">Envolver por mí</button>
          </div>
        )}
        {pestana === "fotos" ? (
          <SubirFoto cuantas={props.cuantasFotos} alSubir={props.alSubirFoto} />
        ) : (
          grupos[pestana]().map((grupo, i) => (
            <div key={grupo.titulo ?? i} className="mb-3">
              {grupo.titulo && <h3 className="mb-1.5 text-xs uppercase tracking-widest text-[var(--texto-suave)]">{grupo.titulo}</h3>}
              <div className="grid grid-cols-3 gap-1.5">
                {grupo.opciones.map((o) => (
                  <button key={o.clave} aria-pressed={o.activa} onClick={o.elegir} className="opcion-arbol">
                    {o.vista}
                    <span>{o.nombre}</span>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function SubirFoto({ cuantas, alSubir }: { cuantas: number; alSubir: Props["alSubirFoto"] }) {
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"listo" | "subiendo" | "error">("listo");

  const subir = async (archivo: File) => {
    setEstado("subiendo");
    try {
      await alSubir(archivo, texto.trim());
      setTexto("");
      setEstado("listo");
    } catch (error) {
      console.error(error);
      setEstado("error");
    }
  };

  if (cuantas >= LIMITES.fotos) {
    return <p className="text-center text-sm text-[var(--texto-suave)]">El árbol ya tiene {LIMITES.fotos} fotos.</p>;
  }

  return (
    <div className="flex flex-col gap-3 text-center">
      <label className="text-xs text-[var(--texto-suave)]">
        Texto de la Polaroid (opcional)
        <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={LIMITES.texto}
          className="mt-1 min-h-11 w-full rounded-xl border border-white/20 bg-transparent px-3 text-sm text-[var(--texto)]" />
      </label>
      <label className="boton-arbol cursor-pointer">
        {estado === "subiendo" ? "Subiendo…" : "Elegir foto"}
        <input type="file" accept="image/*" className="sr-only" disabled={estado === "subiendo"}
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = "";
            if (archivo) void subir(archivo);
          }} />
      </label>
      <p role="alert" className="min-h-5 text-sm text-[#ffb4bb]">
        {estado === "error" && "No se pudo subir esa foto. Prueba con otra."}
      </p>
    </div>
  );
}
