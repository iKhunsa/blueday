// Lo que se usa con las manos: la taza de chocolatada y el rincón del televisor
// (mueble, videocasetera y dos casetes). Medidas reales, 1 u ≈ 55 cm.
import {
  BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Vector3,
} from "three";
import { caja, restar, toro, tubo } from "@/lib/arbol/voxel/formas";
import { ruido, voxelizar, type Parte, type Vec3 } from "@/lib/arbol/voxel/rejilla";
import { cm } from "@/lib/arbol/unidades";
import { halos } from "./brillos";
import { geometria, malla } from "./malla";

const voxel = (lado: number, partes: Parte[]) => malla(geometria(voxelizar(lado, partes)));
const bloque = (c: Vec3, s: Vec3, color: Parte["c"], m: Parte["m"] = "mate"): Parte => ({ f: caja(c, s), c: color, m });

/** Caja invisible, más grande que el objeto, para acertarle sin puntería. */
function agarre(tam: Vec3, centro: Vec3) {
  const m = new Mesh(new BoxGeometry(...tam), new MeshBasicMaterial({ visible: false }));
  m.position.set(...centro);
  return m;
}

/** Taza de 10 cm con chocolatada caliente. Origen en la base. */
export function taza() {
  const alto = cm(10), r = cm(4.6);
  const cascara = voxel(0.008, [
    {
      f: restar(tubo([[0, 0, 0], [0, alto, 0]], r), tubo([[0, 0.025, 0], [0, alto + 0.1, 0]], r - 0.016)),
      c: (_x, y) => (y > alto * 0.38 && y < alto * 0.62 ? "#e4d5b8" : "#a3232b"), m: "satinado",
    },
    { f: toro([r + 0.022, alto * 0.52, 0], 0.042, 0.012), c: "#a3232b", m: "satinado" },
  ]);
  const chocolate = new Mesh(new CylinderGeometry(r - 0.014, r - 0.014, 0.012, 20), new MeshStandardMaterial({ color: "#6b3a1f", roughness: 0.3 }));
  // Malvaviscos flotando.
  for (const [x, z] of [[0.022, 0.012], [-0.018, -0.02], [-0.012, 0.028]]) {
    const nube = new Mesh(new BoxGeometry(0.022, 0.018, 0.022), new MeshStandardMaterial({ color: "#fbf3e6", roughness: 0.8 }));
    nube.position.set(x, 0.01, z);
    nube.rotation.y = x * 40;
    chocolate.add(nube);
  }
  const vapor = Array.from({ length: 10 }, () => {
    const v = new Mesh(new BoxGeometry(0.008, 0.008, 0.008), new MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }));
    v.raycast = () => {};
    return v;
  });
  const grupo = new Group().add(cascara, chocolate, ...vapor, agarre([0.4, 0.4, 0.4], [0, 0.15, 0]));
  grupo.userData.accion = "taza";
  let nivel = 1;
  /** 1 = llena, 0 = vacía. */
  const llenar = (n: number) => {
    nivel = n;
    chocolate.position.y = 0.035 + (alto - 0.055) * n;
    chocolate.visible = n > 0.02;
  };
  const animar = (t: number) => vapor.forEach((v, i) => {
    const fase = (t * 0.22 + i / vapor.length) % 1;
    v.position.set(Math.sin(fase * 9 + i) * 0.025, alto + fase * 0.22, Math.cos(fase * 7 + i * 2) * 0.025);
    v.material.opacity = nivel > 0.02 ? 0.22 * Math.sin(fase * Math.PI) : 0;
  });
  llenar(1);
  // Cada taza recuerda cuántos sorbos le quedan.
  grupo.userData.taza = { llenar, sorbos: 4, alto, radio: r };
  return { grupo, llenar, animar };
}

