// Tests del organigrama con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  descendientes, editaOrganigrama, porNombre, hijos, leerImportacion, lugares, nodoValido, ordenAntesDe, padreDe, puedeMover, ultimoOrden,
} from "../src/lib/organigrama.ts";

const N = {
  jefe: { tipo: "persona", n: "Persona Uno", r: "Capitanía", padre: "raiz", orden: 1 },
  a: { tipo: "grupo", t: "Área A", padre: "raiz", orden: 2 },
  a1: { tipo: "persona", n: "Persona Dos", r: "Responsable", padre: "a", orden: 1, jefe: true },
  a2: { tipo: "persona", n: "", r: "Equipo", padre: "a", orden: 3 },
  d: { tipo: "grupo", t: "M15", padre: "a", orden: 2, division: true },
  d1: { tipo: "persona", n: "Persona Tres", r: "HC", padre: "d", orden: 1, principal: true },
  huerfano: { tipo: "persona", n: "X", r: "Y", padre: "no-existe", orden: 9 },
};

describe("árbol", () => {
  test("padre efectivo: sin padre válido cuelga de la raíz", () => {
    assert.equal(padreDe(N, "a1"), "a");
    assert.equal(padreDe(N, "huerfano"), "raiz");
    assert.equal(padreDe(N, "d1"), "d");
  });
  test("hijos ordenados y descendientes", () => {
    assert.deepEqual(hijos(N, "a"), ["a1", "d", "a2"]);
    assert.deepEqual(hijos(N, "raiz"), ["jefe", "a", "huerfano"]);
    assert.deepEqual(descendientes(N, "a").sort(), ["a", "a1", "a2", "d", "d1"]);
  });
  test("orden al final y antes de un hermano", () => {
    assert.equal(ultimoOrden(N, "a"), 4);
    assert.equal(ultimoOrden(N, "d"), 2);
    assert.equal(ordenAntesDe(N, "a2", "d"), 1.5);
    assert.equal(ordenAntesDe(N, "a2", "a1"), 0);
  });
  test("reordenar áreas de la raíz: un grupo antes de otro", () => {
    const R = {
      x: { tipo: "grupo", t: "Tecnología", padre: "raiz", orden: 1 },
      y: { tipo: "grupo", t: "Bienestar", padre: "raiz", orden: 2 },
      z: { tipo: "grupo", t: "Plantel", padre: "raiz", orden: 3 },
    };
    const conOrden = (id, antes) => ({ ...R, [id]: { ...R[id], orden: ordenAntesDe(R, id, antes) } });
    assert.deepEqual(hijos(conOrden("y", "x"), "raiz"), ["y", "x", "z"]);
    assert.deepEqual(hijos(conOrden("z", "y"), "raiz"), ["x", "z", "y"]);
    assert.equal(puedeMover(R, "x", padreDe(R, "y")), true);
  });
  test("no se mueve un grupo adentro de sí mismo", () => {
    assert.equal(puedeMover(N, "a", "d"), false);
    assert.equal(puedeMover(N, "d1", "a"), true);
    assert.deepEqual(lugares(N, descendientes(N, "a")).map(([id]) => id), ["raiz"]);
    assert.deepEqual(lugares(N).map(([id]) => id), ["raiz", "a", "d"]);
  });
});

describe("orden alfabético de las áreas", () => {
  test("ignora mayúsculas y acentos", () => {
    const G = {
      t: { tipo: "grupo", t: "Tecnología", padre: "raiz", orden: 1 },
      b: { tipo: "grupo", t: "Bienestar del Jugador / Estadisticas", padre: "raiz", orden: 2 },
      j: { tipo: "grupo", t: "Rugby Juvenil", padre: "raiz", orden: 3 },
      i: { tipo: "grupo", t: "rugby infantil", padre: "raiz", orden: 4 },
      p: { tipo: "grupo", t: "Plantel", padre: "raiz", orden: 5 },
      a: { tipo: "grupo", t: "Área nueva", padre: "raiz", orden: 6 },
    };
    assert.deepEqual(porNombre(G, Object.keys(G)), ["a", "b", "p", "i", "j", "t"]);
  });
});

describe("validación e importación", () => {
  test("nodos válidos e inválidos", () => {
    assert.ok(nodoValido(N.a1));
    assert.equal(nodoValido({ ...N.a1, email: "x@ejemplo.com" }), null);
    assert.equal(nodoValido({ ...N.a1, tipo: "otro" }), null);
    assert.equal(nodoValido({ ...N.a1, n: "x".repeat(81) }), null);
    assert.equal(nodoValido({ ...N.a1, jefe: "sí" }), null);
    assert.equal(nodoValido({ ...N.a1, padre: "" }), null);
  });
  test("importa objeto o lista y descarta lo inválido", () => {
    const r = leerImportacion(JSON.stringify({ a: N.a, malo: { tipo: "x" }, "id/raro": N.a1 }));
    assert.deepEqual(Object.keys(r.nodos), ["a"]);
    assert.equal(r.descartados, 2);
    const l = leerImportacion(JSON.stringify([{ id: "a1", data: N.a1 }]));
    assert.deepEqual(Object.keys(l.nodos), ["a1"]);
  });
  test("solo editan los admins iniciales", () => {
    assert.equal(editaOrganigrama("Sebastian.Echavarria@cuba.org.ar"), true);
    assert.equal(editaOrganigrama("diegocamps@cuba.org.ar"), true);
    assert.equal(editaOrganigrama("otro@ejemplo.com"), false);
    assert.equal(editaOrganigrama(null), false);
  });
});
