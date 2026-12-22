// Anclaje físico: rama real, hilo vertical, sin choques y por los 360°.
import { test } from "node:test";
import assert from "node:assert/strict";
import { enSuRama, sorprender } from "./acciones.ts";
import { anclajesDe, ocupado } from "./anclajes.ts";
import { colocar, colocarTodas, cuelga, fichaDe } from "./colocacion.ts";
import { aplicarTodas, estadoVacio, FORMAS, validarOperacion, type Foto, type Item } from "./estado.ts";
import { follaje, LADO_HOJA } from "./voxel/follaje.ts";

const CLASICO = { forma: "clasico", tamano: "grande" } as const;
const azar = (semilla: number) => () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const item = (id: string, tipo: string, x: number, y: number, a = 0): Item => ({ id, tipo, x, y, a });

test("cada anclaje es la cara de abajo de una rama que existe, con aire debajo", () => {
  for (const forma of FORMAS) {
    const arbol = { forma, tamano: "grande" } as const;
    const f = follaje(arbol);
    const { lista } = anclajesDe(arbol);
    assert.ok(lista.length > 200, `${forma}: ${lista.length} anclajes`);
    for (const { pos: [x, y, z] } of lista) {
      assert.ok(ocupado(f, x, y + LADO_HOJA / 2, z), "sin rama encima");
      assert.ok(!ocupado(f, x, y - LADO_HOJA / 2, z), "sin aire debajo");
    }
  }
});

test("por los 360°, el hilo cae en vertical desde la rama y el cuerpo no queda enterrado", () => {
  let validas = 0, total = 0;
  for (let a = 0; a < 360; a += 30)
    for (const [tipo, x, y] of [["roja", 300, 250], ["campana", 250, 380], ["baston", 360, 450], ["dorada", 300, 520]] as const) {
      const c = colocar(item(`${tipo}${a}${y}`, tipo, x, y, a), CLASICO);
      total++;
      if (!c.valido) continue;
      validas++;
      assert.equal(c.enganche[0], c.anclaje.pos[0]);
      assert.equal(c.enganche[2], c.anclaje.pos[2]);
      assert.ok(c.enganche[1] <= c.anclaje.pos[1] && c.anclaje.pos[1] - c.enganche[1] <= 0.15);
      assert.ok(c.tapado <= 0.22, `tapado ${c.tapado}`);
      // Cerca de la cara donde se pidió.
      const giro = Math.atan2(Math.sin(c.angulo - (a * Math.PI) / 180), Math.cos(c.angulo - (a * Math.PI) / 180));
      assert.ok(Math.abs(giro) < 1.2, `${tipo} en ${a}°: acabó a ${giro} rad`);
    }
  assert.ok(validas / total > 0.95, `${validas}/${total} válidas`);
});

test("los adornos no se atraviesan entre sí y las fotos cuelgan de su pinza", () => {
  const piezas = Array.from({ length: 12 }, (_, i) => item(`j${i}`, "roja", 300, 380));
  const puestas = [...colocarTodas(piezas, CLASICO).values()].filter((c) => c.valido);
  assert.ok(puestas.length >= 10);
  for (let i = 0; i < puestas.length; i++)
    for (let j = i + 1; j < puestas.length; j++) {
      const [a, b] = [puestas[i].volumen, puestas[j].volumen];
      assert.ok(Math.hypot(...a.centro.map((v, k) => v - b.centro[k])) >= a.radio + b.radio - 1e-9);
    }
  const foto: Foto = { id: "f", fotoId: "x", texto: "", x: 300, y: 340, giro: 0 };
  const c = colocar(foto, CLASICO);
  assert.equal(c.sujecion, "pinza");
  assert.equal(c.hilo, 0);
  assert.deepEqual(c.enganche, c.anclaje.pos);
});

test("la rama guardada se respeta y los datos sin rama siguen colocándose", () => {
  const antiguo = item("viejo", "roja", 270, 360);
  const primera = colocar(antiguo, CLASICO);
  assert.equal(colocar(antiguo, CLASICO).anclaje.id, primera.anclaje.id, "no es determinista");
  const guardado = enSuRama(estadoVacio(), antiguo);
  assert.ok(guardado.r);
  assert.equal(colocar(guardado, CLASICO).anclaje.id, guardado.r);
  assert.ok(validarOperacion({ t: "poner", coleccion: "items", valor: guardado }));
  assert.equal((validarOperacion({ t: "poner", coleccion: "items", valor: antiguo }) as { valor: Item }).valor.r, undefined);
});

test("la decoración automática queda toda bien sujeta", () => {
  const estado = aplicarTodas(estadoVacio(), sorprender(estadoVacio(), azar(5)));
  const colocadas = colocarTodas([...estado.items], estado.config);
  const validas = [...colocadas.values()].filter((c) => c.valido).length;
  assert.equal(colocadas.size, estado.items.filter(cuelga).length);
  assert.ok(validas / colocadas.size > 0.93, `${validas}/${colocadas.size}`);
  assert.ok(fichaDe(item("l", "lazo", 300, 300)).sujecion === "fijado");
});
