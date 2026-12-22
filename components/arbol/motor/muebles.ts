// Mobiliario y detalles de la sala. Cada mueble mira a +Z y se apoya en y = 0.
import { BufferAttribute, BufferGeometry, Points, PointsMaterial, Color, Vector3, BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight } from "three";
import { banda, caja, capsula, cortar, curva, elipsoide, esfera, restar, toro, tubo, unir } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { halos } from "./brillos";
import { geometria, malla } from "./malla";
import { bloque, bloques, liso, plano, type Medida } from "./piezas3d";

/** Piezas voxel de una sola vez: se mallan al construir la sala. */
const voxel = (lado: number, partes: Parte[], sombra = true) => malla(geometria(voxelizar(lado, partes)), sombra);
const tejido = (base: string, hilo: string) => (x: number, y: number, z: number) =>
  ruido(Math.round(x * 16), Math.round(y * 16), Math.round(z * 16)) > 0.72 ? hilo : base;

export function sofa(tela: string, sombra: string, cojines: [string, string]): Group {
  const cuerpo = tejido(tela, sombra);
  const parte = (c: Vec3, s: Vec3, r = 0.14, color: Parte["c"] = cuerpo): Parte => ({ f: caja(c, s, r), c: color, m: "tela" });
  return new Group().add(
    voxel(0.07, [
      parte([0, 0.42, 0], [1.75, 0.26, 0.7], 0.08),
      parte([0, 1.15, -0.55], [1.75, 0.62, 0.22], 0.2),
      parte([-1.92, 0.78, 0], [0.22, 0.55, 0.74], 0.2),
      parte([1.92, 0.78, 0], [0.22, 0.55, 0.74], 0.2),
      parte([-0.85, 0.8, 0.06], [0.83, 0.15, 0.6], 0.13),
      parte([0.85, 0.8, 0.06], [0.83, 0.15, 0.6], 0.13),
      ...[-1.8, 1.8].flatMap((x) => [-0.55, 0.55].map((z) => parte([x, 0.08, z], [0.08, 0.09, 0.08], 0, "#43251f"))),
    ]),
    voxel(0.045, [
      parte([-1.05, 1.2, -0.2], [0.34, 0.3, 0.13], 0.12, tejido(cojines[0], "#e4d5b8")),
      parte([1.1, 1.18, -0.2], [0.32, 0.28, 0.13], 0.12, tejido(cojines[1], sombra)),
      // Manta doblada que cae por el brazo.
      parte([1.92, 1.36, 0.12], [0.27, 0.05, 0.42], 0.02, (_x, _y, z) => (Math.floor(z * 7 + 20) % 3 ? "#e4d5b8" : "#8a171d")),
      parte([2.16, 1.05, 0.12], [0.035, 0.32, 0.42], 0.02, (_x, _y, z) => (Math.floor(z * 7 + 20) % 3 ? "#e4d5b8" : "#8a171d")),
    ]),
  );
}

const LOMOS = ["#6d2a2a", "#2f4a3c", "#8a6a3b", "#2d4658", "#4a3552", "#b59a72", "#5a3a2a"];