/** Casete VHS (18,7 × 10,3 × 2,5 cm) tumbado, con su etiqueta hacia arriba. */
function casete(etiqueta: string, numero: number) {
  const [ancho, grueso, largo] = [cm(10.3), cm(2.5), cm(18.7)];
  const cuerpo = voxel(0.006, [
    bloque([0, grueso / 2, 0], [ancho / 2, grueso / 2, largo / 2], "#1b1d24", "satinado"),
    bloque([0, grueso + 0.003, 0], [ancho * 0.32, 0.004, largo * 0.4], "#efe6d2"),
    bloque([0, grueso + 0.009, -largo * 0.28], [ancho * 0.32, 0.004, largo * 0.07], etiqueta),
    ...Array.from({ length: numero }, (_, i) =>
      bloque([(i - (numero - 1) / 2) * 0.035, grueso + 0.009, largo * 0.12], [0.008, 0.004, 0.035], "#1b1d24")),
  ]);
  const grupo = new Group().add(cuerpo, agarre([ancho + 0.08, 0.14, largo + 0.06], [0, 0.04, 0]));
  grupo.userData.accion = `cinta${numero - 1}`;
  return grupo;
}

export function rinconTele() {
  const madera: Parte["c"] = (x) => (Math.floor(x * 7 + 30) % 2 ? "#643c2d" : "#573427");
  const alto = cm(50);
  const mueble = voxel(0.025, [
    bloque([0, alto - 0.03, 0], [1.05, 0.035, 0.42], madera, "satinado"),
    bloque([0, 0.12, 0], [1.02, 0.03, 0.4], madera),
    bloque([0, 0.48, -0.02], [1.0, 0.025, 0.38], madera),
    bloque([0, alto / 2, -0.38], [1.0, alto / 2, 0.025], "#3a241c"),
    ...[-1.02, -0.45, 0.45, 1.02].map((x) => bloque([x, alto / 2, 0], [0.03, alto / 2, 0.4], madera)),
    // Cintas y libros en los huecos.
    ...[-0.93, -0.84, -0.75, -0.66, 0.56, 0.65, 0.74].map((x, i) =>
      bloque([x, 0.29, 0], [0.038, 0.14 + ruido(i, 1, 1) * 0.02, 0.25], ["#8a171d", "#285a43", "#2d4658", "#c6a15b"][i % 4])),
  ]);
  // Videocasetera de 43 × 9 × 30 cm.
  const videoY = 0.505, frente = 0.34;
  const video = new Group().add(
    voxel(0.012, [
      bloque([0, videoY + cm(4.5), 0.06], [cm(21.5), cm(4.5), cm(15)], "#2a2d36", "metal"),
      bloque([-0.07, videoY + cm(5.5), frente], [cm(10), 0.022, 0.012], "#07080b"),
      bloque([0.25, videoY + cm(5.5), frente], [0.07, 0.025, 0.008], "#3fe0a0", "luz"),
      ...[0.18, 0.25, 0.32].map((x) => bloque([x, videoY + cm(2), frente], [0.022, 0.014, 0.012], "#c6c9d2", "metal")),
    ]),
    agarre([0.95, 0.34, 0.3], [0, videoY + 0.08, 0.36]),
  );
  video.userData.accion = "video";

  // Televisor de tubo de 70 cm con carcasa de madera.
  const tvX = -0.34, tvY = alto;
  const carcasa = voxel(0.022, [
    { f: restar(caja([tvX, tvY + 0.52, 0], [0.66, 0.5, 0.33], 0.05), caja([tvX - 0.1, tvY + 0.55, 0.36], [0.47, 0.37, 0.1])), c: madera, m: "satinado" },
    bloque([tvX - 0.1, tvY + 0.55, 0.245], [0.48, 0.38, 0.012], "#0b0d12"),
    ...[0.72, 0.52].map((y): Parte => ({ f: tubo([[tvX + 0.51, tvY + y, 0.3], [tvX + 0.51, tvY + y, 0.37]], 0.055), c: "#c6a15b", m: "metal" })),
    ...[0.34, 0.29, 0.24, 0.19].map((y) => bloque([tvX + 0.51, tvY + y, 0.335], [0.08, 0.008, 0.008], "#161b26")),
    ...[-1, 1].map((s): Parte => ({ f: tubo([[tvX + s * 0.05, tvY + 1.0, 0], [tvX + s * 0.42, tvY + 1.5, 0]], 0.012), c: "#c6c9d2", m: "metal" })),
  ]);
  const imagen = new MeshBasicMaterial({ color: "#10141d" });
  const pantalla = new Mesh(new BoxGeometry(0.92, 0.72, 0.01), imagen);
  pantalla.position.set(tvX - 0.1, tvY + 0.55, 0.29);
  const resplandor = new PointLight("#9fc4ff", 0, 4, 1.6);
  resplandor.position.set(tvX - 0.1, tvY + 0.55, 0.75);
  const aura = halos([new Vector3(tvX - 0.1, tvY + 0.55, 0.4)], [new Color("#7fb0ff")], 1.8, 0.35);
  aura.visible = false;
  const tele = new Group().add(carcasa, pantalla, resplandor, aura);
  tele.userData.accion = "tele";

  const cintas = [casete("#b32d35", 1), casete("#2f8f5b", 2)];
  cintas.forEach((c, i) => {
    c.position.set(0.55 + i * 0.27, alto + 0.005, 0.08);
    c.rotation.y = i ? -0.12 : 0.1;
  });

  let encendida = false;
  return {
    grupo: new Group().add(mueble, video, tele, ...cintas),
    cintas,
    /** Boca de la videocasetera, en coordenadas del grupo. */
    ranura: new Vector3(-0.07, videoY + cm(5.5), frente),
    encender: (si: boolean) => {
      encendida = si;
      aura.visible = si;
      resplandor.intensity = si ? 3 : 0;
      if (!si) imagen.color.set("#10141d");
    },
    animar: (t: number) => {
      if (encendida) imagen.color.set("#8fb6f0").multiplyScalar(0.85 + 0.25 * ruido(Math.floor(t * 8), 1, 1));
    },
  };
}

