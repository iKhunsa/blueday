// Guirnaldas, anclajes, copa, cámara y compatibilidad.
import { test } from "node:test";
import assert from "node:assert/strict";
import { andar, sueloEn, mirar, RADIO_CUERPO, type Paso, type Zona } from "./caminar.ts";
import { envolverArbol, sorprender } from "./acciones.ts";
import { aplicarTodas, estadoVacio, FORMAS, TAMANOS, validarOperacion, type Trazo } from "./estado.ts";
import { sobreElArbol } from "./superficie.ts";
import { apoyoDe, repartirEnLinea, sobreApoyos, trayectoria } from "./trayectorias.ts";
import { follaje } from "./voxel/follaje.ts";
import { GUIRNALDA_MODELOS } from "./voxel/guirnaldas.ts";
import { componentes, clave } from "./voxel/rejilla.ts";

const CLASICO = { forma: "clasico", tamano: "grande" } as const;
const tiras = (modo: "espiral" | "anillos") =>
  envolverArbol("guirnalda", "perlas", modo).map((o) => (o as { valor: Trazo }).valor);

test("perlas y cuentas no se interpenetran en ninguna tira, delante ni detrás", () => {
  for (const id of ["perlas", "cuentas-oro", "palomitas"]) {
    const { eslabones, hueco } = GUIRNALDA_MODELOS[id];
    const n = eslabones.length;
    const nominal = (i: number) => (eslabones[i % n].largo + eslabones[(i + 1) % n].largo) / 2 + hueco;
    for (const t of tiras("espiral")) {
      const puestos = repartirEnLinea(trayectoria(t.puntos, t.a ?? 0, CLASICO, 0.06, 0.09), nominal);
      assert.ok(puestos.length > 5);
      for (let i = 1; i < puestos.length; i++) {
        const d = puestos[i].pos.distanceTo(puestos[i - 1].pos);
        assert.ok(Math.abs(d - nominal(i - 1)) < 0.001, `${id}: ${d} en vez de ${nominal(i - 1)}`);
      }
    }
  }
});

test("la espiral es continua y las tiras quedan fuera del follaje, por todos los lados", () => {
  const lineas = tiras("espiral").map((t) => trayectoria(t.puntos, t.a ?? 0, CLASICO, 0.05, 0));
  for (let i = 1; i < lineas.length; i++) assert.ok(lineas[i][0].distanceTo(lineas[i - 1].at(-1)!) < 0.25, `salto en la tira ${i}`);
  const { radio } = follaje(CLASICO);
  for (const linea of lineas)
    for (const p of linea) assert.ok(Math.hypot(p.x, p.z) >= radio(p.y, Math.atan2(p.x, p.z)) - 0.02, "tira hundida");
});

test("la guía de la copa está centrada en todas las formas y tamaños", () => {
  for (const forma of FORMAS)
    for (const tamano of TAMANOS) {
      const { rejilla, copa } = follaje({ forma, tamano });
      const fila = Math.round(copa[1] / rejilla.lado - 0.5);
      assert.ok(rejilla.celdas.has(clave(0, fila, 0)), `${forma} ${tamano}: sin guía en el eje`);
      assert.deepEqual([copa[0], copa[2]], [0, 0]);
    }
});

test("el follaje es una sola masa y no supera el diámetro previsto", () => {
  const { rejilla } = follaje(CLASICO);
  const grupos = componentes(rejilla);
  assert.ok(grupos[0] / rejilla.celdas.size > 0.995, `masa principal: ${grupos[0]} de ${rejilla.celdas.size}`);
  let radio = 0;
  for (const v of rejilla.celdas.values()) radio = Math.max(radio, Math.hypot(v.x, v.z) * rejilla.lado);
  assert.ok(radio * 2 >= 4 && radio * 2 <= 4.8, `diámetro ${radio * 2}`);
});

test("la decoración automática rodea el árbol y los datos antiguos siguen valiendo", () => {
  let semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const estado = aplicarTodas(estadoVacio(), sorprender(estadoVacio(), azar));
  const cuadrantes = new Set(estado.items.map((i) => Math.floor((i.a ?? 0) / 90)));
  assert.equal(cuadrantes.size, 4);
  // Una decoración guardada antes del rediseño no tiene lado: va al frente.
  const antigua = { t: "poner", coleccion: "items", valor: { id: "viejo", tipo: "roja", x: 260, y: 380 } };
  assert.ok(validarOperacion(antigua));
  const { pos } = sobreElArbol([260, 380], 0, CLASICO);
  assert.ok(pos[2] > 0 && pos[0] < 0);
});

