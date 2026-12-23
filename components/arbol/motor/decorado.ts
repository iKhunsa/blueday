// La sala. `frente` es lo que queda detrás de la cámara del editor y
// solo se ve al recorrer el lugar en primera persona.
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Shape, ShapeGeometry, SpotLight, Vector3,
} from "three";
import type { Zona } from "@/lib/arbol/caminar";
import { ruido } from "@/lib/arbol/voxel/rejilla";
import { halos } from "./brillos";
import { trineoMagico } from "./trineo";
import { ladron } from "./ladron";
import { peluche as nessi } from "./peluche";
import { billete, candelero } from "./tesoros";
import { cascanueces, colgante, cuadro, festonVentana, lampara, perchero, planta } from "./adornos";
import { exterior, porche } from "./exterior";
import { gato } from "./gato";
import { gatoNegro } from "./gatoNegro";
import { radioSala, rinconTele, taza } from "./interactivos";
import { tocon } from "./talla";
import { leerRadio } from "@/lib/arbol/radio";
import { alfombra, chimenea, estanteria, HUECO, interruptor, mesita, puerta, sofa, ventana } from "./muebles";
import { bloque, bloques, liso, plano, type Medida } from "./piezas3d";

export type Escenario3D = {
  grupo: Group;
  frente: Group;
  /** Por dónde se puede caminar y con qué se choca. */
  zona: Zona;
  animar: (t: number) => void;
  /** Coloca la tecla del interruptor, si la escena tiene uno. */
  pulsar?: (encendida: boolean) => void;
  /** Qué ventanas están abiertas (un bit cada una) y si la sala está a oscuras. */
  ventanas?: (abiertas: number, aOscuras: boolean) => void;
  avivar?: () => void;
  lampara?: (encendida: boolean) => void;
  cascanueces?: (bailar: boolean) => void;
  /** Las lámparas del techo. */
  luzDeTecho: (encendida: boolean) => void;
  /** Ventanas por las que se puede saltar (centro y hacia dónde dan), y el terreno de fuera. */
  saltos?: { x: number; z: number; nx: number; nz: number; bit: number }[];
  trineo?: ReturnType<typeof trineoMagico>;
  afuera?: Zona;
  /** Qué velas están apagadas, un bit cada una. */
  velas?: (apagadas: number) => void;
  /** 0 cerrada, 1 abierta del todo. */
  puerta?: (cuanto: number) => void;
  /** El gorro que cuelga del perchero. */
  gorro?: Group;
  talla?: ReturnType<typeof tocon>;
  taza?: ReturnType<typeof taza>;
  rincon?: ReturnType<typeof rinconTele>;
};

const X = 7, Z0 = -2.7, Z1 = 11;
export const ALTO_SALA = 7.3;
const ALTO_VENTANA = 3.45;
/** Posición de las ventanas: x en la pared del fondo y z en la izquierda. */
const VENTANA_FONDO = -2.85;
const VENTANAS_LADO = [1.2, 6.6];

const en = (objeto: Group, x: number, y: number, z: number, giro = 0) => {
  objeto.position.set(x, y, z);
  objeto.rotation.y = giro;
  return objeto;
};

/** Tablones con junta, tres tonos, cortes a distinta altura y vetas. */
function suelo(): Group {
  const tonos = ["#6b442f", "#744c35", "#60392a", "#7a5238"];
  const porTono = tonos.map(() => [] as [Medida, Medida][]);
  const vetas: [Medida, Medida][] = [];
  // Las tablas acaban justo en las paredes: desde fuera no asoma nada.
  for (let i = 0; i < Math.ceil((2 * X) / 0.56); i++) {
    const x0 = -X + i * 0.56, ancho = Math.min(0.545, X - x0), x = x0 + ancho / 2;
    let z = Z0 - ruido(i, 1, 1) * 2;
    for (let n = 0; z < Z1; n++) {
      const largo = 2.4 + ruido(i, n, 2) * 2.6;
      const [desde, hasta] = [Math.max(Z0, z), Math.min(Z1, z + largo - 0.015)];
      if (hasta > desde) {
        porTono[Math.floor(ruido(i, n, 3) * tonos.length)].push([[ancho, 0.2, hasta - desde], [x, -0.1, (desde + hasta) / 2]]);
        for (let v = 0; v < 3; v++) {
          const veta = Math.min(0.3 + ruido(v, i, n) * 0.9, hasta - desde);
          const centro = Math.min(hasta - veta / 2, Math.max(desde + veta / 2, z + ruido(n, v, i) * largo));
          vetas.push([[0.012, 0.002, veta], [x + (ruido(i, v, n) - 0.5) * ancho * 0.7, 0.001, centro]]);
        }
      }
      z += largo;
    }
  }
  return new Group().add(
    bloque([2 * X, 0.18, Z1 - Z0], [0, -0.12, (Z0 + Z1) / 2], liso("#2a1916")),
    ...porTono.map((l, i) => bloques(l, liso(tonos[i], { roughness: 0.55 }))),
    bloques(vetas, liso("#4c2d20", { roughness: 0.6 })),
  );
}

