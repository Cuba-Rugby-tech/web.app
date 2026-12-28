// Tests de los cálculos de tests físicos con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { alDia, cumpleEstandar, formatoValor, leerValor, mejora, resumenTest, resumenTestInicio, testPorId } from "../src/lib/tests.ts";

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
  test("resumen para el Inicio: al día, debajo del estándar y promedio", () => {
    const js = [{ id: "a", divisionId: "m19" }, { id: "b", divisionId: "m19" }, { id: "c", divisionId: "m19" }, { id: "d", divisionId: "m17" }];
    const res = {
      a: { bronco: { "2026-11-01": 290 } }, // al día, cumple (≤ 300)
      b: { bronco: { "2026-06-01": 280, "2026-10-15": 320 } }, // al día, debajo
      c: { bronco: { "2026-05-01": 280 } }, // vencido
      // d: sin tests
    };
    const r = resumenTestInicio(bronco, js, res, { m19: { bronco: 300 } }, "2026-12-03");
    assert.equal(r.total, 4);
    assert.equal(r.alDia, 2);
    assert.equal(r.debajo, 1);
    assert.equal(r.promedio, 305);
    assert.deepEqual(r.filas.map((f) => [f.jugadorId, f.alDia, f.debajo, f.estandar]), [["a", true, false, 300], ["b", true, true, 300], ["c", false, false, 300], ["d", false, false, null]]);
  });
});

describe("filtro por puesto", async () => {
  const { enGrupoPuesto } = await import("../src/lib/tests.ts");
  const j = (puestoNumero, puestoNombre = "") => ({ puestoNumero, puestoNombre });
  test("todos incluye a cualquiera, también sin puesto", () => {
    assert.equal(enGrupoPuesto(j(null), ""), true);
  });
  test("grupos por número", () => {
    assert.equal(enGrupoPuesto(j(3, "Pilar"), "pilares"), true);
    assert.equal(enGrupoPuesto(j(2, "Hooker"), "pilares"), false);
    assert.equal(enGrupoPuesto(j(9, "Medio scrum"), "medio"), true);
    assert.equal(enGrupoPuesto(j(9, "Medio scrum"), "backs"), true);
    assert.equal(enGrupoPuesto(j(9, "Medio scrum"), "forwards"), false);
    assert.equal(enGrupoPuesto(j(15, "Fullback"), "back3"), true);
    assert.equal(enGrupoPuesto(j(12, "Centro"), "centros"), true);
  });
  test("primera línea sin número: pilares, hooker y forwards", () => {
    const pl = j(null, "Primera línea");
    assert.equal(enGrupoPuesto(pl, "pilares"), true);
    assert.equal(enGrupoPuesto(pl, "hooker"), true);
    assert.equal(enGrupoPuesto(pl, "forwards"), true);
    assert.equal(enGrupoPuesto(pl, "segunda"), false);
  });
  test("sin puesto no entra en ningún grupo", () => {
    for (const g of ["forwards", "backs", "pilares", "back3"]) assert.equal(enGrupoPuesto(j(null), g), false);
  });
});

describe("estándar por puesto", async () => {
  const { estandarDe, grupoLinea, resumenTestInicio: resumen } = await import("../src/lib/tests.ts");
  const valores = { bronco: 300 };
  const porPuesto = { bronco: { pilares: 330, medio: 280 } };
  test("grupo de línea por número; sin número, ninguno", () => {
    assert.equal(grupoLinea(3), "pilares");
    assert.equal(grupoLinea(15), "back3");
    assert.equal(grupoLinea(null), null);
  });
  test("usa el del puesto y, si no hay, el de la división", () => {
    assert.equal(estandarDe("bronco", valores, porPuesto, 1), 330);
    assert.equal(estandarDe("bronco", valores, porPuesto, 9), 280);
    assert.equal(estandarDe("bronco", valores, porPuesto, 4), 300); // 2ª línea sin estándar
    assert.equal(estandarDe("bronco", valores, porPuesto, null), 300); // sin puesto
    assert.equal(estandarDe("yoyo", valores, porPuesto, 1), null);
  });
  test("el resumen del Inicio compara a cada uno con su puesto (división sin parámetros del PF)", () => {
    const js = [{ id: "p", divisionId: "m16", puestoNumero: 1 }, { id: "m", divisionId: "m16", puestoNumero: 9 }];
    const res = { p: { bronco: { "2026-12-01": 320 } }, m: { bronco: { "2026-12-01": 290 } } };
    const r = resumen(bronco, js, res, { m16: valores }, "2026-12-03", { m16: porPuesto });
    assert.deepEqual(r.filas.map((f) => [f.jugadorId, f.estandar, f.debajo]), [["p", 330, false], ["m", 280, true]]);
  });
});
