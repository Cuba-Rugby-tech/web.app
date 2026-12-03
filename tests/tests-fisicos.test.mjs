// Tests de los cálculos de tests físicos con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { alDia, cumpleEstandar, formatoValor, leerValor, mejora, resumenTest, testPorId } from "../src/lib/tests.ts";

const bronco = testPorId("bronco");
const yoyo = testPorId("yoyo");
const sprint = testPorId("sprint10");

describe("tests físicos", () => {
  test("leer y mostrar valores", () => {
    assert.equal(leerValor(bronco, "4:55"), 295);
    assert.equal(leerValor(bronco, "455"), null);
    assert.equal(leerValor(bronco, "4:75"), null);
    assert.equal(formatoValor(bronco, 295), "4:55");
    assert.equal(formatoValor(bronco, 305), "5:05");
    assert.equal(formatoValor(bronco, 299.6), "5:00");
    assert.equal(leerValor(sprint, "1,784"), 1.78);
    assert.equal(leerValor(yoyo, "1640"), 1640);
    assert.equal(leerValor(yoyo, ""), null);
    assert.equal(leerValor(yoyo, "-3"), null);
    assert.equal(leerValor(yoyo, "abc"), null);
  });

  test("último, anterior y mejor según la dirección del test", () => {
    const r = resumenTest(bronco, { "2026-03-01": 310, "2026-07-01": 290, "2026-11-01": 300 });
    assert.deepEqual(r.ultimo, { fecha: "2026-11-01", valor: 300 });
    assert.deepEqual(r.anterior, { fecha: "2026-07-01", valor: 290 });
    assert.deepEqual(r.mejor, { fecha: "2026-07-01", valor: 290 });
    assert.equal(mejora(bronco, r), -10); // tardó 10 s más: empeoró
    const y = resumenTest(yoyo, { "2026-03-01": 1400, "2026-11-01": 1600 });
    assert.equal(y.mejor.valor, 1600);
    assert.equal(mejora(yoyo, y), 200);
    assert.equal(resumenTest(yoyo, {}), null);
    assert.equal(mejora(yoyo, resumenTest(yoyo, { "2026-01-01": 1 })), null);
  });

  test("estándar de la división", () => {
    assert.equal(cumpleEstandar(bronco, 295, 300), true);
    assert.equal(cumpleEstandar(bronco, 305, 300), false);
    assert.equal(cumpleEstandar(yoyo, 1500, 1600), false);
    assert.equal(cumpleEstandar(yoyo, 1500, null), null);
  });

  test("test al día: últimos 3 meses", () => {
    assert.equal(alDia("2026-09-03", "2026-12-03"), true);
    assert.equal(alDia("2026-09-02", "2026-12-03"), false);
    assert.equal(alDia("2026-11-30", "2027-01-15"), true);
  });
});
