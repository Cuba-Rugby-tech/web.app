// Tests de gimnasio con datos ficticios.
import assert from "node:assert/strict";
import { test } from "node:test";

import { catalogo, EJERCICIOS_BASE, idEjercicio, kgDesdePct, rutinasPara, textoLinea, validarEjercicio, validarRutina } from "../src/lib/gimnasio.ts";

test("idEjercicio arma un id sin tildes ni símbolos", () => {
  assert.equal(idEjercicio("Press inclinado c/ mancuernas"), "press-inclinado-c-mancuernas");
  assert.equal(idEjercicio("  Tracción  "), "traccion");
});

test("catalogo suma los propios, sin repetir los base, ordenado por grupo", () => {
  const c = catalogo([{ id: "sentadilla", nombre: "Otra", grupo: "core" }, { id: "abdominales", nombre: "Abdominales", grupo: "core" }]);
  assert.equal(c.length, EJERCICIOS_BASE.length + 1);
  assert.equal(c[0].grupo, "piernas");
  assert.equal(c.find((e) => e.id === "abdominales").base, false);
});

test("validarEjercicio", () => {
  assert.match(validarEjercicio("", []), /nombre/);
  assert.match(validarEjercicio("Sentadilla", EJERCICIOS_BASE), /Ya existe/);
  assert.equal(validarEjercicio("Face pull", EJERCICIOS_BASE), null);
});

const ok = { nombre: "Fuerza A", grupo: "forwards", dias: [1, 4], ejercicios: [{ ejercicioId: "sentadilla", series: 4, reps: 6, pct: 80 }] };

test("validarRutina", () => {
  assert.equal(validarRutina(ok), null);
  assert.match(validarRutina({ ...ok, nombre: " " }), /nombre/);
  assert.match(validarRutina({ ...ok, ejercicios: [] }), /al menos/);
  assert.match(validarRutina({ ...ok, dias: [1, 1] }), /días/);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "banca", series: 3, reps: 8, kg: 60, pct: 70 }] }), /no los dos/);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "banca", series: 0, reps: 8 }] }), /Series/);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "banca", series: 3, reps: 8, pct: 150 }] }), /Porcentaje/);
  assert.equal(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "dominadas", series: 3, reps: 8 }] }), null);
});

test("kgDesdePct redondea a 2,5 kg", () => {
  assert.equal(kgDesdePct(80, 140), 112.5);
  assert.equal(kgDesdePct(75, 101), 75);
});

test("textoLinea", () => {
  assert.equal(textoLinea({ ejercicioId: "x", series: 4, reps: 6, pct: 80 }), "4 × 6 · 80%");
  assert.equal(textoLinea({ ejercicioId: "x", series: 3, reps: 10, kg: 42.5 }), "3 × 10 · 42,5 kg");
  assert.equal(textoLinea({ ejercicioId: "x", series: 3, reps: 12 }), "3 × 12");
});

test("rutinasPara filtra por forwards / backs", () => {
  const rs = [{ grupo: "todos" }, { grupo: "forwards" }, { grupo: "backs" }];
  assert.equal(rutinasPara(rs, "forward").length, 2);
  assert.equal(rutinasPara(rs, "back").length, 2);
  assert.equal(rutinasPara(rs, null).length, 3);
});

test("validarRutina: el % del 1RM solo en ejercicios con test", () => {
  const c = catalogo([]);
  assert.equal(validarRutina(ok, c), null);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "dominadas", series: 3, reps: 8, pct: 70 }] }, c), /Dominadas/);
});
