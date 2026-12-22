"use client";

// Inspector de modelos: vistas, caja, pivote, anclaje, cuadrícula y persona de referencia.
import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping, AxesHelper, Box3, Box3Helper, BoxGeometry, Color, DirectionalLight, GridHelper, Group,
  HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PMREMGenerator, Scene, SphereGeometry,
  SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CLASICOS, ESFERAS, PUNTAS, REGALOS } from "@/lib/arbol/estado";
import { ALTURA_PERSONA, aCm } from "@/lib/arbol/unidades";
import { modeloDe, NOMBRES_PIEZA } from "@/lib/arbol/voxel/modelos";
import { componentes, medidas } from "@/lib/arbol/voxel/rejilla";
import { geometriaDe, malla } from "./motor/malla";

const VISTAS = {
  Frontal: [0, 0], Lateral: [Math.PI / 2, 0], Posterior: [Math.PI, 0], Superior: [0, Math.PI / 2 - 0.001],
  Isométrica: [Math.PI / 4, 0.55],
} as const;
const FAMILIAS = { Esferas: ESFERAS, Clásicos: CLASICOS, Regalos: REGALOS, Puntas: PUNTAS };

export default function Galeria() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [tipo, setTipo] = useState<string>("roja");
  const [talla, setTalla] = useState<"p" | "m" | "g">("m");
  const [giro, setGiro] = useState<[number, number]>([Math.PI / 4, 0.45]);
  const [ver, setVer] = useState({ escena: false, caja: true, anclaje: true, cuadricula: true, persona: false });
  const [datos, setDatos] = useState<[string, string][]>([]);
  const arrastre = useRef<{ x: number; y: number } | null>(null);
  const pintar = useRef<(g: [number, number]) => void>(() => {});

  useEffect(() => {
    const render = new WebGLRenderer({ canvas: lienzo.current!, antialias: true });
    render.outputColorSpace = SRGBColorSpace;
    render.toneMapping = ACESFilmicToneMapping;
    render.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    render.setSize(640, 640, false);
    const escena = new Scene();
    escena.background = new Color(ver.escena ? "#2a1418" : "#39415a");
    const pmrem = new PMREMGenerator(render);
    escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    escena.environmentIntensity = ver.escena ? 0.22 : 0.6;
    const sol = new DirectionalLight(ver.escena ? "#ffd9ab" : "#ffffff", ver.escena ? 1.5 : 1.6);
    sol.position.set(-3, 5, 6);
    escena.add(new HemisphereLight(ver.escena ? "#ffe2a6" : "#ffffff", "#3a2a22", 0.8), sol);

    const { rejilla, anclaje, montaje } = modeloDe(tipo, talla);
    const geo = geometriaDe(rejilla);
    const m = medidas(rejilla);
    const grupo = new Group().add(malla(geo));
    const radio = Math.max(...m.tamano);
    if (ver.caja) grupo.add(new Box3Helper(new Box3(new Vector3(...m.min), new Vector3(...m.max)), "#ffd75e"));
    const ejes = new AxesHelper(radio * 0.7);
    grupo.add(ejes);
    if (ver.anclaje) {
      const punto = new Mesh(new SphereGeometry(radio * 0.025), new MeshBasicMaterial({ color: "#58f0ff", depthTest: false }));
      punto.position.set(...anclaje);
      punto.renderOrder = 2;
      grupo.add(punto);
    }
    // Cuadrícula de 0,1 u (5,5 cm) bajo el modelo.
    if (ver.cuadricula) {
      const rejillaSuelo = new GridHelper(Math.ceil(radio * 20) / 5, Math.ceil(radio * 20) * 2, "#8fa0c8", "#55628a");
      rejillaSuelo.position.y = m.min[1];
      grupo.add(rejillaSuelo);
    }
    if (ver.persona) {
      const material = new MeshBasicMaterial({ color: "#6fc3ff", transparent: true, opacity: 0.45 });
      const cuerpo = new Mesh(new BoxGeometry(0.75, ALTURA_PERSONA * 0.82, 0.3), material);
      const cabeza = new Mesh(new BoxGeometry(0.42, ALTURA_PERSONA * 0.16, 0.3), material);
      const x = m.max[0] + 0.55;
      cuerpo.position.set(x, m.min[1] + ALTURA_PERSONA * 0.41, 0);
      cabeza.position.set(x, m.min[1] + ALTURA_PERSONA * 0.91, 0);
      grupo.add(cuerpo, cabeza);
    }
    escena.add(grupo);

    const vista = ver.persona ? ALTURA_PERSONA * 1.15 : radio * 1.5;
    const centro = new Vector3(...m.centro);
    if (ver.persona) centro.y = m.min[1] + ALTURA_PERSONA / 2;
    const camara = new OrthographicCamera(-vista / 2, vista / 2, vista / 2, -vista / 2, 0.01, 100);
    pintar.current = ([a, b]) => {
      camara.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(10).add(centro);
      camara.lookAt(centro);
      render.render(escena, camara);
    };

    const sueltos = componentes(rejilla).length - 1;
    setDatos([
      ["ID", tipo],
      ["Dimensiones (u)", m.tamano.map((v) => v.toFixed(3)).join(" × ")],
      ["Dimensiones (cm)", m.tamano.map((v) => aCm(v).toFixed(1)).join(" × ")],
      ["Vóxel (u)", String(rejilla.lado)],
      ["Vóxeles", String(rejilla.celdas.size)],
      ["Vértices", String(geo.attributes.position.count)],
      ["Triángulos", String(geo.index!.count / 3)],
      ["Materiales", [...new Set([...rejilla.celdas.values()].map((v) => v.m))].join(", ")],
      ["Piezas sueltas", String(sueltos)],
      ["Montaje", montaje],
      ["Anclaje (u)", anclaje.map((v) => v.toFixed(3)).join(", ")],
    ]);
    return () => {
      pmrem.dispose();
      render.dispose();
    };
  }, [tipo, talla, ver]);

  useEffect(() => pintar.current(giro), [giro, tipo, talla, ver]);

  return (
    <main className="flex flex-wrap items-start justify-center gap-4 p-4 text-sm text-white">
      <div className="flex max-w-xs flex-col gap-2">
        {Object.entries(FAMILIAS).map(([familia, ids]) => (
          <label key={familia} className="flex flex-col">
            {familia}
            <select className="boton-arbol [&>option]:text-black" value={ids.includes(tipo as never) ? tipo : ""} onChange={(e) => setTipo(e.target.value)}>
              <option value="">—</option>
              {ids.map((id) => <option key={id} value={id}>{NOMBRES_PIEZA[id]}</option>)}
            </select>
          </label>
        ))}
        <div className="flex gap-2">
          {(["p", "m", "g"] as const).map((t) => (
            <button key={t} className="boton-arbol" aria-pressed={talla === t} onClick={() => setTalla(t)}>Talla {t.toUpperCase()}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(VISTAS).map(([nombre, v]) => (
            <button key={nombre} className="boton-arbol" onClick={() => setGiro([v[0], v[1]])}>{nombre}</button>
          ))}
        </div>
        {(Object.keys(ver) as (keyof typeof ver)[]).map((k) => (
          <label key={k} className="flex gap-2">
            <input type="checkbox" checked={ver[k]} onChange={(e) => setVer({ ...ver, [k]: e.target.checked })} />
            {{ escena: "Luz de la escena", caja: "Bounding box", anclaje: "Anclaje", cuadricula: "Cuadrícula 0,1 u", persona: "Persona de referencia" }[k]}
          </label>
        ))}
      </div>
      <canvas
        ref={lienzo}
        className="h-[640px] w-[640px] max-w-full cursor-grab touch-none rounded-2xl"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          arrastre.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const previo = arrastre.current;
          if (!previo) return;
          arrastre.current = { x: e.clientX, y: e.clientY };
          setGiro(([a, b]) => [a - (e.clientX - previo.x) * 0.01, Math.max(-1.5, Math.min(1.5, b + (e.clientY - previo.y) * 0.01))]);
        }}
        onPointerUp={() => (arrastre.current = null)}
      />
      <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1">
        {datos.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-[var(--texto-suave)]">{k}</dt>
            <dd className="max-w-64">{v}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
