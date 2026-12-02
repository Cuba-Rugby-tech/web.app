// Tests de horarios de entrenamiento (datos ficticios).
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { diaISO, entrenamientosDelDia, horarioValido, ordenarHorarios, textoHorario } from "../src/lib/horarios.ts";

const hs = [
  { dia: 4, hora: "19:30", lugar: "Villa de Mayo · Cancha principal" },
  { dia: 2, hora: "19:30", lugar: "Villa de Mayo · Cancha principal" },
  { dia: 2, hora: "08:00", lugar: "Sede Viamonte · Gimnasio" },
];

describe("horarios", () => {
  test("validación", () => {
    assert.equal(horarioValido(hs[0]), null);
    assert.ok(horarioValido({ dia: 0, hora: "19:30", lugar: "X" }));
    assert.ok(horarioValido({ dia: 2, hora: "25:00", lugar: "X" }));
    assert.ok(horarioValido({ dia: 2, hora: "19:30", lugar: "  " }));
  });
  test("orden por día y hora", () =>
    assert.deepEqual(ordenarHorarios(hs).map((h) => `${h.dia} ${h.hora}`), ["2 08:00", "2 19:30", "4 19:30"]));
  test("día ISO: domingo = 7, lunes = 1", () => {
    assert.equal(diaISO(new Date(2026, 11, 6)), 7); // domingo 6/12/2026
    assert.equal(diaISO(new Date(2026, 11, 7)), 1); // lunes
  });
  test("entrenamientos del martes", () =>
    assert.deepEqual(entrenamientosDelDia(hs, new Date(2026, 11, 8)).map((h) => h.hora), ["08:00", "19:30"]));
  test("texto", () => assert.equal(textoHorario(hs[0]), "Jueves 19:30 · Villa de Mayo · Cancha principal"));
});