/** Pared con zócalo de cuarterones, molduras y listones; mira a +Z. `huecos`: centros de las ventanas. */
function pared(ancho: number, huecos: number[] = []): Group {
  const listones: [Medida, Medida][] = [], cuarterones: [Medida, Medida][] = [], muro: [Medida, Medida][] = [];
  for (let x = -ancho / 2 + 0.55; x < ancho / 2; x += 1.15) {
    if (huecos.every((h) => Math.abs(x - h) > HUECO.ancho / 2 + 0.3))
      listones.push([[0.09, ALTO_SALA - 2.1, 0.06], [x, 1.75 + (ALTO_SALA - 2.1) / 2, 0.11]]);
    cuarterones.push([[0.82, 0.86, 0.05], [x + 0.57, 0.84, 0.2]]);
  }
  // El muro se arma alrededor de los huecos.
  const [abajo, arriba] = [ALTO_VENTANA - HUECO.alto / 2, ALTO_VENTANA + HUECO.alto / 2];
  let desde = -ancho / 2;
  for (const h of [...huecos].sort((a, b) => a - b)) {
    const hasta = h - HUECO.ancho / 2;
    muro.push([[hasta - desde, ALTO_SALA, 0.16], [(desde + hasta) / 2, ALTO_SALA / 2, 0]]);
    muro.push([[HUECO.ancho, abajo, 0.16], [h, abajo / 2, 0]]);
    muro.push([[HUECO.ancho, ALTO_SALA - arriba, 0.16], [h, (ALTO_SALA + arriba) / 2, 0]]);
    desde = h + HUECO.ancho / 2;
  }
  muro.push([[ancho / 2 - desde, ALTO_SALA, 0.16], [(desde + ancho / 2) / 2, ALTO_SALA / 2, 0]]);
  return new Group().add(
    bloques(muro, liso("#47202a", { roughness: 0.92 })),
    bloque([ancho, 1.45, 0.14], [0, 0.72, 0.12], liso("#43251f")),
    bloques(cuarterones, liso("#4a2a22")),
    bloques(listones, liso("#552731")),
    bloques([
      [[ancho, 0.1, 0.24], [0, 1.5, 0.18]], [[ancho, 0.05, 0.3], [0, 1.57, 0.2]], [[ancho, 0.24, 0.24], [0, 0.12, 0.18]],
      [[ancho, 0.22, 0.26], [0, ALTO_SALA - 0.11, 0.18]], [[ancho, 0.07, 0.36], [0, ALTO_SALA - 0.26, 0.2]],
    ], liso("#946549", { roughness: 0.65 })),
  );
}

let reja: CanvasTexture | null = null;

/** La sombra de la ventana sobre el suelo: cuatro cristales de borde suave. */
function texturaVentana(): CanvasTexture {
  if (reja) return reja;
  const lienzo = document.createElement("canvas");
  lienzo.width = 128;
  lienzo.height = 192;
  const ctx = lienzo.getContext("2d")!;
  ctx.filter = "blur(6px)";
  for (const x of [16, 68])
    for (const y of [16, 100]) {
      const brillo = ctx.createLinearGradient(0, y, 0, y + 76);
      brillo.addColorStop(0, "rgba(255,255,255,0.9)");
      brillo.addColorStop(1, "rgba(255,255,255,0.35)");
      ctx.fillStyle = brillo;
      ctx.fillRect(x, y, 44, 76);
    }
  return (reja = new CanvasTexture(lienzo));
}