/** Estantería con libros de distinto tamaño, algunos inclinados o apilados. */
export function estanteria(): Group {
  const porColor = LOMOS.map(() => [] as [Medida, Medida, number?][]);
  const filetes: [Medida, Medida, number?][] = [];
  for (let balda = 0; balda < 4; balda++) {
    const suelo = 0.4 + balda * 0.98;
    let x = -1.35;
    for (let i = 0; x < 1.25; i++) {
      // En la tercera balda queda el hueco de la radio.
      if (balda === 2 && x > -0.75 && x < 0.55) {
        x = 0.55;
        continue;
      }
      const azar = (k: number) => ruido(balda * 7 + i, k, 3);
      const color = Math.floor(azar(1) * LOMOS.length);
      if (azar(2) > 0.9 && x < 0.8) {
        for (let n = 0; n < 3; n++) porColor[(color + n) % LOMOS.length].push([[0.42 - n * 0.04, 0.1, 0.42], [x + 0.22, suelo + 0.05 + n * 0.1, 0]]);
        x += 0.5;
        continue;
      }
      const grosor = 0.07 + azar(3) * 0.1;
      const alto = 0.45 + azar(4) * 0.34;
      const inclinado = azar(5) > 0.9 ? 0.2 : 0;
      porColor[color].push([[grosor, alto, 0.34 + azar(6) * 0.12], [x + grosor / 2 + inclinado * 0.3, suelo + alto / 2, 0], -inclinado]);
      if (!inclinado) filetes.push([[grosor * 0.8, 0.025, 0.01], [x + grosor / 2, suelo + alto * 0.76, 0.24]]);
      x += grosor + 0.012 + inclinado * 0.55;
    }
  }
  const madera = liso("#643c2d", { roughness: 0.7 });
  const grupo = new Group().add(
    bloque([3.1, 4.3, 0.1], [0, 2.15, -0.34], liso("#2a1916")),
    bloques([
      ...[0.35, 1.33, 2.31, 3.29, 4.27].map((y): [Medida, Medida] => [[3.1, 0.09, 0.72], [0, y, 0]]),
      [[0.11, 4.35, 0.74], [-1.55, 2.17, 0]], [[0.11, 4.35, 0.74], [1.55, 2.17, 0]],
      [[3.4, 0.14, 0.86], [0, 4.37, 0]], [[3.3, 0.3, 0.8], [0, 0.15, 0]],
    ], madera),
  );
  const dorados = bloques(filetes, liso("#c6a15b", { metalness: 0.6, roughness: 0.4 }));
  dorados.raycast = () => {};
  grupo.add(dorados);
  // Orden de lectura: de la balda de arriba a la de abajo y de izquierda a derecha.
  const lomos = porColor.flatMap((lista, color) => lista.map(([, [x, y]], i) => ({ color, i, x, y, balda: Math.floor((y - 0.4) / 0.98) })));
  lomos.sort((a, b) => b.balda - a.balda || Math.round(a.x * 20) - Math.round(b.x * 20) || b.y - a.y);
  const mallas = porColor.map((lista, i) => {
    const malla_ = bloques(lista, liso(LOMOS[i], { roughness: 0.75 }));
    malla_.userData.orden = [] as number[];
    return malla_;
  });
  lomos.forEach((l, n) => (mallas[l.color].userData.orden[l.i] = n));
  grupo.userData.libros = lomos.length;
  grupo.add(...mallas);
  return grupo;
}

const ladrillos = ["#8b4a38", "#9a5741", "#7c3f31"];

