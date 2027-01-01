import test from "node:test";
import assert from "node:assert/strict";
import { calcularReconstitucion, calcularDilucion } from "./calc.js";

test("reconstitución 5 mg en 2 mL", () => {
  const r = calcularReconstitucion({ masaMg: 5, volumenMl: 2 });
  assert.equal(r.concentracionMgPorMl, 2.5);
  assert.equal(r.concentracionUgPorMl, 2500);
  assert.equal(r.ugPor001Ml, 25);
  assert.equal(r.tablaVolumenes.length, 6);
});

test("reconstitución con peso molecular y alícuota", () => {
  const r = calcularReconstitucion({ masaMg: 10, volumenMl: 2, pesoMolecularDa: 1000, alicuotaUg: 500 });
  assert.equal(r.molaridadMm, 5);
  assert.equal(r.alicuota.volumenMl, 0.1);
  assert.equal(r.alicuota.volumenUl, 100);
  assert.equal(r.alicuota.alicuotasPorVial, 20);
});

test("dilución C1*V1 = C2*V2", () => {
  const d = calcularDilucion({ c1: 2500, c2: 250, v2Ml: 2 });
  assert.equal(d.v1Ml, 0.2);
  assert.equal(d.v1Ul, 200);
  assert.equal(d.diluyenteMl, 1.8);
  assert.equal(d.factorDilucion, 10);
});

test("validación de entradas inválidas", () => {
  assert.throws(() => calcularReconstitucion({ masaMg: 0, volumenMl: 2 }), RangeError);
  assert.throws(() => calcularDilucion({ c1: 100, c2: 300, v2Ml: 1 }), RangeError);
});