/** La luz de fuera que entra por una ventana: un foco y su mancha en el suelo. */
function claroDeVentana(x: number, z: number, giro: number, color: string) {
  const dentro = new Vector3(Math.sin(giro), 0, Math.cos(giro));
  const foco = new SpotLight(color, 0, 11, 0.55, 0.8, 1.2);
  foco.position.set(x, ALTO_VENTANA + 1.4, z).addScaledVector(dentro, -1.4);
  foco.target.position.set(x, 0, z).addScaledVector(dentro, 2.6);
  const mancha = new Mesh(
    new PlaneGeometry(1.8, 2.9),
    new MeshBasicMaterial({ map: texturaVentana(), color, transparent: true, blending: AdditiveBlending, depthWrite: false }),
  );
  mancha.rotation.set(-Math.PI / 2, 0, giro);
  mancha.position.set(x, 0.035, z).addScaledVector(dentro, 2.1);
  mancha.raycast = () => {};
  return {
    grupo: new Group().add(foco, foco.target, mancha),
    encender(aOscuras: boolean) {
      foco.intensity = aOscuras ? 26 : 3;
      mancha.material.opacity = aOscuras ? 0.2 : 0.03;
    },
  };
}

/** Lo que solo se ve saliendo: tejado nevado, hastiales y luces en el alero. */
function tejado(): Group {
  const largo = Z1 - Z0 + 0.9, medio = (Z0 + Z1) / 2;
  const nieve = new MeshStandardMaterial({ color: "#a9b8d6", roughness: 0.9, emissive: "#141c2e" });
  const madera = new MeshStandardMaterial({ color: "#47202a", roughness: 0.9, emissive: "#160c10", side: DoubleSide });
  const vuelo = X + 0.6, alto = 3.2, faldon = Math.hypot(vuelo, alto);
  const agua = (lado: 1 | -1) => {
    const m = new Mesh(new BoxGeometry(faldon, 0.3, largo), nieve);
    m.position.set((lado * vuelo) / 2, ALTO_SALA + 0.25 + alto / 2, medio);
    m.rotation.z = -lado * Math.atan2(alto, vuelo);
    return m;
  };
  const triangulo = new Shape().moveTo(-X, 0).lineTo(X, 0).lineTo(0, alto * (X / vuelo));
  const hastiales = [Z0, Z1].map((z) => {
    const m = new Mesh(new ShapeGeometry(triangulo), madera);
    m.position.set(0, ALTO_SALA + 0.2, z);
    return m;
  });
  const bombillas: Vector3[] = [], colores: Color[] = [];
  const PALETA = ["#ff5a4a", "#ffc04a", "#5fd08a", "#5aa8ff"];
  const tira = (desde: Vector3, hasta: Vector3) => {
    const n = Math.round(desde.distanceTo(hasta) / 0.55);
    for (let i = 0; i <= n; i++) {
      bombillas.push(desde.clone().lerp(hasta, i / n));
      colores.push(new Color(PALETA[bombillas.length % PALETA.length]));
    }
  };
  const [y, x0, z0, z1] = [ALTO_SALA + 0.15, X + 0.35, Z0 - 0.35, Z1 + 0.35];
  tira(new Vector3(-x0, y, z0), new Vector3(-x0, y, z1));
  tira(new Vector3(x0, y, z0), new Vector3(x0, y, z1));
  tira(new Vector3(-x0, y, z1), new Vector3(x0, y, z1));
  tira(new Vector3(-x0, y, z0), new Vector3(x0, y, z0));
  const grupo = new Group().add(agua(-1), agua(1), ...hastiales, halos(bombillas, colores, 0.34, 0.95));
  grupo.traverse((o) => (o.raycast = () => {}));
  return grupo;
}

