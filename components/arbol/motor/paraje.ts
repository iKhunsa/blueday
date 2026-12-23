// El paraje de la fiesta: cielo con aurora, montañas, bosque, cabañas, estanque,
// farolillos y regalos, alumbrado como la sala (luces cálidas, halos y sombras).
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  DoubleSide, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, PointLight, Points, PointsMaterial, ShaderMaterial, SphereGeometry, Vector3,
} from "three";
import { ruido } from "@/lib/arbol/voxel/rejilla";
import { halos } from "./brillos";

type Cubo = [p: Vector3, color: string, escala?: number | [number, number, number]];
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Muchos cubos del mismo tamaño, cada uno en su sitio y de su color. */
export function cubos(lado: number, sitios: Cubo[], { luz = false, sombra = false } = {}): InstancedMesh {
  const material = luz ? new MeshBasicMaterial() : new MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
  const malla = new InstancedMesh(new BoxGeometry(lado, lado, lado), material, sitios.length);
  const color = new Color(), matriz = new Matrix4();
  sitios.forEach(([p, c, e = 1], i) => {
    const [x, y, z] = typeof e === "number" ? [e, e, e] : e;
    malla.setMatrixAt(i, matriz.makeScale(x, y, z).setPosition(p));
    malla.setColorAt(i, color.set(c).multiplyScalar(luz ? 1.8 : 1));
  });
  malla.castShadow = sombra;
  malla.receiveShadow = !luz;
  return malla;
}

const COLOR_LUCES = ["#ff6b6b", "#ffd166", "#6ee7a8", "#6fb7ff", "#d58bff"];

const RUIDO = `
  float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
  }`;
const VERTICES = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/**
 * Como las de Noruega: cintas esmeralda que serpentean por el cielo, con el borde
 * de abajo rosado, rayos verticales finos y las puntas deshechas en violeta.
 */
function aurora(tiempo: { value: number }): Mesh {
  const material = new ShaderMaterial({
    uniforms: { tiempo },
    vertexShader: VERTICES,
    fragmentShader: `uniform float tiempo; varying vec2 vUv; ${RUIDO}
      void main() {
        vec3 luz = vec3(0.0);
        for (int c = 0; c < 3; c++) {
          float n = float(c);
          float x = vUv.x * (3.5 + n) + n * 7.3;
          // La cinta serpentea: dos ondas y algo de azar.
          float pie = 0.13 + n * 0.15 + sin(x * 1.7 + tiempo * 0.13 + n * 2.0) * 0.09
            + (ruido(vec2(x * 1.6 - tiempo * 0.07, n)) - 0.5) * 0.17;
          float alto = vUv.y - pie;
          float cuerpo = smoothstep(-0.008, 0.022, alto) * exp(-max(alto, 0.0) * (6.5 - n));
          float pliegue = ruido(vec2(x * 14.0 + sin(tiempo * 0.2 + x) - tiempo * 0.35, n * 5.0));
          float rayos = 0.3 + 0.7 * pliegue * pliegue + 0.35 * ruido(vec2(x * 55.0 - tiempo, alto * 3.0));
          float manchas = smoothstep(0.18, 0.72, ruido(vec2(x * 0.8 - tiempo * 0.05, n * 3.0 + tiempo * 0.02)));
          vec3 color = vec3(0.08, 1.0, 0.48);
          color = mix(vec3(1.0, 0.22, 0.6), color, smoothstep(0.0, 0.035, alto));
          color = mix(color, vec3(0.42, 0.18, 0.9), smoothstep(0.08, 0.34, alto));
          luz += color * cuerpo * rayos * (0.22 + manchas) * (1.0 - n * 0.18);
        }
        float bordes = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x) * smoothstep(1.0, 0.65, vUv.y);
        gl_FragColor = vec4(luz * bordes * 0.95, 1.0);
      }`,
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  });
  // Un trozo de cilindro que envuelve el fondo.
  const malla = new Mesh(new CylinderGeometry(78, 78, 52, 96, 1, true, Math.PI * 0.5, Math.PI), material);
  malla.position.y = 26;
  return malla;
}