/** Chimenea con ladrillo en relieve, leña, brasas, fuego y calcetines. */
export function chimenea(): { grupo: Group; animar: (t: number) => void; avivar: () => void } {
  const porTono = ladrillos.map(() => [] as [Medida, Medida][]);
  for (let fila = 0; fila < 14; fila++)
    for (let i = 0; i < 8; i++) {
      const x = -1.14 + i * 0.3 + (fila % 2 ? 0.15 : 0);
      const y = 0.09 + fila * 0.17;
      if (x > 1.14 || (Math.abs(x) < 0.66 && y < 1.4)) continue;
      porTono[Math.floor(ruido(i, fila, 5) * 3)].push([[0.27, 0.14, 0.14 + ruido(fila, i, 9) * 0.035], [x, y, 0.2]]);
    }
  const piedra = liso("#be9974", { roughness: 0.75 });
  const grupo = new Group().add(
    bloque([2.5, 2.4, 0.3], [0, 1.2, 0], liso("#57342a")),
    ...porTono.map((l, i) => bloques(l, liso(ladrillos[i]))),
    bloque([1.3, 1.36, 0.08], [0, 0.68, 0.17], liso("#120a08")),
    bloques([
      [[2.75, 0.13, 0.66], [0, 2.47, 0.18]], [[2.6, 0.08, 0.56], [0, 2.37, 0.18]],
      [[2.7, 0.1, 0.8], [0, 0.05, 0.42]],
      [[0.14, 1.42, 0.14], [-0.72, 0.72, 0.3]], [[0.14, 1.42, 0.14], [0.72, 0.72, 0.3]], [[1.58, 0.13, 0.15], [0, 1.45, 0.3]],
    ], piedra),
  );

  const tronco = (a: Vec3, b: Vec3): Parte[] => [
    { f: capsula(a, b, 0.085), c: (x, y, z) => (ruido(Math.round(x * 24), Math.round(y * 24), Math.round(z * 24)) > 0.6 ? "#3a241a" : "#5b3a26") },
    { f: esfera(a, 0.075), c: "#a9794f" }, { f: esfera(b, 0.075), c: "#a9794f" },
  ];
  grupo.add(voxel(0.03, [...tronco([-0.45, 0.2, 0.36], [0.4, 0.22, 0.5]), ...tronco([-0.38, 0.2, 0.55], [0.45, 0.24, 0.32]), ...tronco([-0.28, 0.33, 0.42], [0.3, 0.36, 0.44])]));
  grupo.add(voxel(0.035, [{ f: elipsoide([0, 0.11, 0.44], [0.55, 0.06, 0.2]), c: (x, _y, z) => (ruido(Math.round(x * 28), 2, Math.round(z * 28)) > 0.55 ? "#ff7a26" : "#4a1d12"), m: "luz" }], false));

  const llama = (alto: number, ancho: number) => voxel(0.03, [
    { f: tubo(curva((t): Vec3 => [Math.sin(t * 5) * 0.035 * t, t * alto, 0], 12), (t) => ancho * (1 - t) ** 0.7 + 0.012),
      c: (_x, y) => (y < alto * 0.28 ? "#ffd98a" : y < alto * 0.65 ? "#ff8a2a" : "#d9431c"), m: "luz" },
  ], false);
  const llamas = [-0.34, -0.17, 0, 0.16, 0.32].map((x, i) => {
    const l = llama(0.42 + (i % 2) * 0.12 + (i === 2 ? 0.16 : 0), 0.075);
    l.position.set(x, 0.22, 0.42 + (i % 2) * 0.06);
    return l;
  });
  const lumbre = new PointLight("#ff8530", 5.5, 8, 1.7);
  lumbre.position.set(0, 0.75, 0.95);

  const calcetin = (x: number, color: string): Parte[] => [
    { f: tubo([[x, 2.28, 0.56], [x, 1.86, 0.56], [x + 0.2, 1.74, 0.56]], 0.1), c: color, m: "tela" },
    { f: caja([x, 2.26, 0.56], [0.12, 0.07, 0.115], 0.03), c: "#e4d5b8", m: "tela" },
    { f: esfera([x + 0.21, 1.74, 0.56], 0.095), c: "#e4d5b8", m: "tela" },
    { f: capsula([x, 2.42, 0.5], [x, 2.3, 0.55], 0.015), c: "#c6a15b", m: "metal" },
  ];
  const velas = [-1.05, -0.86, 1.02].flatMap((x, i): Parte[] => [
    { f: tubo([[x, 2.55, 0.25], [x, 2.78 + (i % 2) * 0.12, 0.25]], 0.055), c: "#e4d5b8" },
    { f: elipsoide([x, 2.9 + (i % 2) * 0.12, 0.25], [0.026, 0.06, 0.026]), c: "#ffd489", m: "luz" },
  ]);
  const ramas: Parte[] = Array.from({ length: 90 }, (_, i) => {
    const x = -1.3 + (i / 89) * 2.6;
    return { f: esfera([x, 2.55 + ruido(i, 1, 1) * 0.07, 0.4 + ruido(i, 2, 2) * 0.14], 0.05), c: ["#204c35", "#326344", "#285a43"][i % 3] };
  });
  grupo.add(voxel(0.035, [...calcetin(-0.95, "#8a171d"), ...calcetin(0.95, "#285a43"), ...velas, ...ramas,
    ...[-0.5, 0.1, 0.55].map((x): Parte => ({ f: esfera([x, 2.62, 0.52], 0.045), c: "#b11112", m: "satinado" }))]));
  // El fuego proyecta sombras; las velas, solo su halo.
  lumbre.castShadow = true;
  lumbre.shadow.mapSize.set(512, 512);
  lumbre.shadow.bias = -0.004;
  lumbre.shadow.radius = 6;
  const llamitas = [-1.05, -0.86, 1.02].map((x, i) => new Vector3(x, 2.9 + (i % 2) * 0.12, 0.25));
  // Zonas de toque: las dos medias y la boca del hogar.
  const zona = (accion: string, tam: [number, number, number], x: number, y: number, z: number) => {
    const m = new Mesh(new BoxGeometry(...tam), new MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    m.userData.accion = accion;
    grupo.add(m);
  };
  zona("media", [0.5, 0.85, 0.35], -0.85, 2.05, 0.58);
  zona("media", [0.5, 0.85, 0.35], 1.05, 2.05, 0.58);
  zona("fuego", [1.3, 1.3, 0.4], 0, 0.7, 0.42);
  grupo.add(...llamas, lumbre, halos(llamitas, llamitas.map(() => new Color("#ff9a40")), 0.16, 0.4));

  let avivado = -100;
  return {
    grupo,
    /** Con leña nueva el fuego crece y baja poco a poco. */
    avivar: () => void (avivado = performance.now() / 1000),
    animar: (t) => {
      const brio = 1 + 0.7 * Math.exp(-(performance.now() / 1000 - avivado) / 7);
      llamas.forEach((l, i) => {
        l.scale.set(1 - 0.12 * Math.sin(t * 7 + i), (0.82 + 0.22 * Math.sin(t * 6 + i * 2.1) + 0.1 * Math.sin(t * 13 + i)) * brio, 1);
        l.rotation.z = Math.sin(t * 3.3 + i * 1.3) * 0.09;
      });
      lumbre.intensity = (5.5 + Math.sin(t * 9) * 0.6 + Math.sin(t * 17) * 0.4) * brio;
    },
  };
}

/** Medidas del hueco que la ventana tapa en la pared. */
export const HUECO = { ancho: 1.7, alto: 2.2 };

/**
 * Marco con profundidad y dos hojas que se abren hacia fuera: lo que se ve
 * detrás está de verdad fuera, y abierta entran la brisa y algún copo.
 */
export function ventana(): { grupo: Group; abrir: (cuanto: number, t: number) => void } {
  const marco = liso("#be9974", { roughness: 0.6 });
  const nieve = liso("#8fa0bd", { emissive: "#0d1422", roughness: 0.6 });
  const vidrio = new MeshStandardMaterial({ color: "#9fc0e8", roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.08, depthWrite: false });
  /** Una hoja, con la bisagra en el eje Y; `lado` -1 izquierda, 1 derecha. */
  const hoja = (lado: number) => {
    const ancho = HUECO.ancho / 2, x = (-lado * ancho) / 2;
    const g = new Group().add(
      bloque([ancho, HUECO.alto, 0.01], [x, 0, 0], vidrio),
      bloques([
        [[0.06, HUECO.alto, 0.08], [-lado * 0.03, 0, 0]], [[0.05, HUECO.alto, 0.08], [-lado * (ancho - 0.025), 0, 0]],
        [[ancho, 0.06, 0.08], [x, HUECO.alto / 2 - 0.03, 0]], [[ancho, 0.06, 0.08], [x, -HUECO.alto / 2 + 0.03, 0]],
        [[ancho, 0.05, 0.07], [x, 0.02, 0]],
        [[0.05, 0.12, 0.05], [-lado * (ancho - 0.08), -0.12, 0.07]],
      ], marco),
    );
    g.position.set((lado * HUECO.ancho) / 2, 0, 0.02);
    return g;
  };
  const hojas = [hoja(-1), hoja(1)];
  const cortinas = [-1.2, -1.05, 1.05, 1.2].map((x, i) =>
    bloque([0.19, 2.85, 0.14 + (i % 2) * 0.07], [x, -0.12, 0.24], liso("#7d2029", { roughness: 0.95 })));
  // Copos que la brisa mete en la sala.
  const COPOS = 60;
  const copos = new Points(
    new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(COPOS * 3), 3)),
    new PointsMaterial({ color: "#eef4ff", size: 0.03, transparent: true, opacity: 0.85 }),
  );
  copos.raycast = () => {};
  copos.frustumCulled = false;
  const grupo = new Group().add(
    ...hojas,
    ...cortinas,
    copos,
    bloques([
      [[1.95, 0.15, 0.34], [0, 1.16, 0]], [[2.05, 0.16, 0.44], [0, -1.17, 0.05]],
      [[0.15, 2.45, 0.34], [-0.92, 0, 0]], [[0.15, 2.45, 0.34], [0.92, 0, 0]],
      [[2.2, 0.1, 0.2], [0, 1.34, 0.08]],
    ], marco),
    bloques([[[1.9, 0.07, 0.22], [0, -1.06, 0.16]], [[0.6, 0.06, 0.2], [-0.55, -1.01, 0.16]], [[1.9, 0.09, 0.3], [0, -1.08, -0.2]]], nieve),
    bloque([2.9, 0.09, 0.09], [0, 1.44, 0.26], liso("#c6a15b", { metalness: 0.7, roughness: 0.35 })),
  );
  return {
    grupo,
    abrir(cuanto, t) {
      hojas[0].rotation.y = cuanto * 1.75;
      hojas[1].rotation.y = -cuanto * 1.75;
      cortinas.forEach((c, i) => {
        const vuelo = cuanto * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 1.3));
        c.position.z = 0.24 + vuelo * 0.16;
        c.rotation.z = (i < 2 ? -1 : 1) * vuelo * 0.035;
      });
      copos.visible = cuanto > 0.3;
      if (!copos.visible) return;
      const p = copos.geometry.getAttribute("position");
      for (let i = 0; i < COPOS; i++) {
        const fase = (t * (0.16 + ruido(i, 1, 6) * 0.12) + ruido(i, 2, 6)) % 1;
        p.setXYZ(i,
          (ruido(i, 3, 6) - 0.5) * HUECO.ancho + Math.sin(t + i) * 0.08 * fase,
          (ruido(i, 4, 6) - 0.3) * HUECO.alto - fase * 1.2,
          -0.1 + fase * 1.5);
      }
      p.needsUpdate = true;
    },
  };
}