function sala(): Escenario3D {
  const fuego = chimenea();
  const largo = Z1 - Z0, medio = (Z0 + Z1) / 2;
  const fuera = exterior();
  const tecla = interruptor();
  const michi = gato();
  // Cuatro lámparas de techo: de ellas sale la luz de la sala.
  const techo = [[-4.1, 0.6], [4.1, 0.6], [-4.1, 6.4], [4.1, 6.4]].map(([x, z]) => {
    const l = colgante();
    l.grupo.position.set(x, ALTO_SALA - 0.02, z);
    return l;
  });
  const entrada = puerta();
  const fueraPorche = porche();
  // Solo se dibuja con la puerta abierta.
  fueraPorche.grupo.visible = false;
  const paseante = gatoNegro();
  Object.assign(michi.grupo.userData, { lomo: 0.335, frente: true, acariciar: michi.acariciar });
  // Las tres ventanas: su hoja, y la luz que dejan entrar.
  const huecos = [
    { x: VENTANA_FONDO, z: Z0 + 0.1, giro: 0, color: "#9db8ff" },
    ...VENTANAS_LADO.map((z, i) => ({ x: -X + 0.1, z, giro: Math.PI / 2, color: i ? "#ffc98a" : "#9db8ff" })),
  ].map((h, i) => {
    const v = ventana();
    Object.assign(v.grupo.userData, { accion: "ventana", ventana: i });
    return { ...h, ventana: v, claro: claroDeVentana(h.x, h.z, h.giro, h.color), abierta: 0, meta: 0 };
  });
  let antes = 0;
  const pie = lampara();
  const soldado = cascanueces();
  const colgador = perchero();
  const taller = tocon();
  // El muñeco, del tamaño de un cojín, recostado en la esquina del sofá de enfrente.
  const peluche = ladron(false);
  peluche.sentar();
  const muneco = peluche.grupo;
  const TALLA = 0.34;
  muneco.scale.setScalar(TALLA);
  muneco.position.set(-2.75, 1.09 - peluche.cadera * TALLA, 9.74);
  // Mira a la sala, echado hacia atrás y un poco ladeado.
  muneco.rotation.set(-0.3, Math.PI + 0.35, 0.13, "YXZ");
  muneco.userData.accion = "muneco";
  // El plesiosaurio de peluche, en el sofá de enfrente, al lado del bribón.
  const { grupo: mascota, huesos } = nessi();
  mascota.scale.setScalar(0.66);
  // En el hueco libre del asiento, sin tocar cojines ni al bribón: vuelto a la
  // sala, ladeando la cabeza hacia él y con la cola recogida.
  mascota.position.set(-3.3, 0.945, 9.42);
  mascota.rotation.y = Math.PI - 0.22;
  huesos.cabeza.rotation.set(0.05, -0.35, 0.14);
  huesos.cuelloAlto.rotation.z = 0.07;
  huesos.cola.rotation.y = 0.55;
  Object.assign(mascota.userData, { accion: "peluche", huesos });
  const carro = trineoMagico();
  carro.grupo.position.set(-12.5, -0.12, -0.8);
  carro.grupo.rotation.y = -Math.PI / 2;
  // Las dos plantas guardan el mismo secreto: al tocarlas llegan los duendes.
  const [plantaFondo, plantaPuerta] = [planta(), planta(false)];
  plantaFondo.userData.accion = plantaPuerta.userData.accion = "planta";
  // Las velas: tres en la repisa y una en cada mesita.
  const repisa = candelero(0, [[-1.05, 2.55, 0.3, 0.24], [-0.86, 2.55, 0.3, 0.36]]);
  const repisaDerecha = candelero(2, [[1.02, 2.55, 0.3, 0.24]]);
  fuego.grupo.add(repisa.grupo, repisaDerecha.grupo);
  const [mesaLado, mesaFrente] = [mesita(), mesita()];
  const velaLado = candelero(3, [[0.34, 0.76, 0.2, 0.22]]), velaFrente = candelero(4, [[0.34, 0.76, 0.2, 0.22]]);
  mesaLado.add(velaLado.grupo);
  mesaFrente.add(velaFrente.grupo);
  const candeleros = [repisa, repisaDerecha, velaLado, velaFrente];
  const dinero = billete();
  dinero.position.set(-5.3, 0.05, 10.25);
  dinero.rotation.set(-Math.PI / 2, 0, 0.35);
  /** Cada cuadro con su nombre, para guardar qué foto lleva. */
  const nombrar = (g: Group, nombre: string) => {
    g.userData.cuadro = nombre;
    return g;
  };
  const chocolatada = taza();
  const otraTaza = taza();
  const rincon = rinconTele();
  const aparato = radioSala();
  const estante = estanteria();
  estante.userData.accion = "libro";
  aparato.grupo.position.set(-0.1, 0.4 + 2 * 0.98, 0.1);
  estante.add(aparato.grupo);
  // La segunda taza, en la balda de la radio.
  otraTaza.grupo.position.set(0.41, 0.4 + 2 * 0.98, 0.2);
  otraTaza.grupo.rotation.y = -0.5;
  estante.add(otraTaza.grupo);
  /** Un sofá en el que sentarse: en qué sitios quedan los ojos y hacia dónde se mira. */
  const asiento = (mueble: Group, rumbo: number, ...sitios: [x: number, z: number][]) => {
    Object.assign(mueble.userData, { accion: "sofa", asiento: { rumbo, sitios: sitios.map(([x, z]) => ({ x, z })) } });
    return mueble;
  };
  const grupo = new Group().add(
    fuera.grupo,
    suelo(),
    en(pared(2 * X, [VENTANA_FONDO]), 0, 0, Z0),
    // Girada 90°, la x local de la pared izquierda avanza hacia -Z.
    en(pared(largo, VENTANAS_LADO.map((z) => medio - z)), -X, 0, medio, Math.PI / 2),
    en(pared(largo), X, 0, medio, -Math.PI / 2),
    ...huecos.map(({ ventana: v, x, z, giro }) => en(v.grupo, x, ALTO_VENTANA, z, giro)),
    ...huecos.map((h) => h.claro.grupo),
    en(fuego.grupo, 3, 0, Z0 + 0.28),
    en(estante, X - 0.55, 0, 2.2, -Math.PI / 2),
    asiento(en(sofa("#285a43", "#1d4231", ["#c6a15b", "#8a171d"]), -5.55, 0, 3.9, Math.PI / 2), -Math.PI / 2, [-5.35, 4.75]),
    en(mesaLado, -5.4, 0, 0.3, 0.5),
    en(alfombra(4.6, 3.2), -4.1, 0.01, 4.2),
    // El gato, en el cojín del sofá.
    en(michi.grupo, -5.45, 0.95, 3.5, Math.PI / 2),
    paseante.grupo,
    mascota,
    en(pie.grupo, -6.25, 0, 6.85),
    // La taza, sobre la mesita de la izquierda.
    en(chocolatada.grupo, -5.555, 0.775, 0.476, 2.6),
    en(rincon.grupo, X - 0.62, 0, 6.3, -Math.PI / 2),
    en(plantaFondo, -6.3, 0, -2),
    en(soldado.grupo, 4.85, 0, -2.15),
    en(taller.grupo, 5.85, 0, -1.7, -0.3),
    en(nombrar(cuadro("corazon"), "c1"), 3, 4.75, Z0 + 0.16),
    en(nombrar(cuadro("paisaje", 0.75, 0.55), "c2"), -5.3, 4.05, Z0 + 0.16),
    en(nombrar(cuadro("casita", 0.4, 0.5), "c3"), 5.75, 2.75, Z0 + 0.16),
    en(festonVentana(), VENTANA_FONDO, 4.98, Z0 + 0.36),
    ...VENTANAS_LADO.map((z) => en(festonVentana(), -X + 0.36, 4.98, z, Math.PI / 2)),
    en(nombrar(cuadro("casita"), "c4"), -X + 0.16, 3.2, 3.9, Math.PI / 2),
    en(nombrar(cuadro("paisaje", 0.8, 0.55), "c5"), X - 0.16, 3.7, 6.3, -Math.PI / 2),
    en(nombrar(cuadro("corazon", 0.4, 0.4), "c6"), X - 0.16, 3.2, 8.7, -Math.PI / 2),
  );
  const frente = new Group().add(
    // La pared de entrada, en dos tramos y un dintel: deja el hueco de la puerta.
    en(pared(X + 2.1), (2.1 - X) / 2, 0, Z1, Math.PI),
    en(pared(X - 4.3), (X + 4.3) / 2, 0, Z1, Math.PI),
    bloque([2.2, ALTO_SALA - 4.35, 0.16], [3.2, (ALTO_SALA + 4.35) / 2, Z1], liso("#47202a", { roughness: 0.92 })),
    en(entrada.grupo, 3.2, 0, Z1 - 0.22, Math.PI),
    fueraPorche.grupo,
    ...techo.map((l) => l.grupo),
    tejado(),
    en(tecla.grupo, 1.55, 1.95, Z1 - 0.2, Math.PI),
    asiento(en(sofa("#2d4658", "#22384a", ["#e4d5b8", "#c6a15b"]), -2.8, 0, 9.6, Math.PI), 0, [-4.1, 9.5], [-1.95, 9.5]),
    en(mesaFrente, 0, 0, 9.9, 2.8),
    dinero,
    carro.grupo,
    muneco,
    en(nombrar(cuadro("paisaje", 0.7, 0.5), "c7"), -3.6, 3.4, Z1 - 0.16, Math.PI),
    en(nombrar(cuadro("corazon", 0.42, 0.42), "c8"), -2, 3.5, Z1 - 0.16, Math.PI),
    en(festonVentana(2.4), 3.2, 4.75, Z1 - 0.45, Math.PI),
    en(colgador.grupo, 5.4, 0, 10.2, Math.PI + 0.45),
    en(plantaPuerta, 6.3, 0, 8.9),
    bloque([2 * X, 0.2, largo], [0, ALTO_SALA + 0.1, medio], liso("#3a241c")),
    bloques([Z0 + 2, medio, Z1 - 2].map((z): [Medida, Medida] => [[2 * X, 0.3, 0.42], [0, ALTO_SALA - 0.15, z]]), liso("#643c2d")),
  );
  return {
    grupo,
    frente,
    luzDeTecho: (encendida) => techo.forEach((l) => l.encender(encendida)),
    zona: {
      x0: -X + 0.2, x1: X - 0.2, z0: Z0 + 0.2, z1: Z1 - 0.2,
      solidos: [
        { x0: 1.6, x1: 4.4, z0: Z0, z1: -1.55 }, // chimenea
        { x0: 6, x1: 7, z0: 0.5, z1: 3.9 }, // estantería
        { x0: 5.95, x1: 7, z0: 5.2, z1: 7.4 }, // mueble del televisor
        { x0: -6.35, x1: -4.75, z0: 1.7, z1: 6.1, alto: 0.98 }, // sofá izquierdo
        { x0: -5, x1: -0.6, z0: 8.8, z1: 10.4, alto: 0.98 }, // sofá frontal
        { x0: -6, x1: -4.8, z0: -0.3, z1: 0.9, alto: 0.79 }, // mesita
        { x0: -0.6, x1: 0.6, z0: 9.4, z1: 10.4, alto: 0.79 }, // mesita frontal
        { x0: -6.6, x1: -5.9, z0: 6.5, z1: 7.2 }, // lámpara
        { x0: 4.6, x1: 5.1, z0: -2.7, z1: -1.95 }, // cascanueces
        { x0: 5.5, x1: 6.2, z0: -2.05, z1: -1.35, alto: 0.68 }, // tocón
        { x0: 5.05, x1: 5.75, z0: 9.85, z1: 10.55 }, // perchero
        { x0: 5.95, x1: 6.65, z0: 8.55, z1: 9.25 }, // planta
      ],
    },
    animar: (t) => {
      fuego.animar(t);
      fuera.animar(t);
      michi.animar(t);
      if (fueraPorche.grupo.visible) fueraPorche.animar(t);
      paseante.animar(t);
      // Las hojas giran despacio hasta donde toque.
      const dt = Math.min(0.05, Math.max(0, t - antes));
      antes = t;
      huecos.forEach((h) => {
        h.abierta = dt ? h.abierta + (h.meta - h.abierta) * Math.min(1, dt * 3.5) : h.meta;
        h.ventana.abrir(h.abierta, t);
      });
      soldado.animar();
      candeleros.forEach((c) => c.animar(t));
      chocolatada.animar(t);
      otraTaza.animar(t);
      rincon.animar(t);
      aparato.animar(t, leerRadio().sonando);
    },
    pulsar: tecla.pulsar,
    // Las tres ventanas dan al jardín.
    saltos: [{ x: VENTANA_FONDO, z: Z0, nx: 0, nz: -1, bit: 1 }, ...VENTANAS_LADO.map((z, i) => ({ x: -X, z, nx: -1, nz: 0, bit: 2 << i }))],
    trineo: carro,
    // Fuera se puede explorar hasta el final: solo la casa es sólida, lo demás
    // se atraviesa.
    afuera: { x0: -200, x1: 200, z0: -200, z1: 200, solidos: [{ x0: -X - 0.15, x1: X + 0.15, z0: Z0 - 0.15, z1: Z1 + 0.15 }] },
    ventanas(abiertas, aOscuras) {
      huecos.forEach((h, i) => {
        h.meta = abiertas & (1 << i) ? 1 : 0;
        h.claro.encender(aOscuras);
      });
    },
    avivar: fuego.avivar,
    velas: (apagadas) => candeleros.forEach((c) => c.encender(apagadas)),
    lampara: pie.encender,
    cascanueces: soldado.comer,
    gorro: colgador.gorro,
    puerta(cuanto) {
      entrada.abrir(cuanto);
      fueraPorche.grupo.visible = cuanto > 0.01;
    },
    talla: taller,
    taza: chocolatada,
    rincon,
  };
}

export const escenario = sala;
