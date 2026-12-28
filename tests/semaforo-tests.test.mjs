// Semáforo de tests físicos por perfil (parámetros del PF, 12/2026), con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { colorSemaforo, grupoSemaforo, pesoCercano, tieneSemaforo } from "../src/lib/semaforoTests.ts";
import { testPorId, TESTS_VISIBLES } from "../src/lib/tests.ts";

const bronco = testPorId("bronco");
const banca = testPorId("banca");
const pm = testPorId("pesoMuerto");
const dom = testPorId("dominadas");

describe("semáforo de tests", () => {
  test("solo se muestran los tests que se miden", () => {
    assert.deepEqual(TESTS_VISIBLES.map((t) => t.id), ["bronco", "banca", "sentadilla", "pesoMuerto", "dominadas"]);
  });

  test("grupos: apertura y fullback van en Medios y Wingers; hooker en Primeras", () => {
    assert.equal(grupoSemaforo(2), "primeras");
    assert.equal(grupoSemaforo(8), "terceras");
    assert.equal(grupoSemaforo(12), "terceras");
    assert.equal(grupoSemaforo(10), "medios");
    assert.equal(grupoSemaforo(15), "medios");
    assert.equal(grupoSemaforo(null), null);
  });

  test("Bronco Plantel: el límite justo es Regular (como el informe del PF)", () => {
    const c = (puesto, seg) => colorSemaforo(bronco, "plantel", puesto, seg);
    // Terceras y Centros: < 4:55 / 4:55–5:05 / > 5:05
    assert.equal(c(6, 294), "verde");
    assert.equal(c(6, 295), "amarillo");
    assert.equal(c(6, 305), "amarillo");
    assert.equal(c(6, 306), "rojo");
    // Medios y Wingers: < 4:40 / 4:40–4:55 / > 4:55
    assert.equal(c(15, 270), "verde");
    assert.equal(c(10, 295), "amarillo");
    assert.equal(c(10, 296), "rojo");
    // Primeras y Segundas: < 5:20 / 5:20–5:50 / > 5:50
    assert.equal(c(1, 314), "verde");
    assert.equal(c(4, 350), "amarillo");
    assert.equal(c(3, 360), "rojo");
  });

  test("M22 usa los del Plantel; M17 sin peso muerto; M16 sin semáforo", () => {
    assert.equal(colorSemaforo(bronco, "m22", 6, 300), "amarillo");
    assert.equal(tieneSemaforo("m17", "pesoMuerto"), false);
    assert.equal(colorSemaforo(pm, "m17", 1, 150, 100), null);
    assert.equal(tieneSemaforo("m16", "bronco"), false);
    assert.equal(colorSemaforo(bronco, "m16", 6, 250), null);
  });

  test("fuerza en veces el peso corporal; sin peso o sin puesto, sin semáforo", () => {
    // Plantel press plano: > 1,3 / 1,2–1,3 / < 1,2
    assert.equal(colorSemaforo(banca, "plantel", 1, 135, 100), "verde");
    assert.equal(colorSemaforo(banca, "plantel", 1, 130, 100), "amarillo");
    assert.equal(colorSemaforo(banca, "plantel", 1, 120, 100), "amarillo");
    assert.equal(colorSemaforo(banca, "plantel", 1, 119, 100), "rojo");
    // Dominadas: peso total (corporal + lastre) / peso corporal
    assert.equal(colorSemaforo(dom, "plantel", 9, 140, 100), "verde");
    // M19 dominadas: rojo < 1,0
    assert.equal(colorSemaforo(dom, "m19", 9, 110, 100), "amarillo");
    assert.equal(colorSemaforo(dom, "m19", 9, 95, 100), "rojo");
    assert.equal(colorSemaforo(banca, "plantel", 1, 135, null), null);
    assert.equal(colorSemaforo(banca, "plantel", null, 135, 100), null);
    // Coma flotante en el límite: 1,2 × 80 = 96
    assert.equal(colorSemaforo(banca, "plantel", 1, 96, 80), "amarillo");
  });

  test("peso más cercano a la fecha del test", () => {
    const ps = [{ fecha: "2026-03", kg: 90 }, { fecha: "2026-11-02", kg: 95 }, { fecha: "2026-12-20", kg: 0 }];
    assert.equal(pesoCercano(ps, "2026-12-15"), 95);
    assert.equal(pesoCercano(ps, "2026-04-01"), 90);
    assert.equal(pesoCercano([], "2026-04-01"), null);
  });
});