/** Placa con tecla; `pulsar` la inclina. El volumen invisible hace fácil acertarle. */
export function interruptor(): { grupo: Group; pulsar: (encendida: boolean) => void } {
  const tecla = bloque([0.09, 0.15, 0.05], [0, 0, 0.05], liso("#f2ead8", { roughness: 0.35 }));
  const agarre = new Mesh(new BoxGeometry(0.6, 0.7, 0.3), new MeshBasicMaterial({ visible: false }));
  const grupo = new Group().add(
    bloque([0.22, 0.32, 0.03], [0, 0, 0.015], liso("#c6a15b", { metalness: 0.7, roughness: 0.3 })),
    tecla,
    bloque([0.025, 0.025, 0.012], [0, -0.12, 0.036], plano("#7dffa8", 1.4)),
    agarre,
  );
  grupo.userData.accion = "interruptor";
  return { grupo, pulsar: (encendida) => void (tecla.rotation.x = encendida ? -0.3 : 0.3) };
}

export function puerta() {
  const corona = voxel(0.05, [
    { f: toro([0, 3.05, 0.3], 0.44, 0.1), c: "#204c35" },
    ...Array.from({ length: 80 }, (_, i): Parte => {
      const a = (i / 80) * Math.PI * 2, b = i * 2.4;
      return { f: esfera([Math.cos(a) * (0.44 + Math.cos(b) * 0.09), 3.05 + Math.sin(a) * (0.44 + Math.cos(b) * 0.09), 0.3 + Math.sin(b) * 0.09], 0.065), c: ["#326344", "#477d50", "#285a43"][i % 3] };
    }),
    ...[0.4, 1.6, 2.7, 4.1, 5.3].map((a): Parte => ({ f: esfera([Math.cos(a) * 0.44, 3.05 + Math.sin(a) * 0.44, 0.42], 0.06), c: "#b11112", m: "satinado" })),
    { f: unir(capsula([0, 2.6, 0.42], [-0.2, 2.3, 0.42], 0.05), capsula([0, 2.6, 0.42], [0.2, 2.3, 0.42], 0.05), elipsoide([0, 2.6, 0.43], [0.2, 0.09, 0.07])), c: "#b11112", m: "tela" },
  ]);
  const marco = bloques(
    [[[0.16, 4.45, 0.3], [-1.13, 2.2, 0.1]], [[0.16, 4.45, 0.3], [1.13, 2.2, 0.1]], [[2.45, 0.18, 0.32], [0, 4.4, 0.1]]],
    liso("#946549"),
  );
  const tabla = new Group().add(
    bloque([2.1, 4.3, 0.18], [0, 2.15, 0.1], liso("#643c2d", { roughness: 0.6 })),
    bloques([[[1.6, 1.5, 0.06], [0, 1.1, 0.21]], [[1.6, 1.8, 0.06], [0, 3.05, 0.21]]], liso("#553224")),
    bloque([0.12, 0.12, 0.12], [0.8, 1.95, 0.3], liso("#c6a15b", { metalness: 0.85, roughness: 0.25 })),
    corona,
  );
  // La hoja gira por la bisagra de la izquierda, hacia dentro de la sala.
  tabla.position.x = 1.05;
  const hoja = new Group().add(tabla);
  hoja.position.x = -1.05;
  const grupo = new Group().add(marco, hoja);
  grupo.userData.accion = "puerta";
  return { grupo, abrir: (cuanto: number) => void (hoja.rotation.y = -cuanto * 1.75) };
}

