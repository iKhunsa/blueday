// Las cosas que hacen que la sala parezca vivida: cuadros, reloj, lámpara de pie,
// plantas, perchero, cascanueces, guirnaldas sobre las ventanas. Cada uno mira a
// +Z; los de pared tienen el dorso en z = 0 y los de suelo se apoyan en y = 0.
import { Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import { urlFoto } from "@/lib/arbol/imagen";
import { gorro } from "./sorpresas";
import { caja, capsula, elipsoide, esfera, restar, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { halos } from "./brillos";
import { geometria, malla } from "./malla";

const voxel = (lado: number, partes: Parte[]) => malla(geometria(voxelizar(lado, partes)));
const bloque = (c: Vec3, s: Vec3, color: Parte["c"], m: Parte["m"] = "mate"): Parte => ({ f: caja(c, s), c: color, m });
const hojas = (x: number, y: number, z: number) =>
  ["#1f4d3b", "#285a43", "#326344"][Math.floor(ruido(Math.round(x * 30), Math.round(y * 30), Math.round(z * 30)) * 3)];

/** Cuadro enmarcado con un paisaje nevado, una casita o un corazón. */
export function cuadro(motivo: "paisaje" | "casita" | "corazon", w = 0.55, h = 0.42): Group {
  const marco = (c: Vec3, s: Vec3) => bloque(c, s, "#c6a15b", "metal");
  const pintura: Parte["c"] = (x, y) => {
    const u = x / w, v = y / h;
    if (motivo === "corazon") {
      const [a, b] = [u * 1.5, v * 1.3 + 0.1];
      return (a * a + b * b - 0.45) ** 3 - a * a * b ** 3 < 0 ? "#b3232b" : "#efe3c8";
    }
    if (motivo === "casita") {
      if (Math.abs(u) < 0.35 && v < 0 && v > -0.6) return Math.abs(u) < 0.09 && v < -0.25 ? "#ffd27a" : "#8a3338";
      if (v >= 0 && v < 0.45 - Math.abs(u)) return "#e8f0fc";
      return v < -0.55 ? "#e8f0fc" : "#1c2c52";
    }
    if (v < -0.35 + 0.15 * Math.sin(u * 4)) return "#e8f0fc";
    if (v < 0.25 - Math.abs(u + 0.3) * 1.4 || v < 0.45 - Math.abs(u - 0.35) * 1.6) return "#285a43";
    return Math.hypot(u - 0.45, v - 0.55) < 0.17 ? "#f4ecc8" : "#2b4775";
  };
  const grupo = new Group().add(voxel(0.022, [
    bloque([0, 0, 0.02], [w, h, 0.012], pintura),
    marco([0, h + 0.03, 0.035], [w + 0.06, 0.035, 0.03]), marco([0, -h - 0.03, 0.035], [w + 0.06, 0.035, 0.03]),
    marco([w + 0.03, 0, 0.035], [0.035, h, 0.03]), marco([-w - 0.03, 0, 0.035], [0.035, h, 0.03]),
  ]));
  // Si se le sube una foto, tapa la pintura.
  const lienzo = new Mesh(new PlaneGeometry(w * 2, h * 2), new MeshStandardMaterial({ roughness: 0.6 }));
  lienzo.position.z = 0.046;
  lienzo.visible = false;
  grupo.add(lienzo);
  let puesta = "";
  grupo.userData.accion = "cuadro";
  grupo.userData.foto = (fotoId = "") => {
    if (fotoId === puesta) return;
    puesta = fotoId;
    lienzo.visible = false;
    if (!fotoId) return;
    new TextureLoader().load(urlFoto(fotoId), (textura) => {
      if (puesta !== fotoId) return;
      textura.colorSpace = SRGBColorSpace;
      // Recorte centrado, sin deformar.
      const imagen = textura.image as HTMLImageElement;
      const sobra = imagen.width / imagen.height / (w / h);
      textura.repeat.set(Math.min(1, 1 / sobra), Math.min(1, sobra));
      textura.offset.set((1 - textura.repeat.x) / 2, (1 - textura.repeat.y) / 2);
      lienzo.material.map?.dispose();
      lienzo.material.map = textura;
      lienzo.material.needsUpdate = true;
      lienzo.visible = true;
    });
  };
  return grupo;
}

export function reloj(): Group {
  return new Group().add(voxel(0.018, [
    { f: tubo([[0, 0, 0], [0, 0, 0.07]], 0.33), c: "#5b3a26", m: "satinado" },
    { f: toro([0, 0, 0.08], 0.29, 0.03), c: "#c6a15b", m: "metal" },
    bloque([0, 0, 0.07], [0.19, 0.19, 0.012], "#f2ead8"),
    ...Array.from({ length: 12 }, (_, i) =>
      bloque([Math.sin((i * Math.PI) / 6) * 0.22, Math.cos((i * Math.PI) / 6) * 0.22, 0.09], [0.014, 0.014, 0.01], "#2b2026")),
    { f: capsula([0, 0, 0.1], [-0.02, 0.17, 0.1], 0.012), c: "#161b26" },
    { f: capsula([0, 0, 0.11], [0.11, 0.06, 0.11], 0.016), c: "#161b26" },
    { f: esfera([0, 0, 0.12], 0.028), c: "#c6a15b", m: "metal" },
  ]));
}

/** Guirnalda de pino con bolas y lazos, para colgar sobre una ventana. */
export function festonVentana(ancho = 1.9): Group {
  const punto = (t: number): Vec3 => [t * ancho - ancho / 2, -(Math.sin(t * Math.PI * 2) ** 2) * 0.16, 0.06];
  const piezas = Array.from({ length: 70 }, (_, i): Parte => {
    const [x, y, z] = punto(i / 69);
    return { f: esfera([x, y + (ruido(i, 1, 1) - 0.5) * 0.08, z + (ruido(i, 2, 2) - 0.5) * 0.08], 0.075), c: hojas };
  });
  return new Group().add(voxel(0.028, [
    ...piezas,
    ...[0.12, 0.32, 0.68, 0.88].map((t, i): Parte => {
      const [x, y] = punto(t);
      return { f: esfera([x, y - 0.03, 0.15], 0.055), c: i % 2 ? "#c6a15b" : "#b11112", m: "satinado" };
    }),
    ...[0, 0.5, 1].flatMap((t): Parte[] => {
      const [x, y] = punto(t);
      return [-1, 1].map((s): Parte => ({ f: capsula([x, y, 0.15], [x + s * 0.11, y - 0.14, 0.14], 0.035), c: "#a3232b", m: "tela" }));
    }),
  ]));
}

/** Lámpara de pie con pantalla de tela; se enciende y se apaga. */
export function lampara(): { grupo: Group; encender: (si: boolean) => void } {
  const luz = new PointLight("#ffc27a", 5, 6, 1.6);
  luz.position.set(0, 2.55, 0);
  const aura = halos([new Vector3(0, 2.55, 0)], [new Color("#ffb45a")], 0.7, 0.2);
  const pantalla = (m: Parte["m"]) => voxel(0.035, [{
    f: restar(tubo([[0, 2.38, 0], [0, 2.86, 0]], (t) => 0.42 - t * 0.17), tubo([[0, 2.3, 0], [0, 2.95, 0]], (t) => 0.37 - t * 0.17)),
    c: (_x, y) => (y < 2.45 || y > 2.8 ? "#c6a15b" : "#f4d9a4"), m,
  }]);
  const [encendida, apagada] = [pantalla("luz"), pantalla("tela")];
  apagada.visible = false;
  const grupo = new Group().add(
    voxel(0.035, [
      { f: elipsoide([0, 0.04, 0], [0.3, 0.06, 0.3]), c: "#43251f", m: "satinado" },
      { f: tubo([[0, 0, 0], [0, 2.4, 0]], 0.04), c: "#c6a15b", m: "metal" },
    ]),
    encendida, apagada, luz, aura,
  );
  grupo.userData.accion = "lampara";
  return {
    grupo,
    encender(si) {
      luz.intensity = si ? 5 : 0;
      encendida.visible = aura.visible = si;
      apagada.visible = !si;
    },
  };
}

export function planta(flor = true): Group {
  const hojarasca = Array.from({ length: 46 }, (_, i): Parte => {
    const a = i * 2.4, t = i / 45, r = 0.34 * (1 - t * 0.6);
    const p: Vec3 = [Math.sin(a) * r, 0.5 + t * 0.62, Math.cos(a) * r];
    return { f: capsula([0, 0.42 + t * 0.4, 0], p, 0.045), c: flor && t > 0.82 ? "#c0262c" : hojas };
  });
  return new Group().add(voxel(0.03, [
    { f: tubo([[0, 0, 0], [0, 0.42, 0]], (t) => 0.18 + t * 0.07), c: "#a4553a", m: "satinado" },
    { f: toro([0, 0.02, 0], 0.001, 0.001), c: "#a4553a" },
    bloque([0, 0.44, 0], [0.24, 0.025, 0.24], "#8b432d"),
    ...hojarasca,
  ]));
}

export function cascanueces() {
  const cuerpo = voxel(0.022, [
    bloque([0, 0.04, 0], [0.19, 0.04, 0.13], "#285a43"),
    ...[-0.07, 0.07].flatMap((x): Parte[] => [
      bloque([x, 0.13, 0.02], [0.055, 0.05, 0.08], "#161b26", "satinado"),
      bloque([x, 0.32, 0], [0.05, 0.15, 0.055], "#e4d5b8"),
    ]),
    bloque([0, 0.62, 0], [0.15, 0.16, 0.09], "#a3232b", "tela"),
    bloque([0, 0.62, 0.1], [0.02, 0.15, 0.01], "#c6a15b", "metal"),
    bloque([0, 0.49, 0.1], [0.155, 0.025, 0.012], "#161b26"),
    ...[-0.2, 0.2].map((x) => bloque([x, 0.6, 0], [0.045, 0.16, 0.055], "#8a171d", "tela")),
    bloque([0, 0.91, 0], [0.115, 0.12, 0.095], "#e8b98f"),
    bloque([0, 0.9, 0.11], [0.08, 0.018, 0.012], "#43251f"),
    ...[-0.05, 0.05].map((x) => bloque([x, 0.96, 0.1], [0.018, 0.018, 0.012], "#161b26")),
    bloque([0, 1.16, 0], [0.13, 0.14, 0.11], "#161b26", "satinado"),
    bloque([0, 1.06, 0.01], [0.14, 0.02, 0.12], "#c6a15b", "metal"),
    { f: esfera([0, 1.34, 0], 0.045), c: "#b11112" },
  ]);
  const mandibula = voxel(0.022, [bloque([0, 0.84, 0.095], [0.1, 0.05, 0.025], "#f2ead8"), bloque([0, 0.86, 0.12], [0.07, 0.012, 0.008], "#8a3a3a")]);
  const figura = new Group().add(cuerpo, mandibula);
  const grupo = new Group().add(figura);
  grupo.userData.accion = "cascanueces";
  let desde = -10, baile = false;
  return {
    grupo,
    /** Parte una nuez; `bailar` si toca celebrarlo. */
    comer(bailar: boolean) {
      desde = performance.now() / 1000;
      baile = bailar;
    },
    animar() {
      const t = performance.now() / 1000 - desde;
      // Abre, espera la nuez y muerde.
      mandibula.position.y = t < 0.55 ? -0.09 * Math.min(1, t * 5) : -0.09 * Math.max(0, 1 - (t - 0.55) * 14);
      const salta = t > 0.6 && t < (baile ? 2.8 : 1.1);
      figura.position.y = salta ? Math.abs(Math.sin((t - 0.6) * 9)) * 0.12 : 0;
      figura.rotation.y = salta && baile ? (t - 0.6) * 5.7 : 0;
    },
  };
}

/** Perchero de madera torneada de 1,75 m, con abrigo, bufanda y gorro. */
export function perchero() {
  const madera: Parte["c"] = (x, y, z) => (ruido(Math.round(x * 40), Math.round(y * 9), Math.round(z * 40)) > 0.6 ? "#6e4432" : "#5b3a26");
  const laton = (c: Vec3, r: number): Parte => ({ f: esfera(c, r), c: "#c6a15b", m: "metal" });
  const pano: Parte["c"] = (x, y, z) => (ruido(Math.round(x * 26), Math.round(y * 26), Math.round(z * 26)) > 0.62 ? "#27405a" : "#2d4a68");
  const lana: Parte["c"] = (_x, y) => (Math.floor(y * 14) % 2 ? "#a3232b" : "#e4d5b8");
  const grupo = new Group().add(voxel(0.022, [
    // Cuatro patas curvas y fuste torneado.
    ...[0, 1, 2, 3].map((i): Parte => {
      const a = (i * Math.PI) / 2 + 0.78, s = Math.sin(a), c = Math.cos(a);
      return { f: tubo([[0, 0.34, 0], [s * 0.18, 0.2, c * 0.18], [s * 0.36, 0.05, c * 0.36], [s * 0.42, 0.04, c * 0.42]], 0.038), c: madera, m: "satinado" };
    }),
    { f: tubo([[0, 0.25, 0], [0, 3.02, 0]], 0.05), c: madera, m: "satinado" },
    ...[0.34, 0.5, 1.5, 2.55, 2.96].map((y): Parte => ({ f: toro([0, y, 0], 0.052, 0.024, "y"), c: "#6e4432", m: "satinado" })),
    laton([0, 3.1, 0], 0.085),
    // Ganchos curvos con bolita.
    ...[0, 1, 2, 3].flatMap((i): Parte[] => {
      const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
      return [
        { f: tubo([[0, 2.74, 0], [s * 0.2, 2.7, c * 0.2], [s * 0.3, 2.82, c * 0.3]], 0.026), c: "#c6a15b", m: "metal" },
        laton([s * 0.3, 2.84, c * 0.3], 0.042),
      ];
    }),
    // Abrigo colgado por el cuello en el gancho de la izquierda.
    { f: capsula([-0.31, 2.7, -0.02], [-0.33, 2.5, -0.02], 0.09, 0.19), c: pano, m: "tela" },
    { f: tubo([[-0.33, 2.52, -0.02], [-0.36, 1.45, -0.02]], (t) => 0.19 + t * 0.07), c: pano, m: "tela" },
    { f: capsula([-0.45, 2.48, 0.04], [-0.55, 1.68, 0.08], 0.075, 0.062), c: pano, m: "tela" },
    { f: toro([-0.55, 1.66, 0.08], 0.05, 0.022, "y"), c: "#e4d5b8", m: "tela" },
    ...[-1, 1].map((s): Parte => ({ f: capsula([-0.31 + s * 0.1, 2.56, 0.14], [-0.33, 2.2, 0.19], 0.032), c: "#1f3350", m: "tela" })),
    ...[2.08, 1.88, 1.68].map((y) => laton([-0.34, y, 0.21], 0.028)),
    bloque([-0.21, 1.72, 0.2], [0.07, 0.012, 0.02], "#1f3350"),
    // Bufanda a rayas sobre el gancho de la derecha, con flecos.
    { f: tubo([[0.33, 2.86, 0.04], [0.36, 2.4, 0.08], [0.33, 1.86, 0.1]], 0.055), c: lana, m: "tela" },
    { f: tubo([[0.32, 2.86, -0.04], [0.3, 2.5, -0.1], [0.31, 2.14, -0.11]], 0.05), c: lana, m: "tela" },
    ...[-0.035, 0, 0.035].map((d): Parte => ({ f: capsula([0.33 + d, 1.86, 0.1], [0.33 + d * 1.6, 1.74, 0.1], 0.012), c: "#e4d5b8", m: "tela" })),
  ]));
  // El gorro cuelga del gancho de delante, a la altura de la mano.
  const sombrero = gorro();
  sombrero.position.set(0, 2.66, 0.34);
  sombrero.rotation.z = 0.22;
  grupo.add(sombrero);
  grupo.userData.accion = "perchero";
  return { grupo, gorro: sombrero };
}

/** Lámpara colgante: cadena, pantalla de latón y la bombilla que da la luz. */
export function colgante(): { grupo: Group; encender: (si: boolean) => void } {
  const LARGO = 1.45;
  const bombillo = (m: Parte["m"], color: string) => voxel(0.025, [{ f: elipsoide([0, -LARGO - 0.09, 0], [0.1, 0.13, 0.1]), c: color, m }]);
  const [encendido, apagado] = [bombillo("luz", "#ffd9a0"), bombillo("vidrio", "#b9a78a")];
  apagado.visible = false;
  const cuerpo = voxel(0.03, [
    { f: elipsoide([0, -0.03, 0], [0.16, 0.05, 0.16]), c: "#c6a15b", m: "metal" },
    ...Array.from({ length: 11 }, (_, i): Parte => ({ f: toro([0, -0.11 - i * 0.1, 0], 0.035, 0.012, i % 2 ? "x" : "z"), c: "#8a6a42", m: "metal" })),
    {
      f: restar(
        tubo([[0, -LARGO + 0.24, 0], [0, -LARGO - 0.08, 0]], (t) => 0.14 + t * 0.34),
        tubo([[0, -LARGO + 0.2, 0], [0, -LARGO - 0.2, 0]], (t) => 0.09 + t * 0.4),
      ),
      c: (_x, y) => (y < -LARGO - 0.01 || y > -LARGO + 0.16 ? "#c6a15b" : "#2f5b48"), m: "satinado",
    },
  ]);
  const aura = halos([new Vector3(0, -LARGO - 0.1, 0)], [new Color("#ffc47a")], 0.9, 0.45);
  const luz = new PointLight("#ffc98a", 14, 12, 1.5);
  luz.position.y = -LARGO - 0.3;
  const grupo = new Group().add(cuerpo, encendido, apagado, aura, luz);
  return {
    grupo,
    encender(si) {
      luz.intensity = si ? 14 : 0;
      encendido.visible = aura.visible = si;
      apagado.visible = !si;
    },
  };
}
