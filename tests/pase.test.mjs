// Pase de año de los jugadores, con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { categoriaSiguiente, paseDe } from "../src/lib/pase.ts";

describe("categoriaSiguiente", () => {
  test("sube un año; M22 pasa a Mayores; Mayores queda", () => {
    assert.equal(categoriaSiguiente("M12"), "M13");
    assert.equal(categoriaSiguiente("m18"), "M19");
    assert.equal(categoriaSiguiente("M22"), "Mayores");
    assert.equal(categoriaSiguiente("Mayores"), "Mayores");
    assert.equal(categoriaSiguiente("M20", 2), "M22");
    assert.equal(categoriaSiguiente("Referee"), null);
  });
});

describe("paseDe", () => {
  const T = 2027;
  test("M19 de primer año sigue en M19 con su equipo; el de último año pasa a M22 sin equipo", () => {
    assert.deepEqual(paseDe({ divisionActual: "m19", categoriaUAR: "M18", categoriaAnio: T - 1, equipoActual: "m19-a" }, T), {
      categoriaUAR: "M19", categoriaAnio: T, divisionActual: "m19", equipoActual: "m19-a",
    });
    assert.deepEqual(paseDe({ divisionActual: "m19", categoriaUAR: "M19", categoriaAnio: T - 1, equipoActual: "m19-a" }, T), {
      categoriaUAR: "M20", categoriaAnio: T, divisionActual: "m22", equipoActual: null,
    });
  });
  test("infantiles suben de división; M22 pasa a Plantel; Mayores conserva Primera", () => {
    const A = T - 1;
    assert.equal(paseDe({ divisionActual: "m12", categoriaUAR: "M12", categoriaAnio: A }, T).divisionActual, "m13");
    assert.equal(paseDe({ divisionActual: "m14", categoriaUAR: "M14", categoriaAnio: A }, T).divisionActual, "m15");
    assert.equal(paseDe({ divisionActual: "m22", categoriaUAR: "M22", categoriaAnio: A, equipoActual: "m22-a" }, T).divisionActual, "plantel");
    assert.deepEqual(paseDe({ divisionActual: "plantel", categoriaUAR: "Mayores", categoriaAnio: A, equipoActual: "primera" }, T), {
      categoriaUAR: "Mayores", categoriaAnio: T, divisionActual: "plantel", equipoActual: "primera",
    });
  });
  test("no pasa dos veces ni toca a quien no tiene categoría", () => {
    assert.equal(paseDe({ divisionActual: "m15", categoriaUAR: "M16", categoriaAnio: T }, T), null);
    assert.equal(paseDe({ divisionActual: "m15" }, T), null);
    assert.equal(paseDe({ divisionActual: "m15", categoriaUAR: "Otra" }, T), null);
  });
  test("sin categoriaAnio no adivina el año: no pasa (12/2026 subió a todos un año de más)", () => {
    assert.equal(paseDe({ divisionActual: "m15", categoriaUAR: "M15", equipoActual: "m15-a" }, T), null);
    assert.equal(paseDe({ divisionActual: "plantel", categoriaUAR: "Mayores" }, T), null);
  });
  test("si se saltearon años, sube los que correspondan", () => {
    assert.equal(paseDe({ divisionActual: "m10", categoriaUAR: "M10", categoriaAnio: 2025 }, T).categoriaUAR, "M12");
  });
});