test("la cámara gira como en un juego y el avance sigue la mirada", () => {
  const p = { x: 0, z: 6, rumbo: 0, cabeceo: 0 };
  // Rumbo positivo en Three.js es girar a la izquierda.
  assert.ok(mirar(p, 100, 0).rumbo < 0, "ratón a la derecha debe girar a la derecha");
  assert.ok(mirar(p, -100, 0).rumbo > 0);
  assert.ok(mirar(p, 0, -100).cabeceo > 0, "ratón arriba debe mirar arriba");
  assert.ok(mirar(p, 0, -100, 1, true).cabeceo < 0);

  const zona: Zona = { x0: -7, x1: 7, z0: -3, z1: 11, solidos: [{ x0: 2, x1: 4, z0: 5, z1: 7 }] };
  const ir = (paso: Paso, postura = p, dt = 0.1) => andar(postura, new Set([paso]), dt, zona, 1.5);
  assert.ok(ir("adelante").z < p.z && ir("atras").z > p.z);
  assert.ok(ir("derecha").x > 0 && ir("izquierda").x < 0);
  const girado = mirar(p, 490, 0); // un cuarto de vuelta
  const hacia = ir("adelante", girado);
  assert.ok(hacia.x > p.x, "tras girar a la derecha, avanzar va a la derecha");
  const diagonal = andar(p, new Set<Paso>(["adelante", "derecha"]), 0.1, zona, 1.5);
  assert.ok(Math.abs(Math.hypot(diagonal.x - p.x, diagonal.z - p.z) - 0.32) < 1e-9);
});

test("no se atraviesan los muebles ni el árbol", () => {
  const zona: Zona = { x0: -7, x1: 7, z0: -3, z1: 11, solidos: [{ x0: 2, x1: 4, z0: -3, z1: 9 }] };
  let p = { x: 0, z: 6, rumbo: 0, cabeceo: 0 };
  for (let i = 0; i < 200; i++) p = andar(p, new Set<Paso>(["derecha"]), 0.05, zona, 1.5);
  assert.ok(p.x <= 2 - RADIO_CUERPO + 1e-9);
  p = { x: 0, z: 6, rumbo: 0, cabeceo: 0 };
  for (let i = 0; i < 200; i++) p = andar(p, new Set<Paso>(["adelante"]), 0.05, zona, 1.5);
  assert.ok(Math.hypot(p.x, p.z) >= 1.5 + RADIO_CUERPO - 1e-9, "dentro del árbol");
});

test("una tira dibujada a mano pasa por donde se dibujó y sobrevive al guardado", () => {
  const { radio } = follaje(CLASICO);
  // Un trazo en diagonal y con un quiebro, sobre la superficie.
  const dibujados = Array.from({ length: 14 }, (_, i): [number, number, number] => {
    const angulo = -0.8 + i * 0.12;
    const y = 2 + i * 0.07 + (i === 7 ? 0.25 : 0);
    const r = radio(y, angulo) - 0.05;
    return [Math.sin(angulo) * r, y, Math.cos(angulo) * r];
  });
  const q = dibujados.map((p) => apoyoDe(p, CLASICO));
  const linea = sobreApoyos(q, CLASICO, 0.02);
  for (const [x, y, z] of dibujados) {
    // Mismo lado y misma altura; solo puede salir hacia fuera.
    const cerca = Math.min(...linea.map((p) => Math.hypot(p.y - y, (Math.atan2(p.x, p.z) - Math.atan2(x, z)) * Math.hypot(x, z))));
    assert.ok(cerca < 0.06, `se desvía ${cerca}`);
  }
  const op = { t: "poner", coleccion: "trazos", valor: { id: "m", clase: "guirnalda", estilo: "perlas", puntos: [[300, 300], [320, 320]], q } };
  assert.deepEqual((validarOperacion(op) as { valor: Trazo }).valor.q, q);
  assert.deepEqual(sobreApoyos(q, CLASICO, 0.02), linea);
});

test("un mueble se esquiva andando y se pisa saltando", () => {
  const zona = { x0: -10, x1: 10, z0: -10, z1: 10, solidos: [{ x0: -1, x1: 1, z0: 2, z1: 4, alto: 0.9 }] };
  const antes = { x: 0, z: 4.45, rumbo: 0, cabeceo: 0 };
  const adelante = new Set(["adelante"] as const);
  assert.ok(andar(antes, adelante, 0.1, zona, 1).z >= 4.4, "a ras de suelo no entra");
  assert.ok(andar(antes, adelante, 0.1, zona, 1, 1.2).z < 4.4, "por encima sí");
  assert.equal(sueloEn(0, 3, 1.2, zona), 0.9);
  assert.equal(sueloEn(0, 3, 0, zona), 0);
  assert.equal(sueloEn(5, 5, 1.2, zona), 0);
});
