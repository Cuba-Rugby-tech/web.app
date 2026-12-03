// Tests de armado de equipos con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { agruparPorEquipo, nombreCompletoEquipo, registrarCambio, resumenPuestos, SIN_EQUIPO, tipoPuesto } from "../src/lib/equipos.ts";

const j = (id, puestoNumero, equipoActual = null, puestoNombre = "") => ({
  id, tipoDocumento: "DNI", apellido: id, nombre: "X", fechaNac: "2000-01-01", puestoNumero, puestoNombre,
  divisionActual: "mayores", esReferee: false, activo: true, equipoActual,
});

const EQUIPOS = ["mayores-primera", "mayores-intermedia"];

describe("puestos", () => {
  test("forwards, backs y primera línea genérica", () => {
    assert.equal(tipoPuesto(j("a", 1)), "forward");
    assert.equal(tipoPuesto(j("a", 8)), "forward");
    assert.equal(tipoPuesto(j("a", 9)), "back");
    assert.equal(tipoPuesto(j("a", null, null, "Primera línea")), "forward");
    assert.equal(tipoPuesto(j("a", null, null, "")), null);
  });
  test("resumen", () =>
    assert.deepEqual(resumenPuestos([j("a", 1), j("b", 10), j("c", 12), j("d", null)]), { forwards: 1, backs: 2, sinPuesto: 1 }));
});

describe("agrupar", () => {
  const lista = [j("A", 10, "mayores-primera"), j("B", 1, "mayores-primera"), j("C", 9), j("D", 2, "equipo-borrado")];
  test("por equipo guardado, sin equipo y equipos inexistentes a 'sin equipo'", () => {
    const g = agruparPorEquipo(lista, EQUIPOS, new Map());
    assert.deepEqual(g["mayores-primera"].map((x) => x.id), ["B", "A"]); // ordenado por puesto
    assert.deepEqual(g["mayores-intermedia"], []);
    assert.deepEqual(g[SIN_EQUIPO].map((x) => x.id), ["D", "C"]);
  });
  test("aplica cambios pendientes", () => {
    const g = agruparPorEquipo(lista, EQUIPOS, new Map([["A", "mayores-intermedia"], ["C", "mayores-primera"]]));
    assert.deepEqual(g["mayores-primera"].map((x) => x.id), ["B", "C"]);
    assert.deepEqual(g["mayores-intermedia"].map((x) => x.id), ["A"]);
  });
});

describe("cambios", () => {
  test("registra y descarta si vuelve al valor guardado", () => {
    const a = j("A", 10, "mayores-primera");
    let c = registrarCambio(new Map(), a, "mayores-intermedia");
    assert.equal(c.get("A"), "mayores-intermedia");
    c = registrarCambio(c, a, "mayores-primera");
    assert.equal(c.size, 0);
    c = registrarCambio(c, j("C", 9), null);
    assert.equal(c.size, 0);
  });
});

test("nombreCompletoEquipo: División-Equipo; en Plantel solo el equipo", () => {
  assert.equal(nombreCompletoEquipo("m22", "B"), "M22-B");
  assert.equal(nombreCompletoEquipo("m19", "A"), "M19-A");
  assert.equal(nombreCompletoEquipo("plantel", "Primera"), "Primera");
  assert.equal(nombreCompletoEquipo("m22", "M22-B"), "M22-B"); // no repite la división
});
