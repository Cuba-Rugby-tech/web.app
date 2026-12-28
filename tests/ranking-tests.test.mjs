// Tests del ranking de tests físicos con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { marcasTests, mejorDeTemporada, rankingTest, testsConMarcas } from "../src/lib/rankingTests.ts";

const bronco = { id: "bronco", mejor: "menos" };
const yoyo = { id: "yoyo", mejor: "mas" };
const fila = (id, puesto, tests) => ({ jugadorId: id, divisionId: "m19", temporada: "2026", nombre: `Jugador ${id}`, puesto, tests });

describe("ranking de tests", () => {
  test("mejor de la temporada según el test (menos es mejor en Bronco) y sin otros años", () => {
    assert.deepEqual(mejorDeTemporada(bronco, { "2026-03-01": 310, "2026-11-10": 295, "2025-11-01": 280 }, "2026"), { valor: 295, fecha: "2026-11-10" });
    assert.deepEqual(mejorDeTemporada(yoyo, { "2026-03-01": 1500, "2026-11-10": 1640 }, "2026"), { valor: 1640, fecha: "2026-11-10" });
    assert.equal(mejorDeTemporada(yoyo, { "2025-03-01": 1500 }, "2026"), null);
  });

  test("marcas de todos los tests de un jugador", () => {
    const m = marcasTests({ bronco: { "2026-11-10": 295 }, yoyo: { "2025-01-01": 1500 } }, "2026");
    assert.deepEqual(Object.keys(m), ["bronco"]);
  });

  test("orden, empates y burbujas de línea y puesto", () => {
    const filas = [
      fila("a", 10, { bronco: { valor: 298, fecha: "2026-11-10" } }),
      fila("b", 9, { bronco: { valor: 281, fecha: "2026-11-10" } }),
      fila("c", 3, { bronco: { valor: 298, fecha: "2026-11-10" } }),
      fila("d", 10, { yoyo: { valor: 1600, fecha: "2026-11-10" } }),
      fila("e", 10, { bronco: { valor: 306, fecha: "2026-11-10" } }),
    ];
    assert.deepEqual(rankingTest(filas, bronco).map((x) => [x.jugadorId, x.pos]), [["b", 1], ["a", 2], ["c", 2], ["e", 4]]);
    assert.deepEqual(rankingTest(filas, bronco, { linea: "medios" }).map((x) => x.jugadorId), ["b", "a", "e"]);
    assert.deepEqual(rankingTest(filas, bronco, { puesto: 10 }).map((x) => [x.jugadorId, x.pos]), [["a", 1], ["e", 2]]);
    assert.deepEqual(testsConMarcas(filas).map((t) => t.id), ["bronco"]); // yoyo está oculto
  });
});
