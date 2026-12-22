// Cosas pequeñas que se tocan: las velas, con su luz, y un billete perdido.
import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PointLight, SphereGeometry, SRGBColorSpace, Vector3,
} from "three";
import { halos } from "./brillos";

const CERA = new MeshStandardMaterial({ color: "#e4d5b8", roughness: 0.55, emissive: "#3a2a14" });
const MECHA = new MeshStandardMaterial({ color: "#2a1c12" });
const FUEGO = new MeshBasicMaterial({ color: new Color("#ffd489").multiplyScalar(2.2), toneMapped: false });
const invisible = new MeshBasicMaterial({ visible: false });

/** Velas juntas con una sola luz para todas. `orden` es el bit de la primera. */
export function candelero(orden: number, velas: [x: number, base: number, z: number, alto: number][]) {
  const grupo = new Group();
  const luz = new PointLight("#ff9a40", 0, 3.6, 1.8);
  const llamas = velas.map(([x, base, z, alto], i) => {
    const vela = new Group();
    vela.position.set(x, base, z);
    Object.assign(vela.userData, { accion: "vela", vela: orden + i, alto });
    const cera = new Mesh(new CylinderGeometry(0.042, 0.048, alto, 14), CERA);
    cera.position.y = alto / 2;
    const mecha = new Mesh(new CylinderGeometry(0.005, 0.005, 0.035, 6), MECHA);
    mecha.position.y = alto + 0.015;
    const llama = new Group();
    llama.position.y = alto + 0.07;
    const gota = new Mesh(new SphereGeometry(0.022, 10, 10), FUEGO);
    gota.scale.y = 2.1;
    llama.add(gota, halos([new Vector3()], [new Color("#ff9a40")], 0.22, 0.45));
    const agarre = new Mesh(new BoxGeometry(0.16, alto + 0.22, 0.16), invisible);
    agarre.position.y = (alto + 0.14) / 2;
    vela.add(cera, mecha, llama, agarre);
    grupo.add(vela);
    return llama;
  });
  const medio = velas.reduce((s, [x, base, z, alto]) => s.add(new Vector3(x, base + alto + 0.12, z)), new Vector3()).divideScalar(velas.length);
  luz.position.copy(medio);
  grupo.add(luz);
  let prendidas = velas.length;
  return {
    grupo,
    /** `apagadas`: un bit por cada vela de la casa. */
    encender(apagadas: number) {
      prendidas = 0;
      llamas.forEach((llama, i) => {
        llama.visible = !(apagadas & (1 << (orden + i)));
        if (llama.visible) prendidas++;
      });
    },
    animar(t: number) {
      llamas.forEach((llama, i) => {
        const tiembla = Math.sin(t * 11 + i * 2.3) * 0.08 + Math.sin(t * 17 + i) * 0.05;
        llama.scale.set(1 - tiembla * 0.5, 1 + tiembla, 1 - tiembla * 0.5);
      });
      luz.intensity = prendidas * 0.75 * (1 + Math.sin(t * 9) * 0.06);
    },
  };
}

/** Un billete de juguete de 100, del banco del Polo Norte. */
function dibujo(): CanvasTexture {
  const lienzo = document.createElement("canvas");
  lienzo.width = 512;
  lienzo.height = 224;
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#cfe0bd";
  ctx.fillRect(0, 0, 512, 224);
  ctx.strokeStyle = "#2f5b3c";
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 200);
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 460, 172);
  ctx.beginPath();
  ctx.ellipse(256, 112, 70, 76, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#2f5b3c";
  ctx.textAlign = "center";
  ctx.font = "bold 76px Georgia, serif";
  ctx.fillText("$100", 256, 138);
  ctx.font = "bold 42px Georgia, serif";
  for (const [x, y] of [[82, 74], [430, 74], [82, 184], [430, 184]]) ctx.fillText("100", x, y);
  ctx.font = "18px Georgia, serif";
  ctx.fillText("BANCO DEL POLO NORTE", 256, 52);
  ctx.fillText("★ cien sonrisas ★", 256, 196);
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

/** El billete, de cara a +Z; tumbado se deja en el suelo. */
export function billete() {
  const papel = new Mesh(new PlaneGeometry(0.34, 0.15), new MeshStandardMaterial({ map: dibujo(), roughness: 0.8, side: DoubleSide, emissive: "#16220f" }));
  const agarre = new Mesh(new BoxGeometry(0.55, 0.4, 0.14), invisible);
  const grupo = new Group().add(papel, agarre);
  grupo.userData.accion = "billete";
  return grupo;
}

/** Encendedor de bolsillo; su llama se muestra al raspar la piedra. */
export function encendedor() {
  const metal = new MeshStandardMaterial({ color: "#c9cdd3", metalness: 0.8, roughness: 0.3 });
  const cuerpo = new Mesh(new BoxGeometry(0.05, 0.11, 0.026), new MeshStandardMaterial({ color: "#a3232b", roughness: 0.35 }));
  const boca = new Mesh(new BoxGeometry(0.052, 0.028, 0.028), metal);
  boca.position.y = 0.069;
  const rueda = new Mesh(new CylinderGeometry(0.012, 0.012, 0.022, 12).rotateX(Math.PI / 2), MECHA);
  rueda.position.set(0.012, 0.09, 0);
  const llama = new Group();
  llama.position.set(-0.01, 0.125, 0);
  const gota = new Mesh(new SphereGeometry(0.016, 10, 10), FUEGO);
  gota.scale.y = 2.2;
  llama.add(gota, halos([new Vector3()], [new Color("#ff9a40")], 0.18, 0.55));
  const grupo = new Group().add(cuerpo, boca, rueda, llama);
  grupo.traverse((o) => (o.raycast = () => {}));
  return { grupo, llama };
}
