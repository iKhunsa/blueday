// La coreografía de la fiesta: cómo bajan, bailan y se besan los peluches.
// Todo depende solo del segundo `t`, así que se puede saltar a cualquier punto.
import { MathUtils, Vector3, type Group } from "three";
import type { Huesos } from "./peluche";

export const DURA_FIESTA = 34;
/** «Adornen los salones» va a 90 pulsos por minuto. */
export const PULSO = 60 / 90;

export const suave = (k: number) => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};
/** 1 dentro de [a, b], con entrada y salida suaves. */
const tramo = (t: number, a: number, b: number) => suave((t - a) / 1.2) * suave((b - t) / 1.2);

export type Bailarin = { grupo: Group; huesos: Huesos };

/** Gesto de cuerpo entero: cuello, cabeza, aletas y cola. */
function gesto(h: Huesos, curva: number, giroCabeza: number, ladeo: number, aleteo: number, cola: number) {
  // El cuello se dobla en dos tramos opuestos, como una S.
  h.cuelloBajo.rotation.set(curva, 0, ladeo);
  h.cuelloAlto.rotation.set(-curva * 0.55, 0, ladeo * 0.8);
  h.cabeza.rotation.set(-curva * 0.4, giroCabeza, -ladeo);
  h.aletaDI.rotation.set(0, aleteo * 0.3, aleteo);
  h.aletaDD.rotation.set(0, -aleteo * 0.3, -aleteo);
  h.aletaTI.rotation.z = -aleteo * 0.6;
  h.aletaTD.rotation.z = aleteo * 0.6;
  h.cola.rotation.set(cola * 0.25, cola, 0);
}

/** Cuándo empieza a bajar cada uno, y cuánto tarda. */
const sale = (i: number) => 0.6 + ((i * 7) % 17) * 0.26;
const BAJADA = 4.2;
const ALTURA = 11;

const delante = new Vector3(), corro = new Vector3();

export function bailarPequeno({ grupo, huesos }: Bailarin, i: number, n: number, t: number) {
  const llevo = t - sale(i);
  grupo.visible = llevo > 0;
  if (!grupo.visible) return;
  const pulso = t / PULSO, lado = i % 2 ? 1 : -1;

  // Dos arcos delante del árbol, o el corro alrededor.
  const fila = i % 2, angulo = (Math.floor(i / 2) / 8 - 0.5) * (fila ? 2.5 : 2.2) + (fila ? 0.09 : -0.09);
  const radio = fila ? 5.8 : 4;
  delante.set(Math.sin(angulo) * radio, 0, Math.cos(angulo) * radio);
  const enCorro = tramo(t, 10.5, 19.5);
  const a = (i / n) * Math.PI * 2 + Math.max(0, t - 10.5) * 0.55;
  // El corro se cierra y se abre con la música.
  const ancho = 4.7 + Math.sin(pulso * Math.PI * 0.5) * 0.7 * tramo(t, 14.5, 19);
  corro.set(Math.sin(a) * ancho, 0, Math.cos(a) * ancho);
  grupo.position.copy(delante).lerp(corro, enCorro);
  const mirando = -angulo * 0.4;
  let rumbo = mirando + (a + Math.PI / 2 - mirando) * enCorro;

  // Bajan planeando como una hoja: se mecen, aletean y frenan al llegar.
  const k = Math.min(1, llevo / BAJADA);
  const vuela = 1 - suave((k - 0.82) / 0.18);
  let y = ALTURA * (1 - k) ** 1.7;
  grupo.position.x += Math.sin(llevo * 2.2 + i) * 0.7 * (1 - k);
  if (k < 1) {
    rumbo += Math.sin(llevo * 1.3 + i) * 0.6 * vuela;
    grupo.rotation.set(0.1 * vuela, rumbo, Math.sin(llevo * 2.2 + i + 1.2) * 0.22 * vuela);
    grupo.scale.setScalar(1.3);
    gesto(huesos, 0.25 * vuela, 0, Math.sin(llevo * 2) * 0.1, -0.35 + Math.sin(llevo * 9) * 0.45 * vuela, Math.sin(llevo * 3) * 0.4);
    grupo.position.y = y;
    return;
  }

  const enSuelo = llevo - BAJADA;
  const posa = Math.max(0, 1 - enSuelo / 0.55);
  // Un brinco por pulso, alternando filas; sube flotando y cae con peso.
  const fase = (((pulso + (i % 2) * 0.5) % 1) + 1) % 1;
  const brinco = Math.sin(fase * Math.PI) * suave(enSuelo / 0.6);
  y = brinco * 0.42;
  // Ola uno detrás de otro, con pirueta en lo alto.
  const turno = ((((pulso - i * 0.5) % 8) + 8) % 8) / 2;
  const salto = turno < 1 ? Math.sin(turno * Math.PI) * tramo(t, 20, 27.5) : 0;
  y += salto * 1.3;
  // El salto final, todos a la vez.
  const final = suave((t - 30.6) / 0.25) * suave((32.4 - t) / 0.25);
  y += Math.max(0, Math.sin((t - 30.6) * Math.PI / 0.9)) * 1.5 * final;
  grupo.position.y = y;

  const aplasta = Math.sin(posa * Math.PI) * 0.22 + (1 - brinco) * 0.09;
  grupo.scale.set(1.3 * (1 + aplasta * 0.5), 1.3 * (1 - aplasta + brinco * 0.05), 1.3 * (1 + aplasta * 0.5));
  const pirueta = salto > 0 ? suave(turno) * Math.PI * 2 : 0;
  const meneo = Math.sin(pulso * Math.PI) * 0.3 * (1 - enCorro);
  grupo.rotation.set(0, rumbo + meneo + pirueta, Math.sin(pulso * Math.PI) * 0.09 * lado);

  // Al final levantan la cabeza hacia los grandes.
  const arriba = tramo(t, 24.5, 33);
  gesto(
    huesos,
    Math.sin(pulso * Math.PI * 2 + i) * 0.16 - arriba * 0.3 + posa * 0.5,
    Math.sin(pulso * Math.PI * 0.5 + i) * 0.35,
    Math.sin(pulso * Math.PI) * 0.22 * lado,
    -brinco * 0.5 - salto * 0.5 + Math.sin(pulso * Math.PI * 4) * 0.08,
    Math.sin(pulso * Math.PI * 2 + i) * 0.45,
  );
}

