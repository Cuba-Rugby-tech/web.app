// Tests de utilidades del plantel con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  coincideJugador,
  clavePuesto,
  contarPorDivision,
  edad,
  filtrarJugadores,
  normalizarBusqueda,
  PRIMERA_LINEA,
} from "../src/lib/plantel.ts";

const j = (apellido, nombre, divisionActual, puestoNumero, puestoNombre) => ({
  id: apellido, tipoDocumento: "DNI", apellido, nombre, fechaNac: "2000-01-01",
  puestoNumero, puestoNombre, divisionActual, esReferee: false, activo: true,
});

const lista = [
  j("Zárate", "Ana", "mayores", 12, "Centro"),
  j("Pérez", "Juan", "m21", 9, "Medio scrum"),
  j("Alonso", "Pedro", "mayores", null, "Primera línea"),
  j("Pereyra", "Luis", "mayores", 9, "Medio scrum"),
];

describe("edad", () => {
  const hoy = new Date(2026, 11, 2); // 2 de diciembre de 2026
  test("ya cumplió", () => assert.equal(edad("2000-06-15", hoy), 26));
  test("todavía no cumplió", () => assert.equal(edad("2000-12-20", hoy), 25));
  test("cumple hoy", () => assert.equal(edad("2000-12-02", hoy), 26));
  test("fecha inválida", () => assert.equal(edad("", hoy), null));
});

describe("búsqueda y filtros", () => {
  test("ignora acentos y mayúsculas", () => assert.equal(normalizarBusqueda("PÉREZ "), "perez"));
  test("ordena por apellido", () =>
    assert.deepEqual(filtrarJugadores(lista, { division: "", puesto: "", texto: "" }).map((x) => x.apellido),
      ["Alonso", "Pereyra", "Pérez", "Zárate"]));
  test("por división", () =>
    assert.equal(filtrarJugadores(lista, { division: "m21", puesto: "", texto: "" }).length, 1));
  test("por puesto", () =>
    assert.deepEqual(filtrarJugadores(lista, { division: "", puesto: "9", texto: "" }).map((x) => x.apellido),
      ["Pereyra", "Pérez"]));
  test("primera línea genérica", () => {
    assert.equal(clavePuesto(lista[2]), PRIMERA_LINEA);
    assert.equal(filtrarJugadores(lista, { division: "", puesto: PRIMERA_LINEA, texto: "" })[0].apellido, "Alonso");
  });
  test("búsqueda por texto sin acento", () =>
    assert.deepEqual(filtrarJugadores(lista, { division: "", puesto: "", texto: "perez" }).map((x) => x.apellido),
      ["Pérez"]));
  test("filtros combinados", () =>
    assert.equal(filtrarJugadores(lista, { division: "mayores", puesto: "9", texto: "luis" }).length, 1));
});

describe("conteo", () => {
  test("por división", () => assert.deepEqual(contarPorDivision(lista), { mayores: 3, m21: 1 }));
  test("Plantel incluye M22 (solo para ver)", () => {
    const j = (apellido, divisionActual) => ({ id: apellido, apellido, nombre: "X", divisionActual, puestoNumero: 9 });
    const xs = [j("Uno", "plantel"), j("Dos", "m22"), j("Tres", "m19")];
    assert.deepEqual(contarPorDivision(xs), { plantel: 2, m19: 1 });
    assert.deepEqual(filtrarJugadores(xs, { division: "plantel", puesto: "", texto: "" }).map((x) => x.apellido), ["Dos", "Uno"]);
    assert.equal(filtrarJugadores(xs, { division: "m19", puesto: "", texto: "" }).length, 1);
  });
});

describe("filtro por equipo", () => {
  const conEquipo = [
    { ...j("Uno", "A", "mayores", 1, "Pilar"), equipoActual: "mayores-primera" },
    { ...j("Dos", "B", "mayores", 2, "Hooker"), equipoActual: null },
    { ...j("Tres", "C", "m21", 3, "Pilar"), equipoActual: undefined },
  ];
  test("por equipo", () =>
    assert.deepEqual(filtrarJugadores(conEquipo, { division: "", puesto: "", texto: "", equipo: "mayores-primera" }).map((x) => x.apellido), ["Uno"]));
  test("sin equipo asignado dentro de una división", () =>
    assert.deepEqual(filtrarJugadores(conEquipo, { division: "mayores", puesto: "", texto: "", equipo: "sin-equipo" }).map((x) => x.apellido), ["Dos"]));
});

test("coincideJugador: por nombre (sin acentos, en cualquier orden) o por DNI (con puntos)", () => {
  const j = { id: "40123456", apellido: "Pérez Gómez", nombre: "Juan Ignacio" };
  assert.equal(coincideJugador(j, "perez"), true);
  assert.equal(coincideJugador(j, "juan perez"), true);
  assert.equal(coincideJugador(j, "gomez ign"), true);
  assert.equal(coincideJugador(j, "lopez"), false);
  assert.equal(coincideJugador(j, "40.123"), true);
  assert.equal(coincideJugador(j, "123456"), true);
  assert.equal(coincideJugador(j, "999"), false);
  assert.equal(coincideJugador(j, " "), true);
});
