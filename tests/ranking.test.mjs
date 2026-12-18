// Tests del ranking de gimnasio con datos ficticios.
import assert from "node:assert/strict";
import { test } from "node:test";

import { combinarMarcas, ejerciciosConMarcas, lineaDe, marcasDeLineas, marcasDeTemporada, ranking } from "../src/lib/ranking.ts";

test("líneas por puesto", () => {
  assert.equal(lineaDe(2).id, "primera");
  assert.equal(lineaDe(7).id, "tercera");
  assert.equal(lineaDe(11).id, "backtres");
  assert.equal(lineaDe(null), null);
});

test("marcas: mejor 1RM estimado por ejercicio, sin series sin kg ni con más de 10 reps", () => {
  const m = marcasDeLineas(
    [
      { ejercicioId: "sentadilla", series: 1, reps: 5, kg: 100 }, // 116,5
      { ejercicioId: "sentadilla", series: 1, reps: 1, kg: 110 }, // 113,5
      { ejercicioId: "remo", series: 3, reps: 12, kg: 40 }, // más de 10 reps: no cuenta
      { ejercicioId: "dominadas", series: 3, reps: 8, kg: null },
    ],
    "2026-12-10",
  );
  assert.deepEqual(Object.keys(m), ["sentadilla"]);
  assert.deepEqual(m.sentadilla, { rm: 116.5, kg: 100, reps: 5, fecha: "2026-12-10" });
  const c = combinarMarcas(m, { sentadilla: { rm: 120, kg: 105, reps: 4, fecha: "2026-12-12" }, banca: { rm: 80, kg: 70, reps: 4, fecha: "2026-12-12" } });
  assert.equal(c.sentadilla.rm, 120);
  assert.equal(c.banca.kg, 70);
});

test("marcas de la temporada desde sesiones y avisos", () => {
  const sesiones = [
    { fecha: "2026-12-01", registros: { J1: { rpe: 7, ejercicios: [{ ejercicioId: "sentadilla", series: 3, reps: 5, kg: 90 }] } } },
    { fecha: "2025-11-01", registros: { J1: { rpe: 7, ejercicios: [{ ejercicioId: "sentadilla", series: 3, reps: 5, kg: 200 }] } } }, // otra temporada
  ];
  const avisos = [{ jugadorId: "J2", fecha: "2026-12-05", ejercicios: [{ ejercicioId: "sentadilla", series: [{ reps: 3, kg: 120 }] }] }];
  const r = marcasDeTemporada(sesiones, avisos, "2026");
  assert.equal(r.J1.sentadilla.kg, 90);
  assert.equal(r.J2.sentadilla.kg, 120);
});

test("ranking de la camada y por línea, con empates", () => {
  const m = (rm) => ({ sentadilla: { rm, kg: rm, reps: 1, fecha: "2026-12-01" } });
  const filas = [
    { jugadorId: "A", divisionId: "m16", temporada: "2026", nombre: "Ana A", puesto: 1, ejercicios: m(100) },
    { jugadorId: "B", divisionId: "m16", temporada: "2026", nombre: "Beto B", puesto: 10, ejercicios: m(120) },
    { jugadorId: "C", divisionId: "m16", temporada: "2026", nombre: "Ceci C", puesto: 3, ejercicios: m(100) },
    { jugadorId: "D", divisionId: "m16", temporada: "2026", nombre: "Dani D", puesto: null, ejercicios: {} },
  ];
  const camada = ranking(filas, "sentadilla");
  assert.deepEqual(camada.map((x) => [x.pos, x.jugadorId]), [[1, "B"], [2, "A"], [2, "C"]]);
  assert.deepEqual(ranking(filas, "sentadilla", "primera").map((x) => [x.pos, x.jugadorId]), [[1, "A"], [1, "C"]]);
  assert.deepEqual(ejerciciosConMarcas(filas), ["sentadilla"]);
});