/** Mesita con taza humeante, libro y vela. */
export function mesita(): Group {
  const madera: Parte["c"] = (x) => (Math.floor(x * 6 + 30) % 2 ? "#643c2d" : "#6e4432");
  const vela = halos([new Vector3(0.34, 1.08, 0.2)], [new Color("#ff9a40")], 0.14, 0.4);
  return new Group().add(vela, voxel(0.035, [
    { f: caja([0, 0.72, 0], [0.55, 0.05, 0.4], 0.02), c: madera, m: "satinado" },
    ...[-0.45, 0.45].flatMap((x) => [-0.3, 0.3].map((z): Parte => ({ f: caja([x, 0.34, z], [0.045, 0.35, 0.045]), c: "#43251f" }))),
    { f: caja([0.18, 0.8, -0.04], [0.2, 0.035, 0.15], 0.008), c: "#8a171d" },
    { f: caja([0.18, 0.845, -0.04], [0.18, 0.012, 0.14]), c: "#e4d5b8" },
    { f: tubo([[0.34, 0.78, 0.2], [0.34, 0.98, 0.2]], 0.045), c: "#e4d5b8" },
    { f: elipsoide([0.34, 1.07, 0.2], [0.022, 0.05, 0.022]), c: "#ffd489", m: "luz" },
  ]));
}

export function alfombra(ancho: number, fondo: number): Group {
  const lado = 0.09;
  const anillo = (d: number) => (d > 0.96 ? "#e4d5b8" : d > 0.84 ? "#8a171d" : d > 0.78 ? "#c6a15b" : d > 0.45 ? "#2d4658" : d > 0.38 ? "#c6a15b" : "#7d2029");
  return new Group().add(voxel(lado, [{
    f: cortar(caja([0, 0, 0], [ancho / 2, 0.03, fondo / 2], 0.0), banda(curva((t): Vec3 => [t * ancho - ancho / 2, 0, 0], 2), () => [0, 0, 1], fondo, 0.06)),
    c: (x, _y, z) => anillo(Math.max(Math.abs(x) / (ancho / 2), Math.abs(z) / (fondo / 2))),
    m: "tela",
  }], false));
}
