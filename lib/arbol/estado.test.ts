import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITES, aplicarTodas, estadoVacio, invertir, validarOperacion, type Operacion } from "./estado.ts";

const item = (id: string, x = 300): Operacion => ({
  t: "poner",
  coleccion: "items",
  valor: { id, tipo: "roja", x, y: 300 },
});

test("deshacer devuelve el estado anterior", () => {
  const base = aplicarTodas(estadoVacio(), [item("a")]);
  const ops: Operacion[] = [
    item("a", 100),
    item("b"),
    { t: "config", cambios: { forma: "alto" } },
    { t: "quitar", coleccion: "items", id: "b" },
  ];
  const despues = aplicarTodas(base, ops);
  assert.deepEqual(aplicarTodas(despues, invertir(base, ops)), base);
});

test("respeta el límite de adornos", () => {
  const ops = Array.from({ length: LIMITES.items + 5 }, (_, i) => item(`i${i}`));
  assert.equal(aplicarTodas(estadoVacio(), ops).items.length, LIMITES.items);
});

test("rechaza operaciones inválidas", () => {
  const invalidas: unknown[] = [
    null,
    { t: "poner", coleccion: "items", valor: { id: "a", tipo: "otro", x: 1, y: 1 } },
    { t: "poner", coleccion: "items", valor: { id: "../a", tipo: "roja", x: 1, y: 1 } },
    { t: "config", cambios: { constructor: 1 } },
    { t: "quitar", coleccion: "config", id: "a" },
  ];
  for (const op of invalidas) assert.equal(validarOperacion(op), null, JSON.stringify(op));
  assert.ok(validarOperacion(item("a")));
});