/** El agua del fiordo, que devuelve la aurora temblando. */
function fiordo(tiempo: { value: number }): Mesh {
  const agua = new Mesh(new PlaneGeometry(130, 30), new ShaderMaterial({
    uniforms: { tiempo },
    vertexShader: VERTICES,
    fragmentShader: `uniform float tiempo; varying vec2 vUv; ${RUIDO}
      void main() {
        float onda = sin(vUv.y * 140.0 + tiempo * 1.6 + ruido(vUv * 30.0) * 5.0) * 0.004;
        float x = vUv.x + onda;
        float columnas = ruido(vec2(x * 46.0 - tiempo * 0.2, 1.0)) * ruido(vec2(x * 11.0 + tiempo * 0.05, 4.0));
        float raya = 0.55 + 0.45 * ruido(vec2(x * 8.0, vUv.y * 90.0 - tiempo));
        vec3 reflejo = mix(vec3(0.05, 0.75, 0.42), vec3(0.45, 0.16, 0.7), smoothstep(0.35, 0.95, ruido(vec2(x * 5.0, 9.0))));
        float bordes = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(vec3(0.004, 0.012, 0.03) + reflejo * columnas * raya * 1.3 * bordes, 1.0);
      }`,
  }));
  agua.rotation.x = -Math.PI / 2;
  agua.position.set(0, 0.015, -36);
  return agua;
}

