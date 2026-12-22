// El mundo al otro lado de las ventanas: el mismo voxel que la sala, a escala
// real (1 u ≈ 55 cm): casas de 6 m, pinos de 8 a 14 m, faroles de 3 m. Nada se
// pisa, así que de las casas solo existe la fachada. La luz de luna va horneada
// en el color: el interruptor de la sala no la altera.
import {
  BackSide, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, Points, PointsMaterial, SphereGeometry, Vector3, Vector4,
} from "three";
import { caja, capsula, elipsoide, esfera, restar, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Forma, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { cm } from "@/lib/arbol/unidades";
import { halos } from "./brillos";
import { geometria } from "./malla";

/** Paredes con ventana: la del fondo (z) y la izquierda (x). */
const MURO_FONDO = -2.7, MURO_LADO = -7;
const SUELO = -0.12;
const HORIZONTE = "#0a1122", CENIT = "#010207";
const LUNA = new Vector3(-0.35, 0.75, 0.55).normalize();

/** Faroles, casas y abeto: posición (xyz) y alcance (w) de su luz cálida. */
const LAMPARAS = Array.from({ length: 16 }, () => new Vector4());
/** Delante de cada ventana, las tres últimas. */
const BAJO_VENTANAS: [number, number][] = [[-2.85, -4.4], [-8.7, 1.2], [-8.7, 6.6]];

export function luzDeVentanas(encendida: boolean) {
  BAJO_VENTANAS.forEach(([x, z], i) => LAMPARAS[13 + i].set(x, 1.2, z, encendida ? 4.5 : 0));
}

/** El material de fuera suma la luz cálida de las lámparas cercanas sobre lo que toca. */
const conColor = new MeshBasicMaterial({ vertexColors: true });
conColor.onBeforeCompile = (shader) => {
  shader.uniforms.lamparas = { value: LAMPARAS };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vMundo;")
    .replace("#include <project_vertex>", `#include <project_vertex>
      vec4 mundo = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mundo = instanceMatrix * mundo;
      #endif
      vMundo = (modelMatrix * mundo).xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vMundo;\nuniform vec4 lamparas[${LAMPARAS.length}];`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      float calor = 0.0;
      for (int i = 0; i < ${LAMPARAS.length}; i++) {
        if (lamparas[i].w <= 0.0) continue;
        float cerca = max(0.0, 1.0 - distance(vMundo, lamparas[i].xyz) / lamparas[i].w);
        calor += cerca * cerca;
      }
      diffuseColor.rgb = diffuseColor.rgb * (1.0 + calor * vec3(4.2, 2.3, 0.6)) + calor * vec3(0.006, 0.003, 0.0005);`);
};

/** Luz de luna pintada en los vértices; los vóxeles `luz` quedan encendidos. */
function deNoche(geo: BufferGeometry): BufferGeometry {
  const color = geo.getAttribute("color"), normal = geo.getAttribute("normal"), acabado = geo.getAttribute("acabado");
  const n = new Vector3();
  for (let i = 0; i < color.count; i++) {
    const k = acabado && acabado.getZ(i) > 0.5 ? 1.35 : 0.028 + 0.05 * Math.max(0, n.fromBufferAttribute(normal, i).dot(LUNA));
    // La noche enfría: menos rojo, más azul.
    const frio = k > 1.2 ? [1, 1, 1] : [0.78, 0.95, 1.35];
    color.setXYZ(i, color.getX(i) * k * frio[0], color.getY(i) * k * frio[1], color.getZ(i) * k * frio[2]);
  }
  return geo;
}

const modelos = new Map<string, BufferGeometry>();
/** Cada modelo se voxeliza una vez y se reutiliza. */
function modelo(nombre: string, lado: number, partes: () => Parte[]): BufferGeometry {
  let g = modelos.get(nombre);
  if (!g) modelos.set(nombre, (g = deNoche(geometria(voxelizar(lado, partes())))));
  return g;
}

type Sitio = { p: Vec3; e?: Vec3 | number; giro?: number; niebla?: number };

/** Muchas copias de un modelo; `niebla` (0..1) las funde con la noche. */
function copias(geo: BufferGeometry, sitios: Sitio[]): InstancedMesh {
  const salida = new InstancedMesh(geo, conColor, sitios.length);
  const lejos = new Color("#5a75ab"), tinte = new Color();
  sitios.forEach(({ p, e = 1, giro = 0, niebla = 0 }, i) => {
    const [ex, ey, ez] = typeof e === "number" ? [e, e, e] : e;
    salida.setMatrixAt(i, new Matrix4().makeRotationY(giro).scale(new Vector3(ex, ey, ez)).setPosition(...p));
    salida.setColorAt(i, tinte.set("#ffffff").lerp(lejos, niebla));
  });
  salida.computeBoundingSphere();
  return salida;
}

const uno = (geo: BufferGeometry, p: Vec3, giro = 0) => copias(geo, [{ p, giro }]);

const manchado = (base: string, otro: string, grano = 8, umbral = 0.7) => (x: number, y: number, z: number) =>
  ruido(Math.round(x * grano), Math.round(y * grano), Math.round(z * grano)) > umbral ? otro : base;
const nieve = manchado("#e8f0fc", "#c9d8f0", 6, 0.75);

const bloque = (c: Vec3, s: Vec3, color: Parte["c"], m: Parte["m"] = "mate"): Parte => ({ f: caja(c, s), c: color, m });

// ---- Pinos ----

/** Falda de un piso: un cono hueco de borde irregular. */
function falda(y: number, radio: number, alto: number, grosor: number, semilla: number): Forma {
  return {
    min: [-radio * 1.2, y, -radio * 1.2],
    max: [radio * 1.2, y + alto, radio * 1.2],
    d: (x, py, z) => {
      const t = (py - y) / alto;
      if (t < 0 || t > 1) return 1;
      const angulo = Math.atan2(x, z);
      // Puntas de rama: el radio entra y sale alrededor del tronco.
      const punta = 1 + 0.16 * Math.sin(angulo * 9 + semilla) + 0.12 * (ruido(Math.round(angulo * 7), semilla, 3) - 0.5);
      return Math.abs(Math.hypot(x, z) - radio * (1 - t) * punta) - grosor;
    },
  };
}

/** Pino de 10 u; las copias lo llevan a 14–26 u. */
function pino(variante: number, lado: number): BufferGeometry {
  return modelo(`pino${variante}-${lado}`, lado, () => {
    const pisos = 7;
    return [
      { f: tubo([[0, 0, 0], [0, 3, 0]], 0.34), c: manchado("#3f2618", "#5b3a26", 5, 0.6) },
      ...Array.from({ length: pisos }, (_, n): Parte => {
        const radio = 3 * (1 - n / (pisos + 0.6)) + 0.25, y = 1.5 + n * 1.12, alto = 2 - n * 0.09;
        return {
          f: falda(y, radio, alto, lado * 0.75, variante * 7 + n),
          c: (x, py, z) => {
            const g = ruido(Math.round(x * 4), Math.round(py * 4), Math.round(z * 4));
            // La nieve descansa en lo alto de cada falda y en alguna punta.
            if ((py - y) / alto < 0.16 ? g > 0.55 : g > 0.9 - variante * 0.04) return g > 0.8 ? "#eef4ff" : "#c3d4ee";
            return ["#173d30", "#1f4d3b", "#285a43"][Math.floor(g * 7) % 3];
          },
        };
      }),
      { f: tubo([[0, 9, 0], [0, 10, 0]], (t) => 0.3 * (1 - t) + 0.05), c: "#1f4d3b" },
    ];
  });
}

// ---- Casas ----

const CASA = { x: 6.4, z: 4.6, alero: 6.9, subida: 3.6 };

/** Fachada de 7 × 5 m con tejado a dos aguas nevado, puerta y ventanas encendidas. */
function casa(nombre: string, muro: string, sombra: string, teja: string): BufferGeometry {
  return modelo(`casa-${nombre}`, 0.14, () => {
    const { x: X, z: Z, alero, subida } = CASA;
    const tablas = (x: number, y: number, z: number) => (Math.floor(y * 2.4) % 2 ? muro : manchado(sombra, muro, 3, 0.6)(x, y, z));
    const marco = "#e4d5b8";
    const partes: Parte[] = [
      bloque([0, alero / 2, Z], [X, alero / 2, 0.14], tablas),
      bloque([-X, alero / 2, 0], [0.14, alero / 2, Z], tablas),
      bloque([X, alero / 2, 0], [0.14, alero / 2, Z], tablas),
      bloque([0, alero / 2, -Z], [X, alero / 2, 0.14], tablas),
      // Zócalo de piedra.
      bloque([0, 0.35, 0], [X + 0.2, 0.35, Z + 0.2], manchado("#5d6170", "#444857", 3, 0.55)),
      ...[-X, X].map((x) => bloque([x, alero / 2, Z], [0.24, alero / 2, 0.24], marco)),
      bloque([0, alero - 0.2, Z + 0.1], [X, 0.14, 0.12], marco),
    ];
    // Hastiales y tejado en escalones, con nieve encima.
    const escalones = 15;
    for (let i = 0; i < escalones; i++) {
      const y = alero + (i / escalones) * subida, z = (Z + 0.7) * (1 - i / escalones);
      const paso = (Z + 0.7) / escalones;
      for (const s of [-1, 1]) {
        partes.push(bloque([0, y + 0.1, s * (z - paso / 2)], [X + 0.6, 0.13, paso / 2 + 0.08], manchado(teja, "#2b2026", 4, 0.6)));
        partes.push({
          f: caja([0, y + 0.3, s * (z - paso / 2)], [X + 0.6, 0.09, paso / 2 + 0.04]),
          c: nieve, m: "nieve",
        });
        partes.push(bloque([s * X, y, 0], [0.14, subida / escalones, Math.max(0.1, z - paso)], tablas));
      }
    }
    partes.push(bloque([0, alero + subida + 0.25, 0], [X + 0.7, 0.16, 0.3], nieve, "nieve"));
    // Chimenea de ladrillo.
    partes.push(bloque([X * 0.55, alero + subida * 0.75, -1], [0.6, subida * 0.55, 0.6], (x, y) =>
      (Math.floor(y * 4) % 2 ? "#8a3b30" : Math.floor(x * 3) % 2 ? "#9a4636" : "#7a332a")));
    partes.push(bloque([X * 0.55, alero + subida * 1.33, -1], [0.75, 0.16, 0.75], nieve, "nieve"));

    const ventana = (x: number, y: number, w: number, h: number) => {
      partes.push(bloque([x, y, Z + 0.16], [w, h, 0.07], manchado("#ffc766", "#ffdc8f", 4, 0.6), "luz"));
      for (const s of [-1, 1]) {
        partes.push(bloque([x + s * (w + 0.1), y, Z + 0.24], [0.1, h + 0.2, 0.1], marco));
        partes.push(bloque([x, y + s * (h + 0.1), Z + 0.24], [w + 0.2, 0.1, 0.1], marco));
        // Contraventanas.
        partes.push(bloque([x + s * (w + 0.55), y, Z + 0.2], [0.3, h + 0.1, 0.07], teja));
      }
      partes.push(bloque([x, y, Z + 0.26], [0.05, h, 0.06], marco), bloque([x, y, Z + 0.26], [w, 0.05, 0.06], marco));
      partes.push(bloque([x, y - h - 0.22, Z + 0.34], [w + 0.3, 0.09, 0.22], nieve, "nieve"));
    };
    ventana(-3.9, 2.5, 0.8, 0.85);
    ventana(3.9, 2.5, 0.8, 0.85);
    ventana(-3.2, 5.2, 0.6, 0.6);
    ventana(3.2, 5.2, 0.6, 0.6);
    ventana(0, 5.2, 0.6, 0.6);
    // Puerta de 2,1 m con corona, escalón y farolillos.
    partes.push(
      bloque([0, 1.9, Z + 0.18], [0.95, 1.9, 0.08], (x) => (Math.floor(x * 4 + 20) % 2 ? "#4a2c1e" : "#5b3a26")),
      bloque([0, 3.95, Z + 0.24], [1.2, 0.14, 0.14], marco),
      ...[-1.1, 1.1].map((x) => bloque([x, 1.9, Z + 0.24], [0.13, 1.95, 0.12], marco)),
      { f: toro([0, 2.75, Z + 0.34], 0.45, 0.16), c: manchado("#285a43", "#326344", 7, 0.5) },
      { f: esfera([0, 2.3, Z + 0.45], 0.17), c: "#c0262c", m: "satinado" },
      { f: esfera([0.62, 1.7, Z + 0.32], 0.1), c: "#c6a15b", m: "metal" },
      bloque([0, 0.14, Z + 0.7], [1.4, 0.14, 0.5], "#6a6f80"),
      ...[-1.6, 1.6].flatMap((x): Parte[] => [
        bloque([x, 2.75, Z + 0.3], [0.17, 0.24, 0.14], "#ffd489", "luz"),
        bloque([x, 3.06, Z + 0.3], [0.24, 0.07, 0.2], "#161b26"),
      ]),
    );
    // Carámbanos y luces de colores bajo el alero.
    for (let i = 0, x = -X - 0.4; x <= X + 0.4; i++, x += 0.42) {
      const largo = 0.14 + ruido(i, 2, 2) * 0.55;
      partes.push({ f: tubo([[x, alero - 0.02, Z + 0.72], [x, alero - largo, Z + 0.72]], (t) => 0.1 * (1 - t) + 0.02), c: "#bfdcff", m: "vidrio" });
      partes.push({ f: esfera([x + 0.21, alero - 0.42 - (i % 2) * 0.08, Z + 0.4], 0.09), c: ["#ff5a5a", "#ffd25a", "#5aff9a", "#5ac8ff"][i % 4], m: "luz" });
    }
    // Nieve amontonada contra la pared.
    for (let i = 0; i < 14; i++) {
      const x = -X + (i / 13) * X * 2;
      if (Math.abs(x) > 1.6) partes.push({ f: elipsoide([x, 0.3, Z + 0.55], [0.75, 0.45 + ruido(i, 1, 1) * 0.3, 0.55]), c: nieve, m: "nieve" });
    }
    return partes;
  });
}

// ---- Detalles del jardín y la calle ----

const muneco = () => modelo("muneco", 0.055, () => {
  const [r1, r2, r3] = [cm(45), cm(33), cm(23)];
  const y2 = r1 * 1.7 + r2 * 0.7, y3 = y2 + r2 * 0.75 + r3 * 0.75;
  const bola = (y: number, r: number): Parte => ({ f: esfera([0, y, 0], r), c: nieve, m: "nieve" });
  return [
    bola(r1 * 0.9, r1), bola(y2, r2), bola(y3, r3),
    { f: tubo([[0, y3, r3], [0, y3 - cm(2), r3 + cm(20)]], (t) => cm(5) * (1 - t) + 0.01), c: "#ff8a2a", m: "satinado" },
    ...[-1, 1].flatMap((s): Parte[] => [
      { f: esfera([s * cm(8), y3 + cm(6), r3 * 0.97], cm(3.4)), c: "#161b26", m: "satinado" },
      { f: capsula([s * r2 * 0.9, y2, 0], [s * (r2 + cm(45)), y2 + cm(28), 0], cm(3)), c: "#43251f" },
      { f: capsula([s * (r2 + cm(28)), y2 + cm(18), 0], [s * (r2 + cm(30)), y2 + cm(34), 0], cm(2)), c: "#43251f" },
    ]),
    ...[-2, -1, 0, 1, 2].map((n): Parte => ({ f: esfera([n * cm(5), y3 - cm(9) + Math.abs(n) * cm(2), r3 * 0.93], cm(2)), c: "#161b26" })),
    ...[-1, 0, 1].map((n): Parte => ({ f: esfera([0, y2 + n * cm(13), r2 * 0.98], cm(4)), c: "#161b26", m: "satinado" })),
    { f: toro([0, y2 + r2 * 0.82, 0], r3 * 0.95, cm(6)), c: manchado("#a3232b", "#e4d5b8", 9, 0.75), m: "tela" },
    { f: toro([0, y2 + r2 * 0.82, 0], r3 * 0.95, cm(5)), c: "#a3232b", m: "tela" },
    bloque([r3 * 0.6, y2 + r2 * 0.35, r2 * 0.86], [cm(7), cm(20), cm(5)], "#a3232b", "tela"),
    bloque([0, y3 + r3 * 0.88, 0], [r3 * 1.05, cm(2.5), r3 * 1.05], "#1a1f2b"),
    bloque([0, y3 + r3 * 0.88 + cm(15), 0], [r3 * 0.68, cm(14), r3 * 0.68], "#1a1f2b"),
    bloque([0, y3 + r3 * 0.88 + cm(5), 0], [r3 * 0.72, cm(3), r3 * 0.72], "#a3232b", "tela"),
  ];
});

/** Tramo de cerca de 1 m de alto y 1,1 m de largo. */
const cerca = () => modelo("cerca", 0.06, () => {
  const largo = cm(110), madera = manchado("#5b3a26", "#43251f", 6, 0.55);
  return [
    bloque([0, cm(50), 0], [cm(6), cm(50), cm(6)], madera),
    ...[cm(45), cm(80)].map((y) => bloque([0, y, largo / 2], [cm(3), cm(5), largo / 2], madera)),
    ...[0.33, 0.66].map((t) => bloque([0, cm(52), largo * t], [cm(2.5), cm(42), cm(5)], madera)),
    bloque([0, cm(103), 0], [cm(9), cm(4), cm(9)], nieve, "nieve"),
    bloque([0, cm(86.5), largo / 2], [cm(5), cm(2.5), largo / 2], nieve, "nieve"),
  ];
});

const farol = () => modelo("farol", 0.07, () => [
  bloque([0, cm(14), 0], [cm(17), cm(14), cm(17)], "#2b3140", "metal"),
  { f: tubo([[0, 0, 0], [0, cm(280), 0]], cm(6)), c: "#1f2430", m: "metal" },
  { f: toro([0, cm(150), 0], cm(9), cm(3)), c: "#c6a15b", m: "metal" },
  bloque([0, cm(300), 0], [cm(12), cm(15), cm(12)], "#c98a2e", "luz"),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => bloque([x * cm(14), cm(300), z * cm(14)], [cm(3), cm(19), cm(3)], "#161b26", "metal"))),
  bloque([0, cm(321), 0], [cm(22), cm(4), cm(22)], "#161b26", "metal"),
  { f: elipsoide([0, cm(328), 0], [cm(23), cm(10), cm(23)]), c: nieve, m: "nieve" },
  { f: toro([0, cm(272), cm(9)], cm(15), cm(6)), c: manchado("#285a43", "#326344", 9, 0.5) },
  { f: esfera([0, cm(258), cm(12)], cm(6)), c: "#c0262c", m: "satinado" },
]);

const arbusto = () => modelo("arbusto", 0.08, () => [
  ...[[0, 0.45, 0, 0.6], [0.45, 0.35, 0.15, 0.4], [-0.45, 0.32, -0.1, 0.42]].map(([x, y, z, r]): Parte => ({
    f: esfera([x, y, z], r), c: (px, py, pz) => (py > y + r * 0.45 ? "#dbe7fa" : manchado("#1f4d3b", "#326344", 9, 0.55)(px, py, pz)),
  })),
  ...[[0.2, 0.7, 0.5], [-0.35, 0.45, 0.35], [0.55, 0.35, 0.45]].map((p): Parte => ({ f: esfera(p as Vec3, 0.07), c: "#c0262c", m: "satinado" })),
]);

const roca = () => modelo("roca", 0.1, () => [
  { f: elipsoide([0, 0.2, 0], [0.6, 0.45, 0.5]), c: (x, y, z) => (y > 0.42 ? "#dbe7fa" : manchado("#59607a", "#474d63", 6, 0.55)(x, y, z)) },
]);

const loma = () => modelo("loma", 0.12, () => [
  { f: elipsoide([0, -0.15, 0], [1.6, 0.55, 1.2]), c: manchado("#c4d4f0", "#adc0e2", 3, 0.7), m: "nieve" },
]);

/** Losa de camino pisado con huellas. */
const losa = () => modelo("losa", 0.07, () => [
  bloque([0, 0, 0], [1.15, 0.035, 0.6], manchado("#8fa3c9", "#7f93ba", 5, 0.65), "nieve"),
  ...[-1, 1].flatMap((s) => [
    bloque([s * 0.28, 0.07, s * 0.3], [0.11, 0.03, 0.21], "#63759c"),
    { f: elipsoide([s * 1.2, 0.02, 0], [0.22, 0.16, 0.6]), c: nieve, m: "nieve" as const },
  ]),
]);

const buzon = () => modelo("buzon", 0.05, () => [
  { f: tubo([[0, 0, 0], [0, cm(95), 0]], cm(5)), c: "#43251f" },
  { f: capsula([0, cm(105), -cm(14)], [0, cm(105), cm(14)], cm(13)), c: "#b32d35", m: "satinado" },
  bloque([cm(15), cm(115), 0], [cm(2), cm(14), cm(3)], "#c6a15b", "metal"),
  bloque([0, cm(105), cm(27)], [cm(6), cm(2), cm(1)], "#e4d5b8"),
  { f: elipsoide([0, cm(119), 0], [cm(11), cm(6), cm(24)]), c: nieve, m: "nieve" },
]);

const lena = () => modelo("lena", 0.05, () => Array.from({ length: 27 }, (_, i): Parte[] => {
  const fila = Math.floor(i / 9), x = (i % 9) * cm(19) + (fila % 2) * cm(9), y = cm(10) + fila * cm(17);
  return [
    { f: tubo([[x, y, -cm(35)], [x, y, cm(35)]], cm(9)), c: manchado("#5b3a26", "#43251f", 12, 0.5) },
    { f: esfera([x, y, cm(35)], cm(7.5)), c: "#b58a5c" },
  ];
}).flat().concat(bloque([cm(80), cm(64), 0], [cm(100), cm(5), cm(44)], nieve, "nieve")));

/** El abeto de 5 m del jardín, decorado. */
const abeto = () => modelo("abeto", 0.1, () => {
  const alto = cm(500);
  const faldas = [0, 1, 2, 3, 4].map((n): Parte => ({
    f: falda(alto * (0.08 + n * 0.17), alto * (0.3 - n * 0.048), alto * 0.3, 0.09, n),
    c: (x, y, z) => (ruido(Math.round(x * 8), Math.round(y * 8), Math.round(z * 8)) > 0.88 ? "#dbe7fa" : manchado("#1b4536", "#285a43", 5, 0.5)(x, y, z)),
  }));
  const adornos = Array.from({ length: 90 }, (_, i): Parte => {
    const t = i / 90, a = i * 2.4, r = (1 - t) * alto * 0.27 + 0.14;
    return {
      f: esfera([Math.sin(a) * r, alto * (0.16 + t * 0.78), Math.cos(a) * r], i % 3 ? 0.11 : 0.2),
      c: i % 3 ? "#ffd989" : ["#c0262c", "#c6a15b", "#2d6ea8"][i % 9 / 3],
      m: i % 3 ? "luz" : "satinado",
    };
  });
  return [
    { f: tubo([[0, 0, 0], [0, alto * 0.2, 0]], 0.3), c: "#43251f" },
    ...faldas, ...adornos,
    { f: restar(esfera([0, alto * 1.03, 0], 0.3), esfera([0, alto * 1.03, 0.45], 0.2)), c: "#ffe9a8", m: "luz" },
  ];
});

// ---- Paisaje ----

/** Montaña escalonada de cumbre nevada, en vóxeles grandes. */
const montana = (variante: number) => modelo(`montana${variante}`, 2, () => {
  const radio = 42, alto = 44;
  const f: Forma = {
    min: [-radio, 0, -radio * 0.5],
    max: [radio, alto, radio * 0.5],
    d: (x, y, z) => {
      const rugoso = 1 + 0.3 * (ruido(Math.round(x / 6), variante, Math.round(y / 6)) - 0.5);
      const borde = radio * (1 - y / alto) * rugoso;
      const dentro = Math.hypot(x, z * 2) - borde;
      // Solo la piel: el interior no se ve.
      return Math.max(dentro, -dentro - 4);
    },
  };
  return [{
    f,
    c: (x, y, z) => (y > alto * (0.6 + 0.16 * ruido(Math.round(x / 4), 2, Math.round(z / 4))) ? "#cfdcf5"
      : manchado("#3a5280", "#31476f", 0.25, 0.55)(x, y, z)),
  }];
});

/** Cielo en cúpula: no tiene bordes que descubrir. */
function cupula(): Mesh {
  const geo = new SphereGeometry(260, 32, 16);
  const pos = geo.getAttribute("position");
  const abajo = new Color(HORIZONTE), arriba = new Color(CENIT), c = new Color();
  const colores: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    c.copy(abajo).lerp(arriba, Math.min(1, Math.max(0, pos.getY(i) / 150)));
    colores.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colores, 3));
  return new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: BackSide }));
}

function llanura(): Mesh {
  const geo = new CylinderGeometry(258, 258, 0.1, 64).translate(0, SUELO - 0.08, 0);
  const color = new Color("#0b111f");
  const n = geo.getAttribute("position").count;
  geo.setAttribute("color", new Float32BufferAttribute(Array.from({ length: n }, () => color.toArray()).flat(), 3));
  return new Mesh(geo, conColor);
}

/** Un punto del anillo que rodea la casa. */
function alrededor(i: number, semilla: number, cerca_: number, lejos: number) {
  const a = Math.PI * 2 * ruido(i, semilla, 1);
  const r = cerca_ + Math.sqrt(ruido(i, semilla, 2)) * (lejos - cerca_);
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, r };
}

/** El camino sale por detrás hacia el pueblo: ahí no crece nada. */
const camino = (z: number) => -3 + Math.sin(z * 0.11) * 3 + (z + 6) * 0.12;

const CASAS: { p: Vec3; giro: number; tono: 0 | 1 | 2 }[] = [
  { p: [13, SUELO, -34], giro: -0.45, tono: 0 },
  { p: [-19, SUELO, -37], giro: 0.45, tono: 1 },
  { p: [1, SUELO, -68], giro: -0.1, tono: 2 },
  { p: [-37, SUELO, -12], giro: 1.3, tono: 2 },
  { p: [-41, SUELO, 16], giro: 1.75, tono: 0 },
  { p: [-52, SUELO, -48], giro: 0.8, tono: 1 },
  { p: [31, SUELO, -66], giro: -0.65, tono: 1 },
];

/** El resto del pueblo, por los otros lados; cada casa mira hacia la nuestra. */
const MAS_CASAS = ([
  [38, -16, 1], [42, 16, 2], [33, 46, 0], [4, 58, 1], [-27, 44, 2], [-50, 46, 0], [62, -44, 2], [66, 30, 1], [20, 84, 2], [-70, 8, 1],
] as const).map(([x, z, tono]) => ({ p: [x, SUELO, z] as Vec3, giro: Math.atan2(-x, -z), tono }));
const PUEBLO = [...CASAS, ...MAS_CASAS];

/** Nada crece pegado a la sala (ni ante la puerta), sobre los caminos ni dentro de una casa. */
const despejado = (x: number, z: number, margen: number) =>
  (x < MURO_LADO - margen || x > 7 + margen || z < MURO_FONDO - margen || z > 11 + margen) &&
  !(Math.abs(x) < 12 + margen && z > 0 && z < 26) &&
  !(z > 11 && Math.abs(x - 3.2) < margen * 0.6 + 2) &&
  Math.abs(x - camino(z)) > (z < MURO_FONDO ? margen * 0.6 + 2 : 0) &&
  PUEBLO.every((c) => Math.hypot(x - c.p[0], z - c.p[2]) > margen + 8);

function sembrar(n: number, semilla: number, cerca_: number, lejos: number, margen: number, escala: (i: number) => Vec3 | number): Sitio[] {
  const sitios: Sitio[] = [];
  for (let i = 0; sitios.length < n && i < n * 3; i++) {
    const { x, z, r } = alrededor(i, semilla, cerca_, lejos);
    const e = escala(i);
    // Lo grande, además, no puede asomar por dentro de las paredes.
    const ancho = (Array.isArray(e) ? e[0] : e) * 1.7 + 0.4;
    const aLaCasa = Math.hypot(Math.max(MURO_LADO - x, 0, x - 7), Math.max(MURO_FONDO - z, 0, z - 11));
    if (aLaCasa > ancho && despejado(x, z, margen)) sitios.push({ p: [x, SUELO, z], e, giro: i * 2.4, niebla: Math.max(0, (r - 35) / 160) });
  }
  return sitios;
}

function paisaje(): Group {
  const picos = Array.from({ length: 27 }, (_, i): Sitio & { v: number } => {
    const a = Math.PI * (0.62 + (i / 27) * 2), r = 165 + ruido(i, 3, 3) * 45;
    return {
      v: i % 3, p: [Math.sin(a) * r, SUELO, Math.cos(a) * r], giro: a,
      e: 0.75 + ruido(i, 5, 5) * 0.7, niebla: 0.15,
    };
  });
  const talla = (i: number) => 1.45 + ruido(i, 9, 9) * 1.1;
  return new Group().add(
    llanura(),
    ...[0, 1, 2].map((v) => copias(montana(v), picos.filter((p) => p.v === v))),
    // Pinos detallados cerca; la misma silueta en vóxel grueso para el bosque del fondo.
    ...[0, 1, 2].map((v) => copias(pino(v, 0.17), sembrar(36, 11 + v, 30, 55, 10, talla))),
    ...[0, 1].map((v) => copias(pino(v, 0.8), sembrar(320, 61 + v, 55, 145, 10, talla))),
    copias(loma(), sembrar(290, 21, 5, 75, 1.8, (i) => {
      const a = 0.7 + ruido(i, 1, 1) * 2;
      return [a, a * 0.55, a];
    })),
    copias(loma(), sembrar(80, 31, 55, 140, 4, (i) => 6 + ruido(i, 3, 3) * 9)),
    copias(arbusto(), sembrar(120, 51, 5, 44, 2, (i) => 0.55 + ruido(i, 5, 1) * 0.6)),
    copias(roca(), sembrar(80, 41, 5, 40, 1.8, (i) => 0.4 + ruido(i, 4, 1) * 0.9)),
  );
}

const FAROLES: Vec3[] = [
  [camino(-9) + 2.3, SUELO, -9], [camino(-23) - 2.3, SUELO, -23], [camino(-41) + 2.3, SUELO, -41],
  [-14, SUELO, 3], [-14, SUELO, 12],
];
const ARRIBA = new Vector3(0, 1, 0);

function calle(): Group {
  const giroEn = (z: number) => Math.atan(camino(z + 0.5) - camino(z - 0.5));
  const losas: Sitio[] = Array.from({ length: 56 }, (_, i) => {
    const z = MURO_FONDO - 1.4 - i * 1.18;
    return { p: [camino(z), SUELO, z], giro: giroEn(z), niebla: Math.max(0, i - 30) / 60 };
  });
  const vallas: Sitio[] = [];
  const valla = (a: Vec3, b: Vec3) => {
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const n = Math.round(Math.hypot(dx, dz) / cm(110)), giro = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) {
      const x = a[0] + (dx * i) / n, z = a[2] + (dz * i) / n;
      if (Math.abs(x - camino(z)) > 2.6) vallas.push({ p: [x, SUELO, z], giro });
    }
  };
  valla([-19, 0, -15], [15, 0, -15]);
  valla([-19, 0, 15], [-19, 0, -15]);
  // La calle de delante, desde nuestra puerta, con sus propios faroles.
  losas.push(...Array.from({ length: 40 }, (_, i): Sitio => ({ p: [3.2, SUELO, 21.5 + i * 1.18], niebla: Math.max(0, i - 20) / 60 })));
  const faroles: Vec3[] = [...FAROLES, [6, SUELO, 27], [0.4, SUELO, 41], [22, SUELO, 6], [22, SUELO, 28], [-24, SUELO, 27]];
  const bombillas = faroles.map(([x, , z]) => new Vector3(x, SUELO + cm(300), z));
  return new Group().add(
    copias(losa(), losas),
    copias(cerca(), vallas),
    copias(farol(), faroles.map((p) => ({ p, giro: p[0] < -10 ? Math.PI / 2 : 0 }))),
    halos(bombillas, bombillas.map(() => new Color("#ffb860")), 0.95, 0.4),
    uno(buzon(), [camino(-13) - 2.1, SUELO, -13], 0.4),
  );
}

function vecindario(): Group {
  const tonos = [
    () => casa("roja", "#8a3338", "#6d262d", "#3f2b33"),
    () => casa("azul", "#3f627c", "#304d63", "#26303f"),
    () => casa("miel", "#9a7446", "#7d5c36", "#4a2c22"),
  ];
  const encendidas = PUEBLO.flatMap(({ p, giro }) => [-3.9, 3.9, 0].map((x) =>
    new Vector3(x, x ? 2.5 : 5.2, CASA.z + 0.5).applyAxisAngle(ARRIBA, giro).add(new Vector3(...p))));
  return new Group().add(
    ...tonos.map((t, i) => copias(t(), PUEBLO.filter((c) => c.tono === i))),
    halos(encendidas, encendidas.map(() => new Color("#ffb45a")), 1.1, 0.16),
  );
}

function jardin(): Group {
  const sitioAbeto: Vec3 = [3.5, SUELO, -12];
  return new Group().add(
    uno(muneco(), [-6, SUELO, -9], 0.45),
    uno(lena(), [-12.5, SUELO, -6], 0.3),
    uno(muneco(), [-13, SUELO, 7], 1.5),
    uno(abeto(), sitioAbeto),
    halos([new Vector3(sitioAbeto[0], SUELO + cm(515), sitioAbeto[2])], [new Color("#ffd08a")], 0.8, 0.3),
  );
}

const nube = (n: number, punto: (i: number) => Vec3, tam: number) =>
  new Points(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(Array.from({ length: n }, (_, i) => punto(i)).flat(), 3)),
    new PointsMaterial({ color: "#eaf2fb", size: tam }),
  );

export function exterior(): { grupo: Group; animar: (t: number) => void } {
  const nevada = nube(2200, (i) => {
    const hondo = 0.6 + ruido(i, 1, 2) * 16, lado = ruido(i, 3, 4), y = ruido(i, 5, 6) * 10;
    return i % 2 ? [-18 + lado * 26, y, MURO_FONDO - hondo] : [MURO_LADO - hondo, y, -10 + lado * 26];
  }, 0.055);
  // Dos copias, una sobre otra, para que caiga sin cortes.
  const copos = [nevada, nevada.clone()];
  const estrellas = nube(700, (i) => {
    const a = ruido(i, 8, 1) * Math.PI * 2, h = 0.08 + ruido(i, 8, 2) * 1.4;
    return [Math.sin(a) * Math.cos(h) * 250, Math.sin(h) * 250, Math.cos(a) * Math.cos(h) * 250];
  }, 1.1);
  const lunaGeo = new SphereGeometry(5, 20, 14);
  const luna = new Mesh(lunaGeo, new MeshBasicMaterial({ color: new Color("#f4ecc8").multiplyScalar(1.2) }));
  luna.position.set(-62, 62, -165);
  const luces: [Vector3, number][] = [
    ...FAROLES.map(([x, , z]): [Vector3, number] => [new Vector3(x, SUELO + cm(280), z), 13]),
    ...CASAS.map(({ p, giro }): [Vector3, number] => [new Vector3(0, 2.6, CASA.z + 1.6).applyAxisAngle(ARRIBA, giro).add(new Vector3(...p)), 15]),
    [new Vector3(3.5, 2.5, -12), 9],
  ];
  LAMPARAS.forEach((l, i) => (luces[i] ? l.set(luces[i][0].x, luces[i][0].y, luces[i][0].z, luces[i][1]) : l.set(0, 0, 0, 0)));
  const grupo = new Group().add(
    cupula(), estrellas, luna, halos([luna.position], [new Color("#9db8ff")], 22, 0.3),
    paisaje(), calle(), vecindario(), jardin(), ...copos,
  );
  // Nada de esto se toca: el rayo del puntero no pierde tiempo aquí.
  grupo.traverse((o) => (o.raycast = () => {}));
  return { grupo, animar: (t) => copos.forEach((c, i) => (c.position.y = i * 10 - ((t * 0.5) % 10))) };
}

/** Lo que se ve al abrir la puerta: entarimado nevado, un farol, pinos y copos. */
export function porche(): { grupo: Group; animar: (t: number) => void } {
  const nevada = nube(350, (i) => [3.2 + (ruido(i, 3, 8) - 0.5) * 9, ruido(i, 4, 8) * 7, 11.4 + ruido(i, 5, 8) * 7], 0.045);
  const copos = [nevada, nevada.clone()];
  const bombilla = new Vector3(5.1, SUELO + cm(300), 13.6);
  const grupo = new Group().add(
    copias(losa(), Array.from({ length: 9 }, (_, i): Sitio => ({ p: [3.2, SUELO + 0.02, 11.7 + i * 1.18] }))),
    uno(farol(), [bombilla.x, SUELO, bombilla.z], Math.PI),
    halos([bombilla], [new Color("#ffb860")], 0.9, 0.35),
    uno(muneco(), [0.6, SUELO, 14.5], Math.PI - 0.4),
    ...[0, 1, 2].map((v) => copias(pino(v, 0.17), [
      { p: [-6 + v * 9, SUELO, 24 + v * 3], e: 1.5 + v * 0.3 }, { p: [11 - v * 8, SUELO, 33], e: 2 },
    ])),
    copias(loma(), [[1, 13], [5.6, 12.6], [-0.5, 18], [7, 17]].map(([x, z]): Sitio => ({ p: [x, SUELO, z], e: 0.9 }))),
    ...copos,
  );
  grupo.traverse((o) => (o.raycast = () => {}));
  return { grupo, animar: (t) => copos.forEach((c, i) => (c.position.y = i * 7 - ((t * 0.5) % 7))) };
}
