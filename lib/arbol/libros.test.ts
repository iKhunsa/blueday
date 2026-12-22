import assert from "node:assert/strict";
import { test } from "node:test";
import { tomoDe } from "./libros.ts";

test("los libros reparten todos los días, en orden y sin repetir", () => {
  const dias = Array.from({ length: 176 }, (_, i) => i);
  for (const total of [30, 47, 60]) {
    const tomos = Array.from({ length: total }, (_, n) => tomoDe(dias, n, total));
    assert.deepEqual(tomos.flat(), dias);
    assert.ok(tomos.every((t) => t.length >= 1));
    assert.equal(tomos.at(-1)!.at(-1), 175);
  }
});
