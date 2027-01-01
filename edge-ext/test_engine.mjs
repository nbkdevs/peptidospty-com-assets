import test from "node:test";
import assert from "node:assert/strict";
import { analizarSecuencia } from "./engine.js";

test("analiza secuencia GHK", () => {
  const r = analizarSecuencia("GHK", 7.4);
  assert.equal(r.longitud, 3);
  assert.ok(Math.abs(r.pesoPromedioDa - 340.38) < 0.1);
  assert.equal(r.formula, "C14H24N6O4");
  assert.ok(r.puntoIsoelectrico > 8.5);
  assert.equal(r.perfilSolubilidad, "Hidrofílico");
});

test("calcula extinción UV 280 nm y puentes disulfuro", () => {
  const r = analizarSecuencia("CYWQC", 7.0);
  assert.equal(r.extincion280Reducida, 6990);
  assert.equal(r.extincion280Oxidada, 7115);
});

test("rechaza residuos inválidos y secuencia vacía", () => {
  assert.throws(() => analizarSecuencia("GHX", 7.0));
  assert.throws(() => analizarSecuencia("", 7.0));
});