const punta = new Vector3();
const TALLA_GIGANTE = 9;

/**
 * Los grandes llegan andando pesadamente desde los lados, se vuelven el uno hacia
 * el otro y arquean el cuello hasta que sus hocicos se tocan. Todo va lento y el
 * cuello sigue al cuerpo con retraso: así se nota su tamaño.
 */
export function bailarGigante({ grupo, huesos }: Bailarin, lado: -1 | 1, t: number) {
  grupo.visible = t > 9;
  if (!grupo.visible) return;
  const llega = suave((t - 9) / 9);
  const andar = 1 - suave((t - 16) / 3);
  const paso = t * 2.1 + (lado > 0 ? Math.PI : 0);
  const beso = suave((t - 23.5) / 3.5);
  const x = lado * MathUtils.lerp(19, 5.2, llega);
  const z = MathUtils.lerp(-19, -8, llega);
  grupo.position.set(x, Math.abs(Math.sin(paso)) * 0.3 * andar, z);
  grupo.scale.setScalar(TALLA_GIGANTE);
  // Caminan hacia el centro y luego quedan de perfil, mirándose.
  const haciaMeta = Math.atan2(-lado * 13.8, 11), deFrente = -lado * Math.PI / 2;
  const vuelta = suave((t - 16) / 4);
  grupo.rotation.set(0, haciaMeta + (deFrente - haciaMeta) * vuelta, Math.sin(paso) * 0.055 * andar);

  const respira = Math.sin(t * 1.3 + lado);
  gesto(
    huesos,
    respira * 0.05 + Math.sin(paso - 0.9) * 0.08 * andar + beso * 0.36,
    Math.sin(t * 0.7 + lado) * 0.3 * (1 - beso),
    Math.sin(paso - 1.2) * 0.07 * andar + Math.sin(t * 0.9) * 0.05 + lado * Math.sin(beso * Math.PI * 0.5) * 0.16,
    Math.sin(paso) * 0.28 * andar + respira * 0.03,
    Math.sin(paso - 1.5) * 0.35 * andar + Math.sin(t * 1.1 + lado) * 0.18,
  );
  if (!beso) return;
  // Lo que falte para tocarse se mide en el hocico, no a ojo.
  grupo.updateMatrixWorld(true);
  huesos.cabeza.localToWorld(punta.set(0, 0.04, 0.2));
  grupo.position.x -= (punta.x - lado * 0.12) * beso;
}