/** Radio de madera de 40 cm. Origen en la base; el frente mira a +Z. */
export function radioSala() {
  const cuerpo = voxel(0.014, [
    { f: caja([0, 0.2, 0], [0.36, 0.2, 0.13], 0.05), c: (x) => (Math.floor(x * 14 + 40) % 2 ? "#6e4432" : "#643c2d"), m: "satinado" },
    bloque([-0.12, 0.2, 0.13], [0.19, 0.14, 0.012], "#c9ab74", "tela"),
    ...[-3, -2, -1, 0, 1, 2, 3].map((n) => bloque([-0.12, 0.2 + n * 0.04, 0.145], [0.19, 0.007, 0.006], "#43251f")),
    bloque([0.21, 0.27, 0.13], [0.1, 0.055, 0.012], "#ffd489", "luz"),
    bloque([0.23, 0.27, 0.145], [0.006, 0.05, 0.005], "#b11112"),
    ...[0.15, 0.28].map((x): Parte => ({ f: tubo([[x, 0.12, 0.12], [x, 0.12, 0.175]], 0.04), c: "#c6a15b", m: "metal" })),
    { f: tubo([[0.3, 0.39, 0], [0.52, 0.72, 0]], 0.008), c: "#c6c9d2", m: "metal" },
    { f: toro([0, 0.42, 0], 0.11, 0.014), c: "#c6a15b", m: "metal" },
  ]);
  // Notas que salen mientras suena.
  const notas = Array.from({ length: 4 }, () => {
    const n = voxel(0.012, [
      { f: caja([0, 0, 0], [0.022, 0.016, 0.008]), c: "#ffd989", m: "luz" },
      { f: caja([0.018, 0.04, 0], [0.005, 0.042, 0.006]), c: "#ffd989", m: "luz" },
    ]);
    n.castShadow = false;
    n.raycast = () => {};
    return n;
  });
  const grupo = new Group().add(cuerpo, ...notas, agarre([0.85, 0.55, 0.4], [0, 0.22, 0.05]));
  grupo.userData.accion = "radio";
  const animar = (t: number, sonando: boolean) => notas.forEach((n, i) => {
    const fase = (t * 0.35 + i / notas.length) % 1;
    n.visible = sonando;
    n.position.set(-0.2 + i * 0.13 + Math.sin(fase * 7 + i) * 0.04, 0.45 + fase * 0.4, 0.16);
    n.scale.setScalar(Math.sin(fase * Math.PI));
  });
  return { grupo, animar };
}
