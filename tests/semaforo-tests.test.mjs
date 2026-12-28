// Semáforo de tests físicos por perfil (parámetros del PF, 12/2026), con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { colorSemaforo, estandarPerfil, grupoSemaforo, pesoCercano, tieneSemaforo } from "../src/lib/semaforoTests.ts";
import { resumenTestInicio, testPorId, TESTS_VISIBLES } from "../src/lib/tests.ts";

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

  test("estándar por perfil: el límite de Muy bueno (fuerza × peso)", () => {
    assert.deepEqual(estandarPerfil(bronco, "plantel", 1), { grupo: "primeras", limite: 320, valor: 320 });
    assert.deepEqual(estandarPerfil(banca, "plantel", 9, 82), { grupo: "medios", limite: 1.3, valor: 106.6 });
    assert.deepEqual(estandarPerfil(banca, "m19", 6, null), { grupo: "terceras", limite: 1.2, valor: null });
    assert.equal(estandarPerfil(bronco, "m16", 1), null);
    assert.equal(estandarPerfil(bronco, "plantel", null), null);
  });

  test("Inicio: Bronco con perfil (el límite justo queda debajo); fuerza sigue con el estándar manual", () => {
    const hoy = "2026-12-20";
    const jugadores = [
      { id: "a", divisionId: "plantel", puestoNumero: 6 },
      { id: "b", divisionId: "plantel", puestoNumero: 7 },
      { id: "c", divisionId: "m16", puestoNumero: 6 },
    ];
    const resultados = {
      a: { bronco: { "2026-12-15": 294 }, banca: { "2026-12-15": 100 } },
      b: { bronco: { "2026-12-15": 295 }, banca: { "2026-12-15": 120 } },
      c: { bronco: { "2026-12-15": 400 } },
    };
    const estandares = { plantel: { bronco: 600, banca: 110 }, m16: { bronco: 300 } };
    const rb = resumenTestInicio(bronco, jugadores, resultados, estandares, hoy);
    assert.deepEqual(rb.filas.map((f) => [f.jugadorId, f.estandar, f.debajo]), [["a", 295, false], ["b", 295, true], ["c", 300, true]]);
    const rf = resumenTestInicio(banca, jugadores, resultados, estandares, hoy);
    assert.deepEqual(rf.filas.map((f) => [f.jugadorId, f.estandar, f.debajo]), [["a", 110, true], ["b", 110, false], ["c", null, false]]);
  });
});