function cielo(): Group {
  const boveda = new Mesh(new SphereGeometry(95, 32, 18), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `varying float alto; void main() { alto = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float alto; void main() {
      vec3 c = mix(vec3(0.028, 0.055, 0.13), vec3(0.001, 0.002, 0.012), smoothstep(0.0, 0.55, alto));
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  const puntos = Array.from({ length: 1400 }, (_, i) => {
    const a = ruido(i, 8, 1) * Math.PI * 2, h = 0.04 + ruido(i, 8, 2) * 1.45;
    return [Math.sin(a) * Math.cos(h) * 90, Math.sin(h) * 90, Math.cos(a) * Math.cos(h) * 90];
  }).flat();
  const estrellas = new Points(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(puntos, 3)),
    new PointsMaterial({ color: "#dfe8ff", size: 0.3 }),
  );
  const luna: Cubo[] = [];
  for (let x = -7; x <= 7; x++)
    for (let y = -7; y <= 7; y++)
      if (x * x + y * y <= 50) luna.push([v(-30 + x * 0.5, 30 + y * 0.5, -55), ruido(x, y, 7) > 0.78 ? "#cfc28c" : "#f6ecc2"]);
  return new Group().add(boveda, estrellas, cubos(0.5, luna, { luz: true }), halos([v(-30, 30, -54)], [new Color("#9db8ff")], 16, 0.5));
}

function montanas(): InstancedMesh {
  const sitios: Cubo[] = [];
  [[-44, -52, 11], [-24, -60, 15], [2, -68, 9], [26, -58, 16], [48, -48, 12]].forEach(([cx, cz, alto], m) => {
    for (let piso = 0; piso < alto; piso++) {
      const medio = Math.round((alto - piso) * 0.75);
      for (let x = -medio; x <= medio; x++) {
        // Solo la silueta: los bordes y la cumbre nevada.
        const nieve = piso > alto * 0.62 - ruido(x, m, 3) * 3;
        sitios.push([v(cx + x * 1.2, piso * 1.2, cz + (ruido(x, piso, m) - 0.5) * 2), nieve ? "#aebfe6" : "#1c2748"]);
      }
    }
  });
  return cubos(1.25, sitios);
}

function bosque(): InstancedMesh {
  const sitios: Cubo[] = [];
  for (let n = 0; n < 90; n++) {
    // Detrás y a los lados: delante queda despejado para la cámara.
    const a = Math.PI * (0.7 + (n / 89) * 1.6), r = 21 + ruido(n, 5, 2) * 20;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, alto = 7 + Math.floor(ruido(n, 6, 2) * 8);
    // Libre la vista al fiordo, detrás de todo.
    if (cz < -19 && Math.abs(cx) < 30) continue;
    sitios.push([v(cx, 0.3, cz), "#4a2f22", [1, 1.4, 1]]);
    for (let piso = 0; piso < alto; piso++) {
      const radio = Math.max(0, Math.round((alto - piso) * 0.3) - (piso % 2));
      for (let x = -radio; x <= radio; x++)
        for (let z = -radio; z <= radio; z++) {
          const borde = Math.abs(x) + Math.abs(z);
          // Huecos por dentro: no se ven.
          if (borde > radio * 1.4 || (borde < radio - 1 && piso < alto - 2)) continue;
          const nevado = piso > alto - 3 || (borde >= radio && ruido(x + n, piso, z) > 0.62);
          sitios.push([v(cx + x * 0.55, 0.85 + piso * 0.55, cz + z * 0.55), nevado ? "#dce8ff" : ruido(x, piso, z + n) > 0.5 ? "#1f5a46" : "#163f33"]);
        }
    }
  }
  return cubos(0.55, sitios);
}

function cabana(x: number, z: number, giro: number, tejado: string): Group {
  const paredes: Cubo[] = [], luces: Cubo[] = [];
  for (let i = -5; i <= 5; i++)
    for (let j = 0; j < 8; j++) {
      const ventana = (Math.abs(Math.abs(i) - 3) <= 1) && j >= 3 && j <= 5;
      const puerta = Math.abs(i) <= 1 && j < 4;
      if (ventana) luces.push([v(i * 0.4, j * 0.4 + 0.2, 0.02), i % 3 === 0 || j === 4 ? "#b06a20" : "#ffc766"]);
      else paredes.push([v(i * 0.4, j * 0.4 + 0.2, 0), puerta || Math.abs(i) === 5 ? "#e9eef7" : (j + i) % 2 ? "#9e2b2f" : "#8c2429"]);
    }
  for (let piso = 0; piso < 7; piso++)
    for (let i = -7 + piso; i <= 7 - piso; i++) paredes.push([v(i * 0.4, 3.4 + piso * 0.4, 0.1), i === -7 + piso || i === 7 - piso || piso === 6 ? "#eef4ff" : tejado]);
  const casa = new Group().add(cubos(0.4, paredes), cubos(0.4, luces, { luz: true }), halos([v(-1.2, 1.8, 0.5), v(1.2, 1.8, 0.5)], [new Color("#ffb45a"), new Color("#ffb45a")], 2.6, 0.45));
  casa.position.set(x, 0, z);
  casa.rotation.y = giro;
  return casa;
}

/** Postes con su farol; solo los de delante dan luz de verdad. */
function farolillos(): { grupo: Group; focos: PointLight[] } {
  const sitios = [-1, 1].flatMap((s) => [v(s * 8.4, 0, 3.5), v(s * 8.6, 0, -4.5), v(s * 6, 0, 9)]);
  const postes: Cubo[] = sitios.flatMap((p) => [
    [v(p.x, 1.1, p.z), "#2b1d18", [0.7, 9, 0.7]], [v(p.x, 2.62, p.z), "#3a2a22", [2.2, 0.5, 2.2]],
    [v(p.x, 2.78, p.z), "#eef4ff", [2, 0.3, 2]],
  ] as Cubo[]);
  const cristales: Cubo[] = sitios.map((p) => [v(p.x, 2.38, p.z), "#ffc46b"]);
  const focos = sitios.slice(0, 4).map((p) => {
    const luz = new PointLight("#ffab55", 16, 9, 1.7);
    luz.position.set(p.x * 0.96, 2.5, p.z);
    return luz;
  });
  const brillo = sitios.map((p) => v(p.x, 2.38, p.z));
  return {
    grupo: new Group().add(cubos(0.2, postes, { sombra: true }), cubos(0.34, cristales, { luz: true }), halos(brillo, brillo.map(() => new Color("#ffac52")), 1.9, 0.6), ...focos),
    focos,
  };
}

function adornos(): Group {
  const nieve: Cubo[] = Array.from({ length: 900 }, (_, i) => {
    const a = ruido(i, 1, 1) * Math.PI * 2, r = 8.2 + ruido(i, 2, 1) * 36;
    return [v(Math.cos(a) * r, 0, Math.sin(a) * r), ruido(i, 3, 1) > 0.5 ? "#e4edff" : "#bccdf0", 0.5 + ruido(i, 4, 1)];
  });
  // Bastones de caramelo marcando la entrada a la pista.
  const bastones: Cubo[] = [-1, 1].flatMap((s) => [0, 1, 2].flatMap((n) => {
    const x = s * (6.9 + n * 0.25), z = 1.2 + n * 2.6;
    const tallo: Cubo[] = Array.from({ length: 7 }, (_, j) => [v(x, 0.11 + j * 0.22, z), j % 2 ? "#e8334a" : "#fdf6ee"]);
    return [...tallo, [v(x - s * 0.22, 1.43, z), "#e8334a"], [v(x - s * 0.44, 1.43, z), "#fdf6ee"], [v(x - s * 0.44, 1.21, z), "#e8334a"]] as Cubo[];
  }));
  const regalos: Cubo[] = [];
  const lazos: Cubo[] = [];
  [[-2.3, -1.2, "#c8323f"], [2.4, -0.9, "#2f8f6b"], [-1.6, 1.9, "#7b4bc4"], [1.9, 1.8, "#d99a2b"]].forEach(([x, z, c], i) => {
    const lado = 0.55 + (i % 2) * 0.2;
    regalos.push([v(+x, lado / 2, +z), String(c), lado]);
    lazos.push([v(+x, lado / 2, +z), "#ffe3a0", [lado * 1.03, lado * 1.03, lado * 0.18]], [v(+x, lado / 2, +z), "#ffe3a0", [lado * 0.18, lado * 1.04, lado * 1.02]]);
  });
  return new Group().add(cubos(0.3, nieve), cubos(0.22, bastones, { sombra: true }), cubos(1, regalos, { sombra: true }), cubos(1, lazos));
}

/** Guirnaldas colgando de farol a farol, con su panza. */
function colgantes(): Group {
  const tramos = [-1, 1].flatMap((s) => [[v(s * 8.6, 2.75, -4.5), v(s * 8.4, 2.75, 3.5)], [v(s * 8.4, 2.75, 3.5), v(s * 6, 2.75, 9)]]);
  const sitios = tramos.flatMap(([a, b]) => Array.from({ length: 17 }, (_, i) => {
    const k = i / 16;
    const p = a.clone().lerp(b, k);
    p.y -= Math.sin(k * Math.PI) * 0.75;
    return p;
  }));
  const color = (i: number) => (i % 3 ? "#ffc46b" : COLOR_LUCES[(i / 3) % 5]);
  return new Group().add(
    cubos(0.1, sitios.map((p, i) => [p, color(i)]), { luz: true }),
    halos(sitios, sitios.map((_, i) => new Color(color(i))), 0.6, 0.55),
  );
}

/** Fogata con sus llamas, chispas que suben y una luz que tiembla. */
function fogata(x: number, z: number) {
  const base: Cubo[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    base.push([v(Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75), i % 2 ? "#4c5570" : "#5d6785", 1.1]);
  }
  for (let i = -3; i <= 3; i++) base.push([v(i * 0.18, 0.18, i * 0.05), "#4a2a18"], [v(i * 0.05, 0.3, i * 0.18), "#5b341d"]);
  const lenguas: Cubo[] = Array.from({ length: 60 }, (_, i) => {
    const alto = ruido(i, 1, 4) ** 1.6, a = ruido(i, 2, 4) * Math.PI * 2, r = (1 - alto) * 0.34 * ruido(i, 3, 4);
    return [v(Math.cos(a) * r, 0.35 + alto * 1.05, Math.sin(a) * r), alto > 0.65 ? "#ff5a1f" : alto > 0.3 ? "#ff9526" : "#ffd36b", 1.15 - alto * 0.7];
  });
  const llamas = cubos(0.2, lenguas, { luz: true });
  const chispas = new Points(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(Array.from({ length: 40 }, (_, i) => [
      (ruido(i, 5, 4) - 0.5) * 0.8, ruido(i, 6, 4) * 3, (ruido(i, 7, 4) - 0.5) * 0.8,
    ]).flat(), 3)),
    new PointsMaterial({ color: "#ffb04a", size: 0.09, blending: AdditiveBlending, depthWrite: false }),
  );
  const luz = new PointLight("#ff8a30", 26, 11, 1.6);
  luz.position.set(0, 1.1, 0);
  const grupo = new Group().add(cubos(0.2, base, { sombra: true }), llamas, chispas, halos([v(0, 0.7, 0)], [new Color("#ff7a20")], 3.2, 0.5), luz);
  grupo.position.set(x, 0, z);
  return {
    grupo,
    animar(t: number) {
      llamas.scale.set(1 + Math.sin(t * 13) * 0.05, 1 + Math.sin(t * 9) * 0.14 + Math.sin(t * 23) * 0.06, 1);
      llamas.rotation.y = Math.floor(t * 9) * 1.3;
      chispas.position.y = (t * 0.9) % 1.4;
      luz.intensity = 26 + Math.sin(t * 11) * 4 + Math.sin(t * 27) * 2;
    },
  };
}

function muneco(x: number, z: number): Group {
  const sitios: Cubo[] = [];
  const bola = (cy: number, r: number) => {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = -r; k <= r; k++) {
          const d = i * i + j * j + k * k;
          if (d <= r * r && d > (r - 1.3) ** 2) sitios.push([v(i * 0.16, cy + j * 0.16, k * 0.16), ruido(i, j, k) > 0.5 ? "#e6eeff" : "#d2defa"]);
        }
  };
  bola(0.8, 5);
  bola(1.85, 3);
  // Carita, bufanda y sombrero.
  sitios.push([v(-0.16, 2, 0.48), "#141418"], [v(0.16, 2, 0.48), "#141418"], [v(0, 1.82, 0.52), "#f08a2c"], [v(0, 1.82, 0.68), "#f08a2c", 0.7]);
  for (let i = -3; i <= 3; i++) sitios.push([v(i * 0.16, 1.42, 0.4), "#c8323f"], [v(i * 0.16, 1.42, -0.4), "#c8323f"]);
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if (i * i + k * k <= 10) sitios.push([v(i * 0.16, 2.38, k * 0.16), "#20222e"]);
  for (let j = 1; j < 4; j++) for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) sitios.push([v(i * 0.16, 2.38 + j * 0.16, k * 0.16), j === 1 ? "#c8323f" : "#20222e"]);
  const grupo = new Group().add(cubos(0.16, sitios, { sombra: true }));
  grupo.position.set(x, 0, z);
  grupo.rotation.y = x > 0 ? -0.5 : 0.5;
  return grupo;
}

/** Motas de luz que flotan sobre la pista. */
function luciernagas() {
  const puntos = Array.from({ length: 90 }, (_, i) => v(
    (ruido(i, 1, 6) - 0.5) * 20, 0.4 + ruido(i, 2, 6) * 4.5, (ruido(i, 3, 6) - 0.5) * 18,
  ));
  const nube = halos(puntos, puntos.map((_, i) => new Color(i % 3 ? "#ffe09a" : "#9dffd0")), 0.3, 0.8);
  return {
    nube,
    animar(t: number) {
      nube.position.set(Math.sin(t * 0.5) * 0.5, Math.sin(t * 0.8) * 0.35, Math.cos(t * 0.4) * 0.5);
      (nube.material as PointsMaterial).opacity = 0.65 + Math.sin(t * 2.3) * 0.25;
    },
  };
}

/** Una estrella fugaz cada pocos segundos. */
function fugaz() {
  const cola = Array.from({ length: 14 }, (_, i) => v(-i * 0.55, i * 0.2, 0));
  const nube = halos(cola, cola.map((_, i) => new Color("#eaf4ff").multiplyScalar(1 - i / 15)), 0.9, 0.9);
  return {
    nube,
    animar(t: number) {
      const vez = Math.floor(t / 6.5), k = (t % 6.5) / 1.1;
      nube.visible = k < 1;
      nube.position.set(-30 + ruido(vez, 1, 8) * 40 + k * 26, 36 + ruido(vez, 2, 8) * 8 - k * 9, -60);
      (nube.material as PointsMaterial).opacity = Math.sin(Math.min(1, k) * Math.PI);
    },
  };
}

export function paraje(sombra: number) {
  const tiempo = { value: 0 };
  const suelo = new Mesh(new CircleGeometry(90, 64), new MeshStandardMaterial({ color: "#62769f", roughness: 0.88 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.y = -0.02;
  suelo.receiveShadow = true;
  // Estanque helado: refleja las luces.
  const hielo = new Mesh(new CircleGeometry(4.5, 40), new MeshStandardMaterial({ color: "#6f9fd8", roughness: 0.08, metalness: 0.65 }));
  hielo.rotation.x = -Math.PI / 2;
  hielo.position.set(12, 0.01, 3);
  hielo.receiveShadow = true;

  const bombillas = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return v(Math.cos(a) * 7.4, 0.1, Math.sin(a) * 7.4);
  });
  const guirnalda = new Group().add(
    cubos(0.14, bombillas.map((p, i) => [p, COLOR_LUCES[i % 5]]), { luz: true }),
    halos(bombillas, bombillas.map((_, i) => new Color(COLOR_LUCES[i % 5])), 0.75, 0.5),
  );

  const luna = new DirectionalLight("#a9c2ff", 0.8);
  luna.position.set(-9, 16, 9);
  if (sombra) {
    luna.castShadow = true;
    luna.shadow.mapSize.set(sombra, sombra);
    Object.assign(luna.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
    luna.shadow.bias = -0.0006;
    luna.shadow.normalBias = 0.03;
    luna.shadow.radius = 6;
  }
  // La luz cálida del árbol baña la pista.
  const centro = new PointLight("#ffbf7a", 26, 14, 1.6);
  centro.position.set(0, 3.2, 2.2);
  const relleno = new DirectionalLight("#ffd9b8", 0.2);
  relleno.position.set(6, 5, 12);

  const faroles = farolillos();
  const hoguera = fogata(-10.2, 2.4), chispitas = luciernagas(), estrella = fugaz();
  // El resplandor de las ventanas cae sobre la nieve.
  const ventanas = [[-14.2, -11.6], [15.2, -10.6]].map(([x, z]) => {
    const luz = new PointLight("#ffb050", 24, 10, 1.6);
    luz.position.set(x, 1.6, z);
    return luz;
  });
  const grupo = new Group().add(
    cielo(), aurora(tiempo), montanas(), bosque(), suelo, hielo, adornos(), guirnalda, faroles.grupo,
    cabana(-15, -13, 0.5, "#2b2f3d"), cabana(16, -12, -0.55, "#2b2f3d"), fiordo(tiempo), cabana(-24, -19, 0.6, "#2b2f3d"),
    colgantes(), hoguera.grupo, muneco(10.4, -3.2), muneco(-11.5, -8), chispitas.nube, estrella.nube, ...ventanas,
    new HemisphereLight("#8fafff", "#2a2040", 0.48), luna, relleno, centro,
  );
  return {
    grupo,
    animar(t: number) {
      tiempo.value = t;
      guirnalda.rotation.y = t * 0.08;
      centro.intensity = 26 + Math.sin(t * 3) * 2;
      hoguera.animar(t);
      chispitas.animar(t);
      estrella.animar(t);
      faroles.focos.forEach((f, i) => (f.intensity = 16 + Math.sin(t * 9 + i * 2) * 1.6));
    },
  };
}
